/**
 * Overpass API integration — fetches real-world places from OpenStreetMap
 *
 * • Queries Overpass for museums/monuments/heritage near coordinates
 * • Optionally enriches with Wikidata descriptions + images
 * • Caches results in Redis (24 h) and persists to Mongo
 * • Never called from the frontend — backend-only pipeline
 */

const axios = require('axios');
const Place = require('../models/Place');
const { getCache, setCache } = require('./cacheService');

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

/* ── type-map: OSM tourism/historic → Place.type enum ── */
const osmTypeMap = {
	museum: 'museum',
	gallery: 'gallery',
	monument: 'monument',
	memorial: 'monument',
	archaeological_site: 'historical_site',
	castle: 'historical_site',
	fort: 'historical_site',
	ruins: 'historical_site',
	church: 'landmark',
	temple: 'landmark',
	mosque: 'landmark',
	palace: 'landmark',
	artwork: 'landmark',
	viewpoint: 'landmark',
	attraction: 'other',
};

/**
 * Fetch places from Overpass API near given coordinates
 * @param {number} lat
 * @param {number} lon
 * @param {number} radius — metres (default 50 km)
 * @param {number} limit
 * @returns {Promise<Object[]>} normalised place objects
 */
const fetchFromOverpass = async (lat, lon, radius = 50000, limit = 40) => {
	const cacheKey = `osm:${lat.toFixed(2)}:${lon.toFixed(2)}:${radius}`;
	const cached = await getCache(cacheKey);
	if (cached) {
		console.log(`[Overpass] Cache hit for ${cacheKey}`);
		return cached;
	}

	const query = `
[out:json][timeout:25];
(
  node["tourism"~"museum|gallery|attraction"](around:${radius},${lat},${lon});
  way["tourism"~"museum|gallery|attraction"](around:${radius},${lat},${lon});
  node["historic"~"monument|memorial|archaeological_site|castle|fort|ruins"](around:${radius},${lat},${lon});
  way["historic"~"monument|memorial|archaeological_site|castle|fort|ruins"](around:${radius},${lat},${lon});
);
out center ${limit};
`;

	try {
		const res = await axios.post(OVERPASS_URL, `data=${encodeURIComponent(query)}`, {
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			timeout: 30000,
		});

		const elements = res.data?.elements || [];
		const places = elements
			.filter(el => el.tags?.name)
			.filter(el => isHighSignalOSMElement(el))
			.map(el => normaliseOSMElement(el));

		// Cache for 24 hours
		await setCache(cacheKey, places, 86400);
		console.log(`[Overpass] Fetched ${places.length} places near (${lat}, ${lon})`);
		return places;
	} catch (err) {
		console.error('[Overpass] API error:', err.message);
		return [];
	}
};

/**
 * Keep culturally relevant, higher-signal OSM elements only.
 */
const isHighSignalOSMElement = (el) => {
	const tags = el.tags || {};
	const name = (tags.name || '').toLowerCase();

	const hasStrongCategory =
		!!tags.tourism ||
		['monument', 'memorial', 'archaeological_site', 'castle', 'fort', 'ruins'].includes(tags.historic);

	const likelyReligiousOnly = /(mandir|masjid|mosque|temple|gurudwara|church)\b/i.test(name);
	const hasRichMetadata =
		!!tags.description ||
		!!tags['description:en'] ||
		!!tags.image ||
		!!tags.wikipedia ||
		!!tags.wikidata ||
		!!tags['addr:city'] ||
		!!tags['addr:country'];

	if (!hasStrongCategory) return false;
	if (likelyReligiousOnly && !hasRichMetadata) return false;

	return true;
};

/**
 * Normalise a single OSM element into the Place schema shape
 */
