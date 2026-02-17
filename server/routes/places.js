const express = require('express');
const Place = require('../models/Place');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, optionalAuth, isAdmin } = require('../middleware/auth');
const { validations, validate } = require('../middleware/validation');

const router = express.Router();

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
		status = 'active',
	} = req.query;

	const query = {};

	// Status filter
	if (req.user && req.user.role === 'admin') {
		if (status) query.status = status;
	} else {
		query.status = 'active';
	}

	if (search) {
		query.$text = { $search: search };
	}
	if (type) query.type = type;
	if (country) query.country = country;
	if (city) query.city = city;

	const skip = (parseInt(page) - 1) * parseInt(limit);

	const [places, total] = await Promise.all([
		Place.find(query)
			.sort({ 'rating.average': -1 })
			.skip(skip)
			.limit(parseInt(limit))
			.lean(),
		Place.countDocuments(query),
	]);

	res.json({
		success: true,
		data: {
			places,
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
 * @route   GET /api/v1/places/nearby
 * @desc    Get places near coordinates
 * @access  Public
 */
router.get('/nearby', asyncHandler(async (req, res) => {
	const { lat, lon, radius = 5000, limit = 20 } = req.query;

	if (!lat || !lon) {
		throw new AppError('Latitude and longitude are required', 400);
	}

	const places = await Place.find({
		location: {
			$near: {
				$geometry: {
					type: 'Point',
					coordinates: [parseFloat(lon), parseFloat(lat)],
				},
				$maxDistance: parseInt(radius), // meters
			},
		},
		status: 'active',
	})
		.limit(parseInt(limit))
		.lean();

	res.json({
		success: true,
		data: places,
	});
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

	res.json({
		success: true,
		data: place,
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
