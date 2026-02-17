const express = require('express');
const User = require('../models/User');
const Artifact = require('../models/Artifact');
const ArtifactImage = require('../models/ArtifactImage');
const Review = require('../models/Review');
const Trip = require('../models/Trip');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, isAdmin } = require('../middleware/auth');

const router = express.Router();

// All routes require admin authentication
router.use(authenticate, isAdmin);

/**
 * @route   GET /api/v1/admin/stats
 * @desc    Get dashboard statistics
 * @access  Private (Admin)
 */
router.get('/stats', asyncHandler(async (req, res) => {
	const [
		totalUsers,
		totalArtifacts,
		totalReviews,
		totalTrips,
		pendingReviews,
		pendingImages,
	] = await Promise.all([
		User.countDocuments(),
		Artifact.countDocuments({ status: 'published' }),
		Review.countDocuments({ status: 'approved' }),
		Trip.countDocuments(),
		Review.countDocuments({ status: 'pending' }),
		ArtifactImage.countDocuments({ status: 'pending' }),
	]);

	// Recent activity
	const recentUsers = await User.find()
		.sort({ createdAt: -1 })
		.limit(5)
		.select('name email createdAt')
		.lean();

	const recentArtifacts = await Artifact.find({ status: 'published' })
		.sort({ createdAt: -1 })
		.limit(5)
		.select('title createdAt viewCount')
		.lean();

	res.json({
		success: true,
		data: {
			stats: {
				totalUsers,
				totalArtifacts,
				totalReviews,
				totalTrips,
				pendingReviews,
				pendingImages,
			},
			recentUsers,
			recentArtifacts,
		},
	});
}));

/**
 * @route   GET /api/v1/admin/users
 * @desc    Get all users
 * @access  Private (Admin)
 */
router.get('/users', asyncHandler(async (req, res) => {
	const { page = 1, limit = 20, search, role, status } = req.query;

	const query = {};
	if (search) {
		query.$or = [
			{ email: { $regex: search, $options: 'i' } },
			{ name: { $regex: search, $options: 'i' } },
		];
	}
	if (role) query.role = role;
	if (status === 'active') query.isActive = true;
	if (status === 'inactive') query.isActive = false;

	const skip = (parseInt(page) - 1) * parseInt(limit);

	const [users, total] = await Promise.all([
		User.find(query)
			.sort({ createdAt: -1 })
			.skip(skip)
			.limit(parseInt(limit))
			.select('-password -refreshTokens')
			.lean(),
		User.countDocuments(query),
	]);

	res.json({
		success: true,
		data: {
			users,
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
 * @route   PUT /api/v1/admin/users/:id/role
 * @desc    Update user role
 * @access  Private (Admin)
 */
router.put('/users/:id/role', asyncHandler(async (req, res) => {
	const { role } = req.body;

	if (!['user', 'admin', 'moderator'].includes(role)) {
		throw new AppError('Invalid role', 400);
	}

	const user = await User.findByIdAndUpdate(
		req.params.id,
		{ role },
		{ new: true }
	).select('-password -refreshTokens');

	if (!user) {
		throw new AppError('User not found', 404);
	}

	res.json({
		success: true,
		data: user,
	});
}));

/**
 * @route   PUT /api/v1/admin/users/:id/status
 * @desc    Activate/deactivate user
 * @access  Private (Admin)
 */
router.put('/users/:id/status', asyncHandler(async (req, res) => {
	const { isActive } = req.body;

	const user = await User.findByIdAndUpdate(
		req.params.id,
		{ isActive: Boolean(isActive) },
		{ new: true }
	).select('-password -refreshTokens');

	if (!user) {
		throw new AppError('User not found', 404);
	}

	res.json({
		success: true,
		data: user,
	});
}));

/**
 * @route   GET /api/v1/admin/pending-reviews
 * @desc    Get pending reviews for moderation
 * @access  Private (Admin/Moderator)
 */
router.get('/pending-reviews', asyncHandler(async (req, res) => {
	const { page = 1, limit = 20 } = req.query;

	const skip = (parseInt(page) - 1) * parseInt(limit);

	const [reviews, total] = await Promise.all([
		Review.find({ status: { $in: ['pending', 'flagged'] } })
			.sort({ createdAt: -1 })
			.skip(skip)
			.limit(parseInt(limit))
			.populate('user', 'name email')
			.populate('artifact', 'title')
			.populate('place', 'name')
			.lean(),
		Review.countDocuments({ status: { $in: ['pending', 'flagged'] } }),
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
 * @route   PUT /api/v1/admin/reviews/:id/moderate
 * @desc    Approve or reject review
 * @access  Private (Admin/Moderator)
 */
router.put('/reviews/:id/moderate', asyncHandler(async (req, res) => {
	const { action, notes } = req.body;

	if (!['approve', 'reject'].includes(action)) {
		throw new AppError('Invalid action', 400);
	}

	const review = await Review.findById(req.params.id);

	if (!review) {
		throw new AppError('Review not found', 404);
	}

	review.status = action === 'approve' ? 'approved' : 'rejected';
	review.moderatedBy = req.user._id;
	review.moderatedAt = new Date();
	if (notes) review.moderationNotes = notes;

	await review.save();

	res.json({
		success: true,
		data: review,
	});
}));

/**
 * @route   GET /api/v1/admin/pending-images
 * @desc    Get pending user-submitted images
 * @access  Private (Admin)
 */
router.get('/pending-images', asyncHandler(async (req, res) => {
	const { page = 1, limit = 20 } = req.query;

	const skip = (parseInt(page) - 1) * parseInt(limit);

	const [images, total] = await Promise.all([
		ArtifactImage.find({ 
			source: 'user_upload',
			artifact: null, // Not linked to artifact yet
		})
			.sort({ createdAt: -1 })
			.skip(skip)
			.limit(parseInt(limit))
			.populate('uploadedBy', 'name email')
			.lean(),
		ArtifactImage.countDocuments({ 
			source: 'user_upload',
			artifact: null,
		}),
	]);

	res.json({
		success: true,
		data: {
			images,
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
 * @route   PUT /api/v1/admin/artifacts/:id/approve
 * @desc    Approve pending artifact
 * @access  Private (Admin)
 */
router.put('/artifacts/:id/approve', asyncHandler(async (req, res) => {
	const artifact = await Artifact.findById(req.params.id);

	if (!artifact) {
		throw new AppError('Artifact not found', 404);
	}

	artifact.status = 'published';
	artifact.approvedBy = req.user._id;
	artifact.approvedAt = new Date();
	await artifact.save();

	res.json({
		success: true,
		data: artifact,
	});
}));

module.exports = router;