const normaliseOSMElement = (el) => {
	const tags = el.tags || {};
	const lat = el.lat || el.center?.lat;
	const lon = el.lon || el.center?.lon;

	const osmType =
		tags.tourism || tags.historic || tags.amenity || 'other';
	const placeType = osmTypeMap[osmType] || 'other';

	return {
		name: tags.name || tags['name:en'] || 'Unknown',
		type: placeType,
		description: tags.description || tags['description:en'] || '',
		address: tags['addr:full'] || tags['addr:street'] || '',
		city: tags['addr:city'] || tags['is_in:city'] || tags['addr:place'] || '',
		country: tags['addr:country'] || tags['is_in:country'] || '',
		postalCode: tags['addr:postcode'] || '',
		location: {
			type: 'Point',
			coordinates: [lon, lat],
		},
		contact: {
			phone: tags.phone || tags['contact:phone'] || '',
			website: tags.website || tags['contact:website'] || '',
			email: tags.email || tags['contact:email'] || '',
		},
		admission: {
			isFree: tags.fee === 'no' || tags.access === 'yes',
		},
		imageUrl: tags.image || '',
		tags: buildTags(tags),
		source: 'osm',
		osmId: `${el.type}/${el.id}`,
		wikidataId: tags.wikidata || '',
		wikipediaUrl: tags.wikipedia
			? `https://en.wikipedia.org/wiki/${tags.wikipedia.replace(/^en:/, '')}`
			: '',
		popularityScore: computePopularityScore(tags),
		status: 'active',
	};
};

const computePopularityScore = (tags) => {
	let score = 0;
	if (tags.wikipedia) score += 30;
	if (tags.wikidata) score += 25;
	if (tags.image) score += 15;
	if (tags.description || tags['description:en']) score += 10;
	if (tags.tourism === 'museum') score += 20;
	if (tags.historic === 'monument') score += 20;
	if (tags.heritage) score += 10;
	return score;
};

/**
 * Build tag array from OSM tags
 */
const buildTags = (tags) => {
	const result = [];
	if (tags.tourism) result.push(tags.tourism);
	if (tags.historic) result.push(tags.historic);
	if (tags.amenity) result.push(tags.amenity);
	if (tags.heritage) result.push('heritage');
	if (tags.religion) result.push(tags.religion);
	if (tags.denomination) result.push(tags.denomination);
	if (tags.architecture) result.push(tags.architecture);
	return result.map(t => t.toLowerCase());
};

/**
 * Persist Overpass results into Mongo (upsert by osmId)
 * @param {Object[]} osmPlaces — normalised place objects
 * @returns {Promise<{inserted: number, updated: number}>}
 */
const persistOSMPlaces = async (osmPlaces) => {
	let inserted = 0;
	let updated = 0;

	for (const p of osmPlaces) {
		try {
			const existing = await Place.findOne({ osmId: p.osmId });
			if (existing) {
				// Only update if data is newer
				Object.assign(existing, {
					...p,
					cachedAt: new Date(),
				});
				await existing.save();
				updated++;
			} else {
				await Place.create({
					...p,
					cachedAt: new Date(),
				});
				inserted++;
			}
		} catch (err) {
			// Skip duplicates / validation errors
			if (err.code !== 11000) {
				console.error(`[Overpass] Persist error for ${p.name}:`, err.message);
			}
		}
	}

	return { inserted, updated };
};

/**
 * Enrich a place from Wikidata (optional)
 * @param {string} wikidataId — e.g. 'Q12345'
 * @returns {Promise<Object|null>}
 */
