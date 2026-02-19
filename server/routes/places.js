const express = require('express');
const Place = require('../models/Place');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, optionalAuth, isAdmin } = require('../middleware/auth');
const { validations, validate } = require('../middleware/validation');
const { fetchAndPersistNearby, fetchAndPersistBySearchQuery } = require('../services/overpassService');
const { getCache, setCache } = require('../services/cacheService');
const { findPlaces } = require('../services/hybridDataService');
const { enrichImages } = require('../services/imageEnrichmentService');

const router = express.Router();

const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DISALLOWED_IMAGE_HOSTS = new Set(['images.mapillary.com']);
const normalizeImageUrl = (value) => {
	if (!value || typeof value !== 'string') return null;
	let candidate = value.trim();
	if (!candidate) return null;
	if (candidate.startsWith('//')) candidate = `https:${candidate}`;
	if (!/^https?:\/\//i.test(candidate)) return null;

	try {
		const parsed = new URL(candidate);
		if (DISALLOWED_IMAGE_HOSTS.has(parsed.hostname)) return null;
		return parsed.href;
	} catch {
		return null;
	}
};

const isRichPlace = (place, strictPremium = false) => {
	if (!place) return false;

	const hasGoodDescription = (place.description || '').trim().length >= 40;
	const hasLocation = !!(place.city && place.country);
	const hasMedia = !!(place.imageUrl || place.images?.[0]);
	const hasAuthorityLinks = !!(place.contact?.website || place.wikidataId || place.wikipediaUrl);
	const hasRating = (place.rating?.average || 0) >= 3.5 || (place.rating?.count || 0) >= 20;

	if (strictPremium) {
		return hasMedia && hasGoodDescription && hasLocation && (hasAuthorityLinks || hasRating || place.source === 'seed');
	}

	if (place.source !== 'osm') return true;

	const isNoisyOther = place.type === 'other' && !hasGoodDescription && !hasLocation && !hasMedia;
	return !isNoisyOther || hasAuthorityLinks;
};

const rankPlaces = (items = [], strictPremium = false) => {
	return [...items]
		.filter((item) => (strictPremium ? isRichPlace(item, true) : true))
		.sort((a, b) => {
			const sourceScoreA = a.source === 'seed' ? 2 : 1;
			const sourceScoreB = b.source === 'seed' ? 2 : 1;
			if (sourceScoreA !== sourceScoreB) return sourceScoreB - sourceScoreA;

			const ratingA = a.rating?.average || 0;
			const ratingB = b.rating?.average || 0;
			if (ratingA !== ratingB) return ratingB - ratingA;

			const popularityA = a.popularityScore || 0;
			const popularityB = b.popularityScore || 0;
			if (popularityA !== popularityB) return popularityB - popularityA;

			const descA = (a.description || '').length;
			const descB = (b.description || '').length;
			return descB - descA;
		});
};

/**
 * @route   GET /api/v1/places
 * @desc    Get places with filters
 * @access  Public
 */
router.get('/', optionalAuth, asyncHandler(async (req, res) => {
	const {
		page = 1,
		limit = 20,
		search,
		type,
		country,
		city,
		quality,
		status = 'active',
		useHybrid,
	} = req.query;

	const useHybridSearch = ['1', 'true', 'yes'].includes(String(useHybrid || '').toLowerCase());

	const parsedPage = parseInt(page);
	const parsedLimit = parseInt(limit);
	const strictPremium = String(quality || '').toLowerCase() === 'premium';

	const query = {};

	// Status filter
	if (req.user && req.user.role === 'admin') {
		if (status) query.status = status;
	} else {
		query.status = 'active';
	}

	if (search) {
		const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
		query.$or = [
			{ name: safeRegex },
			{ description: safeRegex },
			{ city: safeRegex },
			{ country: safeRegex },
			{ tags: { $in: [String(search).trim().toLowerCase()] } },
		];

		// If local search is sparse, fetch live OSM data for this city/query.
		if (parsedPage === 1) {
			const localCount = await Place.countDocuments(query);
			if (localCount < 8 && String(search).trim().length >= 3) {
				try {
					await fetchAndPersistBySearchQuery(String(search).trim());
				} catch (err) {
					console.warn('[Places] Live search fetch failed:', err.message);
				}
			}
		}
	}
	if (type) query.type = type;
	if (country) query.country = country;
	if (city) query.city = city;

	if (search && parsedPage === 1 && useHybridSearch) {
		try {
			const hybridPlaces = await findPlaces({
				query: String(search).trim(),
				type: type || undefined,
				limit: Math.max(parsedLimit, 20),
				minResults: Math.min(Math.max(parsedLimit, 6), 12),
			});

			if (Array.isArray(hybridPlaces) && hybridPlaces.length > 0) {
				const lowerCountry = String(country || '').toLowerCase();
				const lowerCity = String(city || '').toLowerCase();

				const filteredHybrid = hybridPlaces.filter((place) => {
					if (type && place.type !== type) return false;
					if (country && !String(place.country || '').toLowerCase().includes(lowerCountry)) return false;
					if (city && !String(place.city || '').toLowerCase().includes(lowerCity)) return false;
					if (!req.user || req.user.role !== 'admin') {
						if (place.status && place.status !== 'active') return false;
					}
					return true;
				});

				const rankedHybrid = rankPlaces(filteredHybrid, strictPremium);

				return res.json({
					success: true,
					data: {
						places: rankedHybrid.slice(0, parsedLimit),
						pagination: {
							page: 1,
							limit: parsedLimit,
							total: rankedHybrid.length,
							pages: Math.max(1, Math.ceil(rankedHybrid.length / parsedLimit)),
						},
						source: 'hybrid',
					},
				});
			}
		} catch (err) {
			console.warn('[Places] Hybrid pipeline failed, falling back to local query:', err.message);
		}
	}

	if (!search && parsedPage === 1) {
		const expansionKey = 'places:auto-expand:seed';
		const alreadyExpanded = await getCache(expansionKey);
		const localActiveCount = await Place.countDocuments({ status: 'active' });

		if (!alreadyExpanded && localActiveCount < 350) {
			const bootstrapQueries = [
				'Delhi India',
				'Mumbai India',
				'Jaipur India',
				'Paris France',
				'Rome Italy',
				'Istanbul Turkey',
				'Tokyo Japan',
				'Cairo Egypt',
			];

			for (const queryText of bootstrapQueries) {
				try {
					await fetchAndPersistBySearchQuery(queryText);
				} catch {
					// continue best-effort
				}
			}

			await setCache(expansionKey, true, 86400);
		}
	}

	// Use response cache for non-search default listing (avoids repeated heavy scans)
	const listCacheKey = !search ? `places:v2:list:p${parsedPage}:l${parsedLimit}:t${type || 'all'}` : null;
	if (listCacheKey) {
		const cachedList = await getCache(listCacheKey);
		if (cachedList) {
			return res.json({ success: true, data: cachedList });
		}
	}

	const allPlaces = await Place.find(query)
		.sort({ 'rating.average': -1, 'rating.count': -1, popularityScore: -1 })
		.limit(2000)
		.lean();

	const ranked = rankPlaces(allPlaces, strictPremium);
	const total = ranked.length;
	const skip = (parsedPage - 1) * parsedLimit;
	const places = ranked.slice(skip, skip + parsedLimit);

	// Enrich images for places missing imageUrl
	for (const p of places) {
		if (!p.imageUrl && Array.isArray(p.images) && p.images.length > 0) {
			const first = p.images[0];
			p.imageUrl = typeof first === 'string' ? first : (first?.url || first?.thumbnailUrl || null);
		}
		p.imageUrl = normalizeImageUrl(p.imageUrl);
	}
	const needEnrich = places.filter(p => !p.imageUrl);
	if (needEnrich.length > 0) {
		try { await enrichImages(needEnrich, 'place'); } catch { }
	}

	const responseData = {
		places,
		pagination: {
			page: parsedPage,
			limit: parsedLimit,
			total,
			pages: Math.ceil(total / parsedLimit),
		},
	};

	// Cache non-search listing for 5 min
	if (listCacheKey) {
		await setCache(listCacheKey, responseData, 300);
	}

	res.json({ success: true, data: responseData });
}));

/**
 * @route   GET /api/v1/places/nearby
 * @desc    Get places near coordinates — first query Mongo, then Overpass if sparse
 * @access  Public
 */
router.get('/nearby', asyncHandler(async (req, res) => {
	const { lat, lon, radius = 50000, limit = 20 } = req.query;

	if (!lat || !lon) {
		throw new AppError('Latitude and longitude are required', 400);
	}

	const parsedLat = parseFloat(lat);
	const parsedLon = parseFloat(lon);
	const parsedRadius = parseInt(radius);
	const parsedLimit = parseInt(limit);

	// 1. Try local Mongo first (fastest)
	let places = await Place.find({
		location: {
			$near: {
				$geometry: {
					type: 'Point',
					coordinates: [parsedLon, parsedLat],
				},
				$maxDistance: parsedRadius,
			},
		},
		status: 'active',
	})
		.limit(parsedLimit)
		.lean();

	places = rankPlaces(places, true);

	// 2. If too few results, fetch from Overpass + persist
	if (places.length < 5) {
		try {
			const { places: osmPlaces } = await fetchAndPersistNearby(parsedLat, parsedLon, parsedRadius);
			if (osmPlaces.length > 0) {
				// Re-query Mongo after persisting
				places = await Place.find({
					location: {
						$near: {
							$geometry: {
								type: 'Point',
								coordinates: [parsedLon, parsedLat],
							},
							$maxDistance: parsedRadius,
						},
					},
					status: 'active',
				})
					.limit(parsedLimit)
					.lean();

				places = rankPlaces(places, true);
			}
		} catch (err) {
			console.error('[Nearby] Overpass fallback error:', err.message);
			// Continue with whatever Mongo returned
		}
	}

	for (const p of places) {
		if (!p.imageUrl && Array.isArray(p.images) && p.images.length > 0) {
			const first = p.images[0];
			p.imageUrl = typeof first === 'string' ? first : (first?.url || first?.thumbnailUrl || null);
		}
		p.imageUrl = normalizeImageUrl(p.imageUrl);
	}
	const needEnrichNearby = places.filter((p) => !p.imageUrl);
	if (needEnrichNearby.length > 0) {
		try { await enrichImages(needEnrichNearby, 'place'); } catch { }
	}

	res.json({
		success: true,
		data: places,
	});
}));

/**
 * @route   GET /api/v1/places/trending
 * @desc    Get trending / popular places (highest rated, most popular)
 * @access  Public
 */
router.get('/trending', asyncHandler(async (req, res) => {
	const { limit = 20, city, search } = req.query;
	const filterTerm = (city || search || '').trim();

	const cacheKey = `places:v2:trending:${limit}:${filterTerm.toLowerCase()}`;
	const cached = await getCache(cacheKey);
	if (cached) {
		return res.json({ success: true, data: { places: cached, city: filterTerm || null } });
	}

	const query = { status: 'active' };
	if (filterTerm) {
		const safeRegex = new RegExp(escapeRegex(filterTerm), 'i');
		query.$or = [
			{ name: safeRegex },
			{ city: safeRegex },
			{ country: safeRegex },
			{ description: safeRegex },
			{ tags: { $in: [filterTerm.toLowerCase()] } },
		];
	}

	const places = await Place.find(query)
		.sort({ 'rating.average': -1, 'rating.count': -1, popularityScore: -1 })
		.limit(parseInt(limit))
		.lean();

	const rankedPlaces = rankPlaces(places, true);

	// Enrich images for trending places
	for (const p of rankedPlaces) {
		if (!p.imageUrl && Array.isArray(p.images) && p.images.length > 0) {
			const first = p.images[0];
			p.imageUrl = typeof first === 'string' ? first : (first?.url || first?.thumbnailUrl || null);
		}
		p.imageUrl = normalizeImageUrl(p.imageUrl);
	}
	const needEnrich = rankedPlaces.filter(p => !p.imageUrl);
	if (needEnrich.length > 0) {
		try { await enrichImages(needEnrich, 'place'); } catch { }
	}

	await setCache(cacheKey, rankedPlaces, 1800);

	res.json({
		success: true,
		data: { places: rankedPlaces, city: filterTerm || null },
	});
}));

/**
 * @route   GET /api/v1/places/public-stats
 * @desc    Get public statistics for landing page (cached 10 min)
 * @access  Public
 */
router.get('/public-stats', asyncHandler(async (req, res) => {
	const cacheKey = 'public-stats';
	const cached = await getCache(cacheKey);
	if (cached) return res.json({ success: true, data: cached });

	const Artifact = require('../models/Artifact');
	const User = require('../models/User');

	const [placesCount, artifactsCount, usersCount, countriesAgg] = await Promise.all([
		Place.countDocuments({ status: 'active' }),
		Artifact.countDocuments({ status: 'published' }),
		User.countDocuments({ isActive: true }),
		Place.distinct('country', { status: 'active', country: { $ne: null, $ne: '' } }),
	]);

	const stats = {
		places: placesCount,
		artifacts: artifactsCount,
		users: usersCount,
		countries: countriesAgg.length,
	};

	await setCache(cacheKey, stats, 600); // 10 min

	res.json({ success: true, data: stats });
}));

/**
 * @route   GET /api/v1/places/:id
 * @desc    Get place by ID
 * @access  Public
 */
router.get('/:id', validations.objectId, validate, asyncHandler(async (req, res) => {
	const place = await Place.findById(req.params.id)
		.populate('artifacts', 'title images')
		.lean();

	if (!place) {
		throw new AppError('Place not found', 404);
	}

	if (!place.imageUrl && Array.isArray(place.images) && place.images.length > 0) {
		const firstImage = place.images[0];
		if (typeof firstImage === 'string') {
			place.imageUrl = firstImage;
		} else {
			place.imageUrl = firstImage?.url || firstImage?.thumbnailUrl || place.imageUrl;
		}
	}
	place.imageUrl = normalizeImageUrl(place.imageUrl);

	const [enrichedPlace] = await enrichImages([place], 'place');

	res.json({
		success: true,
		data: enrichedPlace,
	});
}));

/**
 * @route   POST /api/v1/places
 * @desc    Create new place
 * @access  Private (Admin)
 */
router.post('/', authenticate, isAdmin, validations.createPlace, validate, asyncHandler(async (req, res) => {
	const place = await Place.create({
		...req.body,
		createdBy: req.user._id,
	});

	res.status(201).json({
		success: true,
		data: place,
	});
}));

/**
 * @route   PUT /api/v1/places/:id
 * @desc    Update place
 * @access  Private (Admin)
 */
router.put('/:id', authenticate, isAdmin, validations.objectId, validate, asyncHandler(async (req, res) => {
	const place = await Place.findByIdAndUpdate(
		req.params.id,
		req.body,
		{ new: true, runValidators: true }
	);

	if (!place) {
		throw new AppError('Place not found', 404);
	}

	res.json({
		success: true,
		data: place,
	});
}));

/**
 * @route   DELETE /api/v1/places/:id
 * @desc    Delete place
 * @access  Private (Admin)
 */
router.delete('/:id', authenticate, isAdmin, validations.objectId, validate, asyncHandler(async (req, res) => {
	const place = await Place.findById(req.params.id);

	if (!place) {
		throw new AppError('Place not found', 404);
	}

	place.status = 'permanently_closed';
	await place.save();

	res.json({
		success: true,
		message: 'Place deleted successfully',
	});
}));

module.exports = router;
