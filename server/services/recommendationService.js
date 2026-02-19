/**
 * Recommendation Engine
 *
 * Interest-based recommendations that map user interests to:
 *  • OSM/Overpass tags for place search
 *  • Artifact categories and tags for artifact search
 *  • Met Museum search terms
 *
 * Also provides collaborative-style "similar travelers liked" from
 * existing rating/view data in Mongo.
 */

const Place = require('../models/Place');
const Artifact = require('../models/Artifact');
const { getCache, setCache } = require('./cacheService');

/* ── Interest → Search Tag Mapping ── */

const INTEREST_TO_PLACE_TAGS = {
	// Art & Museums
	art: ['museum', 'gallery', 'artwork'],
	museums: ['museum', 'gallery'],
	painting: ['museum', 'gallery', 'artwork'],
	sculpture: ['museum', 'gallery'],
	contemporary: ['gallery', 'artwork', 'museum'],
	photography: ['gallery', 'museum'],

	// History & Heritage
	history: ['monument', 'memorial', 'archaeological_site', 'castle', 'fort', 'ruins'],
	archaeology: ['archaeological_site', 'ruins'],
	ancient: ['archaeological_site', 'ruins', 'monument'],
	medieval: ['castle', 'fort', 'monument'],
	war: ['memorial', 'monument', 'fort'],
	heritage: ['monument', 'heritage', 'castle'],

	// Architecture
	architecture: ['castle', 'palace', 'church', 'temple', 'mosque', 'monument'],
	religious: ['church', 'temple', 'mosque', 'landmark'],
	gothic: ['church', 'castle', 'monument'],

	// Nature & Outdoors
	nature: ['viewpoint', 'attraction'],
	gardens: ['attraction'],
	scenic: ['viewpoint'],

	// General Culture
	culture: ['museum', 'gallery', 'monument', 'attraction'],
	local: ['attraction', 'museum'],
	food: ['attraction'],
	music: ['museum', 'attraction'],
	literature: ['museum', 'landmark'],
};

const INTEREST_TO_ARTIFACT_CATEGORIES = {
	art: ['painting', 'sculpture'],
	painting: ['painting'],
	sculpture: ['sculpture'],
	ancient: ['artifact', 'sculpture', 'ceramic'],
	history: ['artifact', 'manuscript', 'weapon'],
	textile: ['textile'],
	ceramic: ['ceramic'],
	jewelry: ['jewelry'],
	weapons: ['weapon'],
	manuscripts: ['manuscript'],
	architecture: ['architecture'],
	tools: ['tool'],
};

const INTEREST_TO_MET_TERMS = {
	art: ['painting', 'sculpture'],
	painting: ['painting', 'oil canvas', 'watercolor'],
	sculpture: ['sculpture', 'statue', 'marble'],
	ancient: ['ancient', 'antiquities', 'Egyptian'],
	egyptian: ['Egypt', 'Egyptian', 'pharaoh'],
	greek: ['Greek', 'Hellenistic', 'Athens'],
	roman: ['Roman', 'Rome', 'Latin'],
	asian: ['Asian', 'Chinese', 'Japanese', 'Indian'],
	medieval: ['medieval', 'Gothic', 'Renaissance'],
	islamic: ['Islamic', 'Middle Eastern'],
	textile: ['textile', 'costume', 'fabric'],
	ceramic: ['ceramic', 'porcelain', 'pottery'],
	jewelry: ['jewelry', 'gold', 'silver ornament'],
	weapon: ['arms', 'armor', 'sword'],
};

/**
 * Map an array of user interest strings to OSM place tags.
 * @param {string[]} interests
 * @returns {string[]}
 */
function interestsToPlaceTags(interests = []) {
	const tags = new Set();
	for (const interest of interests) {
		const key = interest.toLowerCase().trim();
		const mapped = INTEREST_TO_PLACE_TAGS[key];
		if (mapped) mapped.forEach((t) => tags.add(t));
		else tags.add(key); // pass unknown interests as-is
	}
	return [...tags];
}

/**
 * Map an array of user interests to artifact categories.
 * @param {string[]} interests
 * @returns {string[]}
 */
function interestsToArtifactCategories(interests = []) {
	const cats = new Set();
	for (const interest of interests) {
		const key = interest.toLowerCase().trim();
		const mapped = INTEREST_TO_ARTIFACT_CATEGORIES[key];
		if (mapped) mapped.forEach((c) => cats.add(c));
	}
	return [...cats];
}

