const express = require('express');
const Trip = require('../models/Trip');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const { validations, validate } = require('../middleware/validation');
const { preloadTripDestination } = require('../services/tripPreloadService');

const router = express.Router();

/**
 * @route   GET /api/v1/trips/context
 * @desc    Get active/upcoming trip context for the current user
 * @access  Private
 */
router.get('/context', authenticate, asyncHandler(async (req, res) => {
	const now = new Date();

	// 1. Find ongoing trip first
	let trip = await Trip.findOne({
		user: req.user._id,
		status: 'ongoing',
	}).lean();

	// 2. If none ongoing, find the nearest upcoming trip
	if (!trip) {
		trip = await Trip.findOne({
			user: req.user._id,
			status: { $in: ['upcoming', 'planning'] },
			startDate: { $gte: now },
		})
			.sort({ startDate: 1 })
			.lean();
	}

	if (!trip) {
		return res.json({ success: true, data: null });
	}

	if (trip.destination?.city || trip.destination?.country || trip.destination?.coordinates?.coordinates?.length === 2) {
		preloadTripDestination(trip.destination).catch((error) => {
			console.warn('[Trips/context] preload failed:', error.message);
		});
	}

	res.json({
		success: true,
		data: {
			tripId: trip._id,
			title: trip.title,
			destination: trip.destination,
			startDate: trip.startDate,
			endDate: trip.endDate,
			status: trip.status,
		},
	});
}));

/**
 * @route   GET /api/v1/trips
 * @desc    Get user's trips
 * @access  Private
 */
router.get('/', authenticate, asyncHandler(async (req, res) => {
	const { status, page = 1, limit = 20 } = req.query;

	const query = { user: req.user._id };
	if (status) query.status = status;

	const skip = (parseInt(page) - 1) * parseInt(limit);

	const [trips, total] = await Promise.all([
		Trip.find(query)
			.sort({ startDate: -1 })
			.skip(skip)
			.limit(parseInt(limit))
			.lean(),
		Trip.countDocuments(query),
	]);

	res.json({
		success: true,
		data: {
			trips,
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
 * @route   POST /api/v1/trips
 * @desc    Create new trip
 * @access  Private
 */
router.post('/', authenticate, validations.createTrip, validate, asyncHandler(async (req, res) => {
	const tripData = {
		...req.body,
		user: req.user._id,
	};

	const trip = await Trip.create(tripData);

	if (trip.destination?.city || trip.destination?.country || trip.destination?.coordinates?.coordinates?.length === 2) {
		preloadTripDestination(trip.destination).catch((error) => {
			console.warn('[Trips/create] preload failed:', error.message);
		});
	}

	res.status(201).json({
		success: true,
		data: trip,
	});
}));

/**
 * @route   GET /api/v1/trips/:id
 * @desc    Get trip by ID
 * @access  Private (Owner or Shared)
 */
router.get('/:id', authenticate, validations.objectId, validate, asyncHandler(async (req, res) => {
	const trip = await Trip.findById(req.params.id)
		.populate('items.reference.id')
		.populate('sharedWith', 'name email avatar')
		.lean();

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	// Check access
	const hasAccess = 
		trip.user.toString() === req.user._id.toString() ||
		trip.sharedWith.some(u => u._id.toString() === req.user._id.toString()) ||
		trip.privacy === 'public';

	if (!hasAccess) {
		throw new AppError('Not authorized to view this trip', 403);
	}

	res.json({
		success: true,
		data: trip,
	});
}));

/**
 * @route   PUT /api/v1/trips/:id
 * @desc    Update trip
 * @access  Private (Owner)
 */
router.put('/:id', authenticate, validations.objectId, validate, asyncHandler(async (req, res) => {
	const trip = await Trip.findById(req.params.id);

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	// Check ownership
	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized to update this trip', 403);
	}

	// Update fields
	const allowedUpdates = [
		'title', 'description', 'destination', 'startDate', 'endDate',
		'budget', 'travelers', 'tags', 'status', 'privacy', 'notes', 'coverImage',
	];

	allowedUpdates.forEach(field => {
		if (req.body[field] !== undefined) {
			trip[field] = req.body[field];
		}
	});

	await trip.save();

	if (trip.destination?.city || trip.destination?.country || trip.destination?.coordinates?.coordinates?.length === 2) {
		preloadTripDestination(trip.destination).catch((error) => {
			console.warn('[Trips/update] preload failed:', error.message);
		});
	}

	res.json({
		success: true,
		data: trip,
	});
}));

/**
 * @route   DELETE /api/v1/trips/:id
 * @desc    Delete trip
 * @access  Private (Owner)
 */
router.delete('/:id', authenticate, validations.objectId, validate, asyncHandler(async (req, res) => {
	const trip = await Trip.findById(req.params.id);

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized to delete this trip', 403);
	}

	await Trip.findByIdAndDelete(req.params.id);

	res.json({
		success: true,
		message: 'Trip deleted successfully',
	});
}));

/**
 * @route   POST /api/v1/trips/:id/items
 * @desc    Add item to trip
 * @access  Private (Owner)
 */
router.post('/:id/items', authenticate, validations.objectId, validations.addTripItem, validate, asyncHandler(async (req, res) => {
	const trip = await Trip.findById(req.params.id);

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized to modify this trip', 403);
	}

	// Add item
	const item = {
		...req.body,
		order: trip.items.length,
	};

	trip.items.push(item);
	trip.calculateSpent();
	await trip.save();

	res.status(201).json({
		success: true,
		data: trip,
	});
}));

/**
 * @route   PUT /api/v1/trips/:id/items/:itemId
 * @desc    Update trip item
 * @access  Private (Owner)
 */
router.put('/:id/items/:itemId', authenticate, asyncHandler(async (req, res) => {
	const trip = await Trip.findById(req.params.id);

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized to modify this trip', 403);
	}

	const item = trip.items.id(req.params.itemId);
	if (!item) {
		throw new AppError('Item not found', 404);
	}

	// Update item fields
	Object.keys(req.body).forEach(key => {
		item[key] = req.body[key];
	});

	trip.calculateSpent();
	await trip.save();

	res.json({
		success: true,
		data: trip,
	});
}));

/**
 * @route   DELETE /api/v1/trips/:id/items/:itemId
 * @desc    Remove item from trip
 * @access  Private (Owner)
 */
router.delete('/:id/items/:itemId', authenticate, asyncHandler(async (req, res) => {
	const trip = await Trip.findById(req.params.id);

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized to modify this trip', 403);
	}

	trip.items.id(req.params.itemId).deleteOne();
	trip.calculateSpent();
	await trip.save();

	res.json({
		success: true,
		data: trip,
	});
}));

/**
 * @route   PATCH /api/v1/trips/:id/status
 * @desc    Update trip status
 * @access  Private (Owner)
 */
router.patch('/:id/status', authenticate, asyncHandler(async (req, res) => {
	const { status } = req.body;
	const validStatuses = ['planning', 'upcoming', 'ongoing', 'completed', 'cancelled'];

	if (!status || !validStatuses.includes(status)) {
		throw new AppError(`Invalid status. Must be one of: ${validStatuses.join(', ')}`, 400);
	}

	const trip = await Trip.findById(req.params.id);
	if (!trip) throw new AppError('Trip not found', 404);
	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized', 403);
	}

	trip.status = status;
	await trip.save();

	if (trip.destination?.city || trip.destination?.country || trip.destination?.coordinates?.coordinates?.length === 2) {
		preloadTripDestination(trip.destination).catch((error) => {
			console.warn('[Trips/status] preload failed:', error.message);
		});
	}

	res.json({ success: true, data: trip });
}));

