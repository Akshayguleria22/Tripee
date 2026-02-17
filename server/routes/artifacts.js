const express = require('express');
const Artifact = require('../models/Artifact');
const ArtifactImage = require('../models/ArtifactImage');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, optionalAuth, isAdmin } = require('../middleware/auth');
const { validations, validate } = require('../middleware/validation');

const router = express.Router();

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
		country,
		status = 'published',
		sortBy = 'createdAt',
		order = 'desc',
	} = req.query;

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
		query.$text = { $search: search };
	}

	// Filters
	if (category) query.category = category;
	if (tags) {
		const tagArray = tags.split(',').map(t => t.trim().toLowerCase());
		query.tags = { $in: tagArray };
	}
	if (country) query.originCountry = country;

	// Pagination
	const skip = (parseInt(page) - 1) * parseInt(limit);
	
	// Sort
	const sortOrder = order === 'asc' ? 1 : -1;
	const sortOptions = { [sortBy]: sortOrder };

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

	// Increment view count
	await Artifact.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } });

	res.json({
		success: true,
		data: artifact,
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
