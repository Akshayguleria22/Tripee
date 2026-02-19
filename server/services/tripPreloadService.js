const Place = require('../models/Place');
const { getCache, setCache } = require('./cacheService');
const { fetchAndPersistNearby, fetchAndPersistBySearchQuery } = require('./overpassService');
const { enrichFromMetForSearch } = require('./artifactIngestService');

const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildPreloadCacheKey = (destination = {}) => {
	const city = (destination.city || '').trim().toLowerCase();
	const country = (destination.country || '').trim().toLowerCase();
	const coords = destination.coordinates?.coordinates;

	if (Array.isArray(coords) && coords.length === 2) {
		const [lon, lat] = coords;
		return `trip:preload:geo:${Number(lat).toFixed(2)}:${Number(lon).toFixed(2)}`;
	}

	return `trip:preload:text:${city}:${country}`;
};

const getDestinationSearchQuery = (destination = {}) => {
	const parts = [destination.city, destination.country]
		.filter(Boolean)
		.map((part) => String(part).trim())
		.filter(Boolean);
	return parts.join(', ');
};

const getNearbyPlaceHints = async (destination = {}, radius = 40000) => {
	const coords = destination.coordinates?.coordinates;

	if (Array.isArray(coords) && coords.length === 2) {
		const [lon, lat] = coords;
		return Place.find({
			status: 'active',
			location: {
				$near: {
					$geometry: { type: 'Point', coordinates: [Number(lon), Number(lat)] },
					$maxDistance: radius,
				},
			},
		})
			.select('name city country popularityScore')
			.sort({ popularityScore: -1, 'rating.average': -1 })
			.limit(8)
			.lean();
	}

	const queryText = getDestinationSearchQuery(destination);
	if (!queryText) return [];

	const safe = escapeRegex(queryText);
	return Place.find({
		status: 'active',
		$or: [
			{ city: { $regex: safe, $options: 'i' } },
			{ country: { $regex: safe, $options: 'i' } },
			{ name: { $regex: safe, $options: 'i' } },
		],
	})
		.select('name city country popularityScore')
		.sort({ popularityScore: -1, 'rating.average': -1 })
		.limit(8)
		.lean();
};

const preloadTripDestination = async (destination = {}) => {
	const hasCoords = Array.isArray(destination.coordinates?.coordinates) && destination.coordinates.coordinates.length === 2;
	const queryText = getDestinationSearchQuery(destination);

	if (!hasCoords && !queryText) {
		return { skipped: true, reason: 'no_destination' };
	}

	const cacheKey = buildPreloadCacheKey(destination);
	const cached = await getCache(cacheKey);
	if (cached) {
		return { skipped: true, reason: 'cached', cached };
	}

	let placeStats = { inserted: 0, updated: 0 };
	try {
		if (hasCoords) {
			const [lon, lat] = destination.coordinates.coordinates;
			const result = await fetchAndPersistNearby(Number(lat), Number(lon), 45000);
			placeStats = result?.stats || placeStats;
		} else {
			const result = await fetchAndPersistBySearchQuery(queryText, 45000);
			placeStats = result?.stats || placeStats;
		}
	} catch (error) {
		console.warn('[TripPreload] place preload failed:', error.message);
	}

	const hints = await getNearbyPlaceHints(destination, 50000);
	const terms = [destination.city, destination.country, ...hints.map((p) => p.name)]
		.filter(Boolean)
		.map((t) => String(t).trim())
		.filter((term, index, arr) => term.length > 2 && arr.findIndex((x) => x.toLowerCase() === term.toLowerCase()) === index)
		.slice(0, 4);

	let artifactsFetched = 0;
	for (const term of terms) {
		artifactsFetched += await enrichFromMetForSearch(term, 10);
	}

	const payload = {
		timestamp: new Date().toISOString(),
		query: queryText,
		placeStats,
		artifactsFetched,
		terms,
	};

	await setCache(cacheKey, payload, 43200);
	return payload;
};

module.exports = {
	preloadTripDestination,
};