/**
 * @route   POST /api/v1/trips/:id/expenses
 * @desc    Add an expense to a trip (creates a trip item of the given category)
 * @access  Private (Owner)
 */
router.post('/:id/expenses', authenticate, asyncHandler(async (req, res) => {
	const { title, amount, category, notes, date } = req.body;

	if (!title || amount == null || amount < 0) {
		throw new AppError('Title and a non-negative amount are required', 400);
	}

	const trip = await Trip.findById(req.params.id);
	if (!trip) throw new AppError('Trip not found', 404);
	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized', 403);
	}

	const typeMap = {
		accommodation: 'accommodation',
		transportation: 'transportation',
		food: 'meal',
		activities: 'activity',
		shopping: 'other',
		other: 'other',
	};

	const item = {
		type: typeMap[category] || 'other',
		title,
		notes,
		date: date || new Date(),
		cost: { amount: Number(amount), currency: 'INR' },
		order: trip.items.length,
		completed: true, // expenses are already spent
	};

	trip.items.push(item);

	// Update category spend
	if (category && trip.budget.categories[category] !== undefined) {
		trip.budget.categories[category] += Number(amount);
	}

	trip.calculateSpent();
	await trip.save();

	res.status(201).json({ success: true, data: trip });
}));

/**
 * @route   POST /api/v1/trips/:id/share
 * @desc    Share trip with users
 * @access  Private (Owner)
 */
router.post('/:id/share', authenticate, asyncHandler(async (req, res) => {
	const { userIds } = req.body;

	if (!Array.isArray(userIds) || userIds.length === 0) {
		throw new AppError('User IDs array is required', 400);
	}

	const trip = await Trip.findById(req.params.id);

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	if (trip.user.toString() !== req.user._id.toString()) {
		throw new AppError('Not authorized to share this trip', 403);
	}

	// Add users to sharedWith
	trip.sharedWith = [...new Set([...trip.sharedWith.map(id => id.toString()), ...userIds])];
	await trip.save();

	res.json({
		success: true,
		data: trip,
	});
}));

/**
 * @route   GET /api/v1/trips/:id/budget
 * @desc    Get trip budget summary
 * @access  Private (Owner or Shared)
 */
router.get('/:id/budget', authenticate, asyncHandler(async (req, res) => {
	const trip = await Trip.findById(req.params.id);

	if (!trip) {
		throw new AppError('Trip not found', 404);
	}

	const hasAccess = 
		trip.user.toString() === req.user._id.toString() ||
		trip.sharedWith.some(u => u.toString() === req.user._id.toString());

	if (!hasAccess) {
		throw new AppError('Not authorized', 403);
	}

	trip.calculateSpent();

	const budget = {
		total: trip.budget.total,
		spent: trip.budget.spent,
		remaining: trip.budgetRemaining,
		categories: trip.budget.categories,
		itemBreakdown: trip.items.map(item => ({
			title: item.title,
			type: item.type,
			cost: item.cost,
			date: item.date,
		})),
	};

	res.json({
		success: true,
		data: budget,
	});
}));

module.exports = router;
