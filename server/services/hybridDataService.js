/**
 * Hybrid 3-Layer Data Pipeline
 *
 * Layer 1 — Mongo (persisted) + Redis (hot cache)
 * Layer 2 — External APIs (OSM / Met Museum / OpenTripMap / Wikidata)
 * Layer 3 — Groq AI fallback (generates context when all else fails)
 *
 * Each query tries layers in order; the first to return ≥ minResults wins.
 * Results from layer 2 are persisted back into Mongo & cached in Redis.
 * Results from layer 3 are returned but flagged with source:"ai".
 */

const Place = require('../models/Place');
const Artifact = require('../models/Artifact');
const { getCache, setCache } = require('./cacheService');
const { fetchAndPersistBySearchQuery, fetchAndPersistNearby } = require('./overpassService');
const { enrichFromMetForSearch } = require('./artifactIngestService');
const { generateAIPlaces, generateAIArtifacts } = require('./groqService');

const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ──────────────────────────────────────────────────────────
 * PLACES PIPELINE
 * ────────────────────────────────────────────────────────── */

/**
 * Unified place search across all 3 layers.
 *
 * @param {{ query: string, lat?: number, lon?: number, radius?: number,
 *           type?: string, limit?: number, minResults?: number }} opts
 * @returns {Promise<{ places: Object[], source: string }>}
 */
async function findPlaces({
	query,
	lat,
	lon,
	radius = 50000,
	type,
	limit = 20,
	minResults = 5,
}) {
	const cacheKey = `hybrid:places:${(query || '').toLowerCase()}:${lat || ''}:${lon || ''}:${type || ''}`;

	/* ── Layer 0: Redis hot cache ── */
	const cached = await getCache(cacheKey);
	if (cached && cached.length >= minResults) {
		return { places: cached.slice(0, limit), source: 'cache' };
	}

	/* ── Layer 1: MongoDB ── */
	let mongoPlaces = [];
	try {
		const mongoQuery = { status: 'active' };

		if (query) {
			const safeRegex = new RegExp(escapeRegex(String(query).trim()), 'i');
			mongoQuery.$or = [
				{ name: safeRegex },
				{ description: safeRegex },
				{ city: safeRegex },
				{ country: safeRegex },
				{ tags: { $in: [String(query).trim().toLowerCase()] } },
			];
		}

		if (lat && lon) {
			mongoQuery.location = {
				$near: {
					$geometry: { type: 'Point', coordinates: [Number(lon), Number(lat)] },
					$maxDistance: radius,
				},
			};
		}

		if (type) mongoQuery.type = type;

		mongoPlaces = await Place.find(mongoQuery)
			.sort({ popularityScore: -1, 'rating.average': -1 })
			.limit(limit)
			.lean();
	} catch (err) {
		console.warn('[HybridData] Mongo places query failed:', err.message);
	}

	if (mongoPlaces.length >= minResults) {
		await setCache(cacheKey, mongoPlaces, 3600); // 1 h
		return { places: mongoPlaces.slice(0, limit), source: 'mongo' };
	}

	/* ── Layer 2: External APIs (Overpass / Wikidata) ── */
	let externalPlaces = [];
	try {
		if (lat && lon) {
			const result = await fetchAndPersistNearby(Number(lat), Number(lon), radius);
			externalPlaces = result?.places || [];
		} else if (query) {
			const result = await fetchAndPersistBySearchQuery(String(query).trim(), radius);
			externalPlaces = result?.places || [];
		}
	} catch (err) {
		console.warn('[HybridData] External place fetch failed:', err.message);
	}

	// Re-query Mongo after external persist
	if (externalPlaces.length > 0) {
		try {
			const refreshQuery = { status: 'active' };
			if (query) {
				const safeRegex = new RegExp(escapeRegex(String(query).trim()), 'i');
				refreshQuery.$or = [
					{ name: safeRegex },
					{ city: safeRegex },
					{ country: safeRegex },
				];
			}
			if (type) refreshQuery.type = type;

			mongoPlaces = await Place.find(refreshQuery)
				.sort({ popularityScore: -1, 'rating.average': -1 })
				.limit(limit)
				.lean();
		} catch {
			// keep whatever we had
		}
	}

	if (mongoPlaces.length >= minResults) {
		await setCache(cacheKey, mongoPlaces, 3600);
		return { places: mongoPlaces.slice(0, limit), source: 'external' };
	}

	/* ── Layer 3: Groq AI fallback ── */
	let aiPlaces = [];
	try {
		const city = query || '';
		aiPlaces = await generateAIPlaces({
			query: query || 'popular tourist attractions',
			city,
			country: '',
			limit: Math.max(limit - mongoPlaces.length, 6),
		});

		// Tag AI-generated places so the frontend can show a badge
		aiPlaces = aiPlaces.map((p) => ({
			...p,
			_isAI: true,
			source: 'ai',
			status: 'active',
			location: { type: 'Point', coordinates: [lon || 0, lat || 0] },
		}));
	} catch (err) {
		console.warn('[HybridData] AI place fallback failed:', err.message);
	}

	const merged = [...mongoPlaces, ...aiPlaces].slice(0, limit);
	if (merged.length > 0) {
		await setCache(cacheKey, merged, 1800); // 30 min for mixed results
	}

	return { places: merged, source: aiPlaces.length > 0 ? 'ai_fallback' : 'external' };
}