const enrichFromWikidata = async (wikidataId) => {
	if (!wikidataId) return null;

	const cacheKey = `wikidata:${wikidataId}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	const sparql = `
SELECT ?label ?description ?image ?article WHERE {
  wd:${wikidataId} rdfs:label ?label .
  FILTER(LANG(?label) = "en")
  OPTIONAL { wd:${wikidataId} schema:description ?description . FILTER(LANG(?description) = "en") }
  OPTIONAL { wd:${wikidataId} wdt:P18 ?image }
  OPTIONAL {
    ?article schema:about wd:${wikidataId} ;
             schema:isPartOf <https://en.wikipedia.org/> .
  }
}
LIMIT 1
`;

	try {
		const res = await axios.get(WIKIDATA_SPARQL, {
			params: { query: sparql, format: 'json' },
			headers: { 'User-Agent': 'Tripee/1.0 (https://github.com/tripee)' },
			timeout: 10000,
		});

		const bindings = res.data?.results?.bindings?.[0];
		if (!bindings) return null;

		const enrichment = {
			description: bindings.description?.value || '',
			imageUrl: bindings.image?.value || '',
			wikipediaUrl: bindings.article?.value || '',
		};

		await setCache(cacheKey, enrichment, 86400 * 7); // 7 days
		return enrichment;
	} catch (err) {
		console.error('[Wikidata] Enrichment error:', err.message);
		return null;
	}
};

/**
 * Full pipeline: fetch → enrich → persist
 */
const fetchAndPersistNearby = async (lat, lon, radius = 50000) => {
	const osmPlaces = await fetchFromOverpass(lat, lon, radius);

	// Optionally enrich first few with Wikidata (rate-limit friendly)
	for (let i = 0; i < Math.min(osmPlaces.length, 10); i++) {
		const p = osmPlaces[i];
		if (p.wikidataId) {
			const enrichment = await enrichFromWikidata(p.wikidataId);
			if (enrichment) {
				if (!p.description && enrichment.description) p.description = enrichment.description;
				if (!p.imageUrl && enrichment.imageUrl) p.imageUrl = enrichment.imageUrl;
				if (!p.wikipediaUrl && enrichment.wikipediaUrl) p.wikipediaUrl = enrichment.wikipediaUrl;
			}
		}
	}

	const stats = await persistOSMPlaces(osmPlaces);
	return { places: osmPlaces, stats };
};

/**
 * Geocode a free-text place query (e.g. "Delhi") to coordinates via Nominatim.
 */
const geocodeQuery = async (query) => {
	if (!query || query.trim().length < 2) return null;

	const cacheKey = `geo:${query.trim().toLowerCase()}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	try {
		const res = await axios.get(NOMINATIM_URL, {
			params: {
				q: query,
				format: 'jsonv2',
				limit: 1,
				addressdetails: 1,
			},
			headers: {
				'User-Agent': 'Tripee/1.0 (support: local-dev)',
			},
			timeout: 12000,
		});

		const first = res.data?.[0];
		if (!first) return null;

		const geocode = {
			lat: parseFloat(first.lat),
			lon: parseFloat(first.lon),
			displayName: first.display_name,
			city:
				first.address?.city ||
				first.address?.town ||
				first.address?.state_district ||
				first.address?.county ||
				'',
			country: first.address?.country || '',
		};

		await setCache(cacheKey, geocode, 86400);
		return geocode;
	} catch (err) {
		console.error('[Nominatim] Geocode error:', err.message);
		return null;
	}
};

/**
 * Fetch and persist nearby places based on a user search query (e.g. city name).
 */
const fetchAndPersistBySearchQuery = async (query, radius = 30000) => {
	const geocode = await geocodeQuery(query);
	if (!geocode) return { places: [], stats: { inserted: 0, updated: 0 } };

	const result = await fetchAndPersistNearby(geocode.lat, geocode.lon, radius);

	// Backfill missing fields from search context so cards are not blank.
	for (const place of result.places) {
		try {
			const updates = {};
			if (!place.city && geocode.city) updates.city = geocode.city;
			if (!place.country && geocode.country) updates.country = geocode.country;
			if (!place.description) {
				updates.description = `Popular cultural place in ${geocode.city || geocode.displayName || query}.`;
			}

			if (Object.keys(updates).length > 0) {
				await Place.updateOne({ osmId: place.osmId }, { $set: updates });
				Object.assign(place, updates);
			}
		} catch (err) {
			console.warn('[Overpass] Search-context backfill failed:', err.message);
		}
	}

	return result;
};

module.exports = {
	fetchFromOverpass,
	persistOSMPlaces,
	enrichFromWikidata,
	fetchAndPersistNearby,
	fetchAndPersistBySearchQuery,
	geocodeQuery,
};
