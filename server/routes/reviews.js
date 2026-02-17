const express = require('express');
const Review = require('../models/Review');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const { validations, validate } = require('../middleware/validation');
const { uploadMultiple } = require('../middleware/upload');
const { uploadImage } = require('../utils/s3');

const router = express.Router();

/**
 * @route   GET /api/v1/reviews
 * @desc    Get reviews (with filters)
 * @access  Public
 */
router.get('/', asyncHandler(async (req, res) => {
	const { 
		artifactId, 
		placeId, 
		userId,
		rating,
		page = 1, 
		limit = 20,
		sortBy = 'createdAt',
		order = 'desc',
	} = req.query;

	const query = { status: 'approved' };

	if (artifactId) query.artifact = artifactId;
	if (placeId) query.place = placeId;
	if (userId) query.user = userId;
	if (rating) query.rating = parseInt(rating);

	const skip = (parseInt(page) - 1) * parseInt(limit);
	const sortOrder = order === 'asc' ? 1 : -1;
	const sortOptions = { [sortBy]: sortOrder };

	const [reviews, total] = await Promise.all([
		Review.find(query)
			.sort(sortOptions)
			.skip(skip)
			.limit(parseInt(limit))
			.populate('user', 'name avatar')
			.populate('artifact', 'title images')
			.populate('place', 'name location')
			.lean(),
		Review.countDocuments(query),
	]);

	res.json({
		success: true,
		data: {
			reviews,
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
 * @route   POST /api/v1/reviews
 * @desc    Create a review
 * @access  Private
 */
router.post('/', authenticate, uploadMultiple, validations.createReview, validate, asyncHandler(async (req, res) => {
	const { targetType, artifactId, placeId, rating, title, content, visitDate } = req.body;

	// Check if user already reviewed this
	const existingQuery = {
		user: req.user._id,
		...(targetType === 'artifact' ? { artifact: artifactId } : { place: placeId }),
	};

	const existing = await Review.findOne(existingQuery);
	if (existing) {
		throw new AppError('You have already reviewed this item', 400);
	}

	// Process uploaded images
	let images = [];
	if (req.files && req.files.length > 0) {
		const uploadPromises = req.files.map(file => uploadImage(file));
		const uploadResults = await Promise.all(uploadPromises);
		images = uploadResults.map(result => ({
			url: result.url,
			s3Key: result.key,
		}));
	}

	// Create review
	const review = await Review.create({
		user: req.user._id,
		targetType,
		artifact: targetType === 'artifact' ? artifactId : undefined,
		place: targetType === 'place' ? placeId : undefined,
		rating: parseInt(rating),
		title,
		content,
		images,
		visitDate: visitDate ? new Date(visitDate) : undefined,
	});

	// Populate before sending
	await review.populate('user', 'name avatar');

	res.status(201).json({
		success: true,
		data: review,
	});
}));

/**
 * @route   GET /api/v1/reviews/:id
 * @desc    Get review by ID
 * @access  Public
 */
router.get('/:id', validations.objectId, validate, asyncHandler(async (req, res) => {
	const review = await Review.findById(req.params.id)
		.populate('user', 'name avatar')
		.populate('artifact', 'title images')
		.populate('place', 'name location')
		.lean();

	if (!review) {
		throw new AppError('Review not found', 404);
	}

	res.json({
		success: true,
		data: review,
	});
}));

/**
 * @route   PUT /api/v1/reviews/:id
 * @desc    Update review
 * @access  Private (Owner)
 */
router.put('/:id', authenticate, validations.objectId, validate, asyncHandler(async (req, res) => {
	const review = await Review.findById(req.params.id);

	if (!review) {
		throw new AppError('Review not found', 404);
	}

	if (review.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized to update this review', 403);
	}

	// Update allowed fields
	const allowedUpdates = ['rating', 'title', 'content', 'visitDate'];
	allowedUpdates.forEach(field => {
		if (req.body[field] !== undefined) {
			review[field] = req.body[field];
		}
	});

	review.status = 'pending'; // Re-moderate after edit
	await review.save();

	res.json({
		success: true,
		data: review,
	});
}));

/**
 * @route   DELETE /api/v1/reviews/:id
 * @desc    Delete review
 * @access  Private (Owner or Admin)
 */
router.delete('/:id', authenticate, validations.objectId, validate, asyncHandler(async (req, res) => {
	const review = await Review.findById(req.params.id);

	if (!review) {
		throw new AppError('Review not found', 404);
	}

	const isOwner = review.user.toString() === req.user._id.toString();
	const isAdmin = req.user.role === 'admin';

	if (!isOwner && !isAdmin) {
		throw new AppError('Not authorized to delete this review', 403);
	}

	await Review.findByIdAndDelete(req.params.id);

	res.json({
		success: true,
		message: 'Review deleted successfully',
	});
}));

/**
 * @route   POST /api/v1/reviews/:id/helpful
 * @desc    Mark review as helpful
 * @access  Private
 */
router.post('/:id/helpful', authenticate, validations.objectId, validate, asyncHandler(async (req, res) => {
	const review = await Review.findById(req.params.id);

	if (!review) {
		throw new AppError('Review not found', 404);
	}

	// Check if user already marked as helpful
	const alreadyMarked = review.helpful.users.some(
		userId => userId.toString() === req.user._id.toString()
	);

	if (alreadyMarked) {
		// Remove helpful mark
		review.helpful.users = review.helpful.users.filter(
			userId => userId.toString() !== req.user._id.toString()
		);
		review.helpful.count = Math.max(0, review.helpful.count - 1);
	} else {
		// Add helpful mark
		review.helpful.users.push(req.user._id);
		review.helpful.count += 1;
	}

	await review.save();

	res.json({
		success: true,
		data: {
			helpful: review.helpful.count,
			marked: !alreadyMarked,
		},
	});
}));

/**
 * @route   POST /api/v1/reviews/:id/report
 * @desc    Report review
 * @access  Private
 */
router.post('/:id/report', authenticate, validations.objectId, validate, asyncHandler(async (req, res) => {
	const { reason } = req.body;

	if (!reason) {
		throw new AppError('Report reason is required', 400);
	}

	const review = await Review.findById(req.params.id);

	if (!review) {
		throw new AppError('Review not found', 404);
	}

	// Check if user already reported
	const alreadyReported = review.reported.users.some(
		userId => userId.toString() === req.user._id.toString()
	);

	if (alreadyReported) {
		throw new AppError('You have already reported this review', 400);
	}

	review.reported.users.push(req.user._id);
	review.reported.reasons.push(reason);
	review.reported.count += 1;

	// Auto-flag if multiple reports
	if (review.reported.count >= 3) {
		review.status = 'flagged';
	}

	await review.save();

	res.json({
		success: true,
		message: 'Review reported successfully',
	});
}));

module.exports = router;