/**
 * Map interests to Met Museum search terms.
 * @param {string[]} interests
 * @returns {string[]}
 */
function interestsToMetTerms(interests = []) {
	const terms = new Set();
	for (const interest of interests) {
		const key = interest.toLowerCase().trim();
		const mapped = INTEREST_TO_MET_TERMS[key];
		if (mapped) mapped.forEach((t) => terms.add(t));
	}
	return [...terms];
}

/* ── Recommendation Functions ── */

/**
 * Get recommended places based on user interests and optional destination.
 *
 * @param {{ interests: string[], city?: string, country?: string,
 *           lat?: number, lon?: number, limit?: number }} params
 * @returns {Promise<Object[]>}
 */
async function getRecommendedPlaces({ interests = [], city, country, lat, lon, limit = 12 }) {
	const cacheKey = `rec:places:${interests.sort().join(',')}:${city || ''}:${country || ''}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	const tags = interestsToPlaceTags(interests);
	const query = { status: 'active' };

	if (tags.length) {
		query.$or = [
			{ tags: { $in: tags } },
			{ type: { $in: tags } },
		];
	}

	if (city) query.city = { $regex: new RegExp(city, 'i') };
	if (country) query.country = { $regex: new RegExp(country, 'i') };

	if (lat && lon) {
		query.location = {
			$near: {
				$geometry: { type: 'Point', coordinates: [Number(lon), Number(lat)] },
				$maxDistance: 100000, // 100 km
			},
		};
	}

	const places = await Place.find(query)
		.sort({ popularityScore: -1, 'rating.average': -1 })
		.limit(limit)
		.lean();

	if (places.length) {
		await setCache(cacheKey, places, 3600); // 1 h
	}

	return places;
}

/**
 * Get recommended artifacts based on user interests.
 *
 * @param {{ interests: string[], limit?: number }} params
 * @returns {Promise<Object[]>}
 */
async function getRecommendedArtifacts({ interests = [], limit = 12 }) {
	const cacheKey = `rec:artifacts:${interests.sort().join(',')}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	const categories = interestsToArtifactCategories(interests);
	const metTerms = interestsToMetTerms(interests);

	const query = { status: 'published' };

	const orClauses = [];
	if (categories.length) {
		orClauses.push({ category: { $in: categories } });
	}
	if (metTerms.length) {
		orClauses.push({ tags: { $in: metTerms.map((t) => t.toLowerCase()) } });
	}
	if (interests.length) {
		orClauses.push({ tags: { $in: interests.map((i) => i.toLowerCase()) } });
	}

	if (orClauses.length) {
		query.$or = orClauses;
	}

	const artifacts = await Artifact.find(query)
		.sort({ viewCount: -1, averageRating: -1 })
		.limit(limit)
		.populate('images', 'url thumbnailUrl')
		.lean();

	if (artifacts.length) {
		await setCache(cacheKey, artifacts, 3600);
	}

	return artifacts;
}

/**
 * Get "similar travelers liked" — artifacts popular among those
 * who also viewed the given artifact.
 *
 * Simplified: same-category + same-country, sorted by popularity.
 *
 * @param {string} artifactId
 * @param {number} limit
 * @returns {Promise<Object[]>}
 */
async function getSimilarArtifacts(artifactId, limit = 6) {
	const cacheKey = `rec:similar:${artifactId}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	const artifact = await Artifact.findById(artifactId).lean();
	if (!artifact) return [];

	const orClauses = [];
	if (artifact.category) orClauses.push({ category: artifact.category });
	if (artifact.originCountry) {
		orClauses.push({ originCountry: { $regex: new RegExp(artifact.originCountry, 'i') } });
	}
	if (artifact.tags?.length) {
		orClauses.push({ tags: { $in: artifact.tags } });
	}

	const query = {
		_id: { $ne: artifact._id },
		status: 'published',
	};
	if (orClauses.length) query.$or = orClauses;

	const similar = await Artifact.find(query)
		.sort({ viewCount: -1, averageRating: -1 })
		.limit(limit)
		.populate('images', 'url thumbnailUrl')
		.lean();

	if (similar.length) {
		await setCache(cacheKey, similar, 3600);
	}

	return similar;
}

module.exports = {
	interestsToPlaceTags,
	interestsToArtifactCategories,
	interestsToMetTerms,
	getRecommendedPlaces,
	getRecommendedArtifacts,
	getSimilarArtifacts,
	INTEREST_TO_PLACE_TAGS,
	INTEREST_TO_ARTIFACT_CATEGORIES,
};
