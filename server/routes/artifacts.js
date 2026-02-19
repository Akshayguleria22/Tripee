const express = require('express');
const Artifact = require('../models/Artifact');
const ArtifactImage = require('../models/ArtifactImage');
const ArtifactEmbedding = require('../models/ArtifactEmbedding');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, optionalAuth, isAdmin } = require('../middleware/auth');
const { validations, validate } = require('../middleware/validation');
const { getCache, setCache } = require('../services/cacheService');
const { enrichFromMetForSearch } = require('../services/artifactIngestService');
const { findArtifacts } = require('../services/hybridDataService');
const { enrichImages } = require('../services/imageEnrichmentService');

const router = express.Router();
const escapeRegex = (value = '') => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @route   GET /api/v1/artifacts/trending
 * @desc    Get trending artifacts (most viewed + highest rated)
 * @access  Public
 */
router.get('/trending', asyncHandler(async (req, res) => {
	const { limit = 20, city, search } = req.query;
	const filterTerm = (city || search || '').trim();

	const cacheKey = `artifacts:trending:${limit}:${filterTerm.toLowerCase()}`;
	const cached = await getCache(cacheKey);
	if (cached) {
		return res.json({ success: true, data: { artifacts: cached, city: filterTerm || null } });
	}

	const query = { status: 'published' };
	if (filterTerm) {
		const safeRegex = new RegExp(escapeRegex(filterTerm), 'i');
		query.$or = [
			{ title: safeRegex },
			{ originCountry: safeRegex },
			{ description: safeRegex },
			{ 'place.name': safeRegex },
			{ 'place.city': safeRegex },
			{ tags: { $in: [filterTerm.toLowerCase()] } },
		];
	}

	const artifacts = await Artifact.find(query)
		.sort({ viewCount: -1, averageRating: -1 })
		.limit(parseInt(limit))
		.populate('images', 'url thumbnailUrl')
		.lean();

	// Enrich images for artifacts missing imageUrl
	for (const a of artifacts) {
		if (!a.imageUrl) a.imageUrl = a.images?.[0]?.url || a.images?.[0]?.thumbnailUrl || null;
	}
	const needEnrich = artifacts.filter(a => !a.imageUrl);
	if (needEnrich.length > 0) {
		try { await enrichImages(needEnrich, 'artifact'); } catch { }
	}

	await setCache(cacheKey, artifacts, 1800);

	res.json({
		success: true,
		data: { artifacts, city: filterTerm || null },
	});
}));

/**
 * @route   GET /api/v1/artifacts/search-fallback
 * @desc    Metadata-based fallback search (when visual search has no vectors)
 * @access  Public
 */
router.get('/search-fallback', asyncHandler(async (req, res) => {
	const { country, tags, culture, limit = 10 } = req.query;

	const query = { status: 'published' };
	if (country) query.originCountry = { $regex: country, $options: 'i' };
	if (culture) query.culture = { $regex: culture, $options: 'i' };
	if (tags) {
		const tagArr = tags.split(',').map(t => t.trim().toLowerCase());
		query.tags = { $in: tagArr };
	}

	const artifacts = await Artifact.find(query)
		.sort({ averageRating: -1, viewCount: -1 })
		.limit(parseInt(limit))
		.populate('images', 'url thumbnailUrl')
		.lean();

	res.json({
		success: true,
		data: { artifacts, count: artifacts.length },
	});
}));

/**
 * @route   GET /api/v1/artifacts
 * @desc    Get all artifacts with filters and search
 * @access  Public
 */