/* ──────────────────────────────────────────────────────────
 * ARTIFACTS PIPELINE
 * ────────────────────────────────────────────────────────── */

/**
 * Unified artifact search across all 3 layers.
 *
 * @param {{ query: string, category?: string, tags?: string[],
 *           limit?: number, minResults?: number }} opts
 * @returns {Promise<{ artifacts: Object[], source: string }>}
 */
async function findArtifacts({
	query,
	category,
	tags,
	limit = 20,
	minResults = 5,
}) {
	const cacheKey = `hybrid:artifacts:${(query || '').toLowerCase()}:${category || ''}`;

	/* ── Layer 0: Redis hot cache ── */
	const cached = await getCache(cacheKey);
	if (cached && cached.length >= minResults) {
		return { artifacts: cached.slice(0, limit), source: 'cache' };
	}

	/* ── Layer 1: MongoDB ── */
	let mongoArtifacts = [];
	try {
		const mongoQuery = { status: 'published' };

		if (query) {
			const safeRegex = new RegExp(escapeRegex(String(query).trim()), 'i');
			const lowerSearch = String(query).trim().toLowerCase();
			mongoQuery.$or = [
				{ title: safeRegex },
				{ description: safeRegex },
				{ originCountry: safeRegex },
				{ era: safeRegex },
				{ medium: safeRegex },
				{ artist: safeRegex },
				{ culture: safeRegex },
				{ tags: { $in: [lowerSearch] } },
			];
		}

		if (category) mongoQuery.category = category;
		if (tags && tags.length) {
			mongoQuery.tags = { $in: tags.map((t) => t.toLowerCase()) };
		}

		mongoArtifacts = await Artifact.find(mongoQuery)
			.sort({ viewCount: -1, averageRating: -1 })
			.limit(limit)
			.populate('images', 'url thumbnailUrl')
			.lean();
	} catch (err) {
		console.warn('[HybridData] Mongo artifacts query failed:', err.message);
	}

	if (mongoArtifacts.length >= minResults) {
		await setCache(cacheKey, mongoArtifacts, 3600);
		return { artifacts: mongoArtifacts.slice(0, limit), source: 'mongo' };
	}

	/* ── Layer 2: Met Museum API enrichment ── */
	try {
		if (query) {
			await enrichFromMetForSearch(String(query).trim(), Math.max(15, limit));
		}
	} catch (err) {
		console.warn('[HybridData] Met enrichment failed:', err.message);
	}

	// Re-query Mongo after Met enrichment
	try {
		const refreshQuery = { status: 'published' };
		if (query) {
			const safeRegex = new RegExp(escapeRegex(String(query).trim()), 'i');
			refreshQuery.$or = [
				{ title: safeRegex },
				{ description: safeRegex },
				{ originCountry: safeRegex },
				{ tags: { $in: [String(query).trim().toLowerCase()] } },
			];
		}
		if (category) refreshQuery.category = category;

		mongoArtifacts = await Artifact.find(refreshQuery)
			.sort({ viewCount: -1, averageRating: -1 })
			.limit(limit)
			.populate('images', 'url thumbnailUrl')
			.lean();
	} catch {
		// keep previous results
	}

	if (mongoArtifacts.length >= minResults) {
		await setCache(cacheKey, mongoArtifacts, 3600);
		return { artifacts: mongoArtifacts.slice(0, limit), source: 'met' };
	}

	/* ── Layer 3: Groq AI fallback ── */
	let aiArtifacts = [];
	try {
		aiArtifacts = await generateAIArtifacts({
			query: query || 'famous artifacts',
			category,
			limit: Math.max(limit - mongoArtifacts.length, 6),
		});

		aiArtifacts = aiArtifacts.map((a) => ({
			...a,
			_isAI: true,
			source: 'ai',
			status: 'published',
			imageUrl: '',
			viewCount: 0,
			averageRating: 0,
		}));
	} catch (err) {
		console.warn('[HybridData] AI artifact fallback failed:', err.message);
	}

	const merged = [...mongoArtifacts, ...aiArtifacts].slice(0, limit);
	if (merged.length > 0) {
		await setCache(cacheKey, merged, 1800);
	}

	return { artifacts: merged, source: aiArtifacts.length > 0 ? 'ai_fallback' : 'met' };
}

module.exports = {
	findPlaces,
	findArtifacts,
};