router.get('/', optionalAuth, asyncHandler(async (req, res) => {
	const {
		page = 1,
		limit = 20,
		search,
		category,
		tags,
		place,
		country,
		status = 'published',
		sortBy = 'createdAt',
		order = 'desc',
		useHybrid,
		enrich,
	} = req.query;

	const useHybridSearch = ['1', 'true', 'yes'].includes(String(useHybrid || '').toLowerCase());
	const enableMetEnrichment = ['1', 'true', 'yes'].includes(String(enrich || '').toLowerCase());

	// Build query
	const query = {};

	// Status filter (only admins can see non-published)
	if (req.user && req.user.role === 'admin') {
		if (status) query.status = status;
	} else {
		query.status = 'published';
	}

	// Text search
	if (search) {
		const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
		const lowerSearch = String(search).trim().toLowerCase();
		query.$or = [
			{ title: safeRegex },
			{ description: safeRegex },
			{ originCountry: safeRegex },
			{ era: safeRegex },
			{ medium: safeRegex },
			{ artist: safeRegex },
			{ tags: { $in: [lowerSearch] } },
			{ 'place.name': safeRegex },
			{ 'place.city': safeRegex },
			{ 'place.country': safeRegex },
		];
	}

	// Filters
	if (category) query.category = category;
	if (tags) {
		const tagArray = tags.split(',').map(t => t.trim().toLowerCase());
		query.tags = { $in: tagArray };
	}
	if (place) {
		query['place.placeId'] = place;
	}
	if (country) query.originCountry = { $regex: escapeRegex(String(country)), $options: 'i' };

	if (search && parseInt(page) === 1 && useHybridSearch) {
		try {
			const tagArray = tags
				? tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
				: [];

			const hybridArtifacts = await findArtifacts({
				query: String(search).trim(),
				category: category || undefined,
				tags: tagArray,
				limit: Math.max(parseInt(limit), 20),
				minResults: Math.min(Math.max(parseInt(limit), 6), 12),
			});

			if (Array.isArray(hybridArtifacts) && hybridArtifacts.length > 0) {
				const safeArtifacts = hybridArtifacts.filter((artifact) => {
					if (category && artifact.category !== category) return false;
					if (country && !new RegExp(escapeRegex(String(country)), 'i').test(String(artifact.originCountry || ''))) return false;
					if (tagArray.length > 0) {
						const artifactTags = Array.isArray(artifact.tags) ? artifact.tags.map((t) => String(t).toLowerCase()) : [];
						if (!tagArray.some((tag) => artifactTags.includes(tag))) return false;
					}
					if (!req.user || req.user.role !== 'admin') {
						if (artifact.status && artifact.status !== 'published') return false;
					}
					return true;
				});

				let sortedHybrid = safeArtifacts;
				if (sortBy === 'popular') {
					sortedHybrid = [...safeArtifacts].sort((a, b) => {
						const viewDiff = (b.viewCount || 0) - (a.viewCount || 0);
						if (viewDiff !== 0) return viewDiff;
						return (b.averageRating || 0) - (a.averageRating || 0);
					});
				}

				return res.json({
					success: true,
					data: {
						artifacts: sortedHybrid.slice(0, parseInt(limit)),
						pagination: {
							page: 1,
							limit: parseInt(limit),
							total: sortedHybrid.length,
							pages: Math.max(1, Math.ceil(sortedHybrid.length / parseInt(limit))),
						},
						source: 'hybrid',
					},
				});
			}
		} catch (err) {
			console.warn('[Artifacts] Hybrid pipeline failed, falling back to existing query:', err.message);
		}
	}

	if (search && parseInt(page) === 1 && enableMetEnrichment) {
		const localCount = await Artifact.countDocuments(query);
		if (localCount < Math.max(8, parseInt(limit))) {
			await enrichFromMetForSearch(search, Math.max(15, parseInt(limit)));
		}
	}

	if (!search && parseInt(page) === 1) {
		const expansionKey = 'artifacts:auto-expand:seed';
		const alreadyExpanded = await getCache(expansionKey);
		const localPublishedCount = await Artifact.countDocuments({ status: 'published' });

		if (!alreadyExpanded && localPublishedCount < 250) {
			const bootstrapTerms = [
				'ancient art',
				'renaissance',
				'indian heritage',
				'asian sculpture',
				'world museum masterpieces',
				'egyptian artifacts',
				'greek antiquities',
				'roman art',
				'islamic art',
				'african art',
				'pre columbian art',
				'buddhist art',
				'chinese ceramics',
				'japanese art',
				'persian art',
			];

			for (const term of bootstrapTerms) {
				try {
					await enrichFromMetForSearch(term, 60);
				} catch {
					// continue best-effort
				}
			}

			await setCache(expansionKey, true, 86400);
		}
	}

	// Pagination
	const skip = (parseInt(page) - 1) * parseInt(limit);

	// Use response cache for non-search default listing
	const listCacheKey = !search ? `artifacts:list:p${page}:l${limit}:c${category||'all'}:s${sortBy}:${order}` : null;
	if (listCacheKey) {
		const cachedList = await getCache(listCacheKey);
		if (cachedList) {
			return res.json({ success: true, data: cachedList });
		}
	}
	
	
	// Sort — support 'popular' as a virtual compound sort
	let sortOptions;
	if (sortBy === 'popular') {
		sortOptions = { viewCount: -1, averageRating: -1 };
	} else {
		const sortOrder = order === 'asc' ? 1 : -1;
		sortOptions = { [sortBy]: sortOrder };
	}

	// Execute query
	const [artifacts, total] = await Promise.all([
		Artifact.find(query)
			.sort(sortOptions)
			.skip(skip)
			.limit(parseInt(limit))
			.populate('images', 'url thumbnailUrl')
			.populate('place.placeId', 'name location')
			.lean(),
		Artifact.countDocuments(query),
	]);

	// Enrich images for artifacts missing imageUrl (runs Wikipedia lookup)
	const needEnrich = artifacts.filter(a => !a.imageUrl && !a.images?.[0]?.url);
	if (needEnrich.length > 0) {
		try { await enrichImages(needEnrich, 'artifact'); } catch { }
	}
	// Ensure imageUrl is set from populated images if available
	for (const a of artifacts) {
		if (!a.imageUrl) {
			a.imageUrl = a.images?.[0]?.url || a.images?.[0]?.thumbnailUrl || null;
		}
	}

	res.json({
		success: true,
		data: {
			artifacts,
			pagination: {
				page: parseInt(page),
				limit: parseInt(limit),
				total,
				pages: Math.ceil(total / parseInt(limit)),
			},
		},
	});

	// Cache non-search listing for 5 min (fire-and-forget)
	if (listCacheKey) {
		setCache(listCacheKey, {
			artifacts,
			pagination: {
				page: parseInt(page),
				limit: parseInt(limit),
				total,
				pages: Math.ceil(total / parseInt(limit)),
			},
		}, 300).catch(() => {});
	}
}));

/**
 * @route   GET /api/v1/artifacts/:id
 * @desc    Get artifact by ID
 * @access  Public
 */
router.get('/:id', validations.objectId, validate, optionalAuth, asyncHandler(async (req, res) => {
	const artifact = await Artifact.findById(req.params.id)
		.populate('images')
		.populate('place.placeId')
		.populate('relatedArtifacts', 'title images')
		.populate('createdBy', 'name email')
		.lean();

	if (!artifact) {
		throw new AppError('Artifact not found', 404);
	}

	// Only show non-published to admins
	if (artifact.status !== 'published' && (!req.user || req.user.role !== 'admin')) {
		throw new AppError('Artifact not found', 404);
	}

	if (!artifact.imageUrl) {
		const firstImage = artifact.images?.[0];
		artifact.imageUrl = firstImage?.url || firstImage?.thumbnailUrl || artifact.imageUrl;
	}

	const [enrichedArtifact] = await enrichImages([artifact], 'artifact');

	// Increment view count
	await Artifact.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } });

	res.json({
		success: true,
		data: enrichedArtifact,
	});
}));

/**
 * @route   POST /api/v1/artifacts
 * @desc    Create new artifact (admin only)
 * @access  Private (Admin)
 */
router.post('/', authenticate, isAdmin, validations.createArtifact, validate, asyncHandler(async (req, res) => {
	const artifactData = {
		...req.body,
		createdBy: req.user._id,
		approvedBy: req.user._id,
		approvedAt: new Date(),
		status: 'published',
	};

	const artifact = await Artifact.create(artifactData);

	res.status(201).json({
		success: true,
		data: artifact,
	});
}));

/**
 * @route   PUT /api/v1/artifacts/:id
 * @desc    Update artifact
 * @access  Private (Admin)
 */
router.put('/:id', authenticate, isAdmin, validations.objectId, validate, asyncHandler(async (req, res) => {
	const artifact = await Artifact.findById(req.params.id);

	if (!artifact) {
		throw new AppError('Artifact not found', 404);
	}

	// Update fields
	const allowedUpdates = [
		'title', 'description', 'originCountry', 'era', 'yearCreated',
		'artist', 'medium', 'dimensions', 'sourceUrl', 'externalIds',
		'tags', 'category', 'place', 'ticketing', 'visiting', 'status',
		'relatedArtifacts',
	];

	allowedUpdates.forEach(field => {
		if (req.body[field] !== undefined) {
			artifact[field] = req.body[field];
		}
	});

	await artifact.save();

	res.json({
		success: true,
		data: artifact,
	});
}));

/**
 * @route   DELETE /api/v1/artifacts/:id
 * @desc    Delete artifact
 * @access  Private (Admin)
 */
router.delete('/:id', authenticate, isAdmin, validations.objectId, validate, asyncHandler(async (req, res) => {
	const artifact = await Artifact.findById(req.params.id);

	if (!artifact) {
		throw new AppError('Artifact not found', 404);
	}

	// Soft delete by changing status
	artifact.status = 'archived';
	await artifact.save();

	res.json({
		success: true,
		message: 'Artifact archived successfully',
	});
}));

/**
 * @route   GET /api/v1/artifacts/:id/related
 * @desc    Get related artifacts
 * @access  Public
 */
router.get('/:id/related', validations.objectId, validate, asyncHandler(async (req, res) => {
	const artifact = await Artifact.findById(req.params.id);

	if (!artifact) {
		throw new AppError('Artifact not found', 404);
	}

	// Find similar artifacts based on tags, category, origin
	const related = await Artifact.find({
		_id: { $ne: artifact._id },
		status: 'published',
		$or: [
			{ tags: { $in: artifact.tags } },
			{ category: artifact.category },
			{ originCountry: artifact.originCountry },
		],
	})
		.limit(6)
		.select('title description images averageRating')
		.populate('images', 'url thumbnailUrl')
		.lean();

	res.json({
		success: true,
		data: related,
	});
}));

/**
 * @route   GET /api/v1/artifacts/:id/images
 * @desc    Get artifact images
 * @access  Public
 */
router.get('/:id/images', validations.objectId, validate, asyncHandler(async (req, res) => {
	const images = await ArtifactImage.find({
		artifact: req.params.id,
		status: 'processed',
	})
		.populate('uploadedBy', 'name avatar')
		.sort({ isPrimary: -1, createdAt: -1 })
		.lean();

	res.json({
		success: true,
		data: images,
	});
}));

module.exports = router;
