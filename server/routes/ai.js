const express = require('express');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, optionalAuth } = require('../middleware/auth');
const {
	generateTripItinerary,
	getCulturalContext,
	getTripSuggestions,
} = require('../services/groqService');
const {
	getRecommendedPlaces,
	getRecommendedArtifacts,
	getSimilarArtifacts,
} = require('../services/recommendationService');

const router = express.Router();

/**
 * @route   POST /api/v1/ai/trip-itinerary
 * @desc    Generate an AI-powered day-by-day itinerary
 * @access  Private
 */
router.post(
	'/trip-itinerary',
	authenticate,
	asyncHandler(async (req, res) => {
		const { destination, days, budget, interests } = req.body;

		if (!destination) {
			throw new AppError('Destination is required', 400);
		}

		const itinerary = await generateTripItinerary({
			destination: destination.trim(),
			days: Math.min(Math.max(parseInt(days) || 3, 1), 30),
			budget: Math.max(parseInt(budget) || 500, 0),
			interests: Array.isArray(interests) ? interests : [],
		});

		res.json({ success: true, data: itinerary });
	}),
);

/**
 * @route   POST /api/v1/ai/cultural-context
 * @desc    Get cultural context / fun facts about a place or artifact
 * @access  Public (optionalAuth for analytics)
 */
router.post(
	'/cultural-context',
	optionalAuth,
	asyncHandler(async (req, res) => {
		const { name, type, description } = req.body;

		if (!name) {
			throw new AppError('Name is required', 400);
		}

		const context = await getCulturalContext({
			name: name.trim(),
			type: type || 'artifact',
			description: description?.trim(),
		});

		res.json({ success: true, data: context });
	}),
);

/**
 * @route   POST /api/v1/ai/trip-suggestions
 * @desc    Get AI-powered suggestions for trip activities
 * @access  Private
 */
router.post(
	'/trip-suggestions',
	authenticate,
	asyncHandler(async (req, res) => {
		const { destination, existingItems, interests } = req.body;

		if (!destination) {
			throw new AppError('Destination is required', 400);
		}

		const suggestions = await getTripSuggestions({
			destination: destination.trim(),
			existingItems: Array.isArray(existingItems) ? existingItems : [],
			interests: Array.isArray(interests) ? interests : [],
		});

		res.json({ success: true, data: suggestions });
	}),
);

/**
 * @route   GET /api/v1/ai/status
 * @desc    Check AI service availability
 * @access  Public
 */
router.get(
	'/status',
	asyncHandler(async (_req, res) => {
		const hasKey = !!process.env.GROQ_API_KEY;
		res.json({
			success: true,
			data: {
				available: hasKey,
				model: hasKey ? 'llama-3.3-70b-versatile' : null,
				provider: 'groq',
			},
		});
	}),
);

/**
 * @route   POST /api/v1/ai/recommendations/places
 * @desc    Get interest-based place recommendations for a destination
 * @access  Public
 */
router.post(
	'/recommendations/places',
	optionalAuth,
	asyncHandler(async (req, res) => {
		const { interests, city, country, lat, lon, limit } = req.body;

		if (!interests || !Array.isArray(interests) || interests.length === 0) {
			throw new AppError('interests[] is required', 400);
		}

		const places = await getRecommendedPlaces({
			interests,
			city: city?.trim(),
			country: country?.trim(),
			lat: lat ? parseFloat(lat) : undefined,
			lon: lon ? parseFloat(lon) : undefined,
			limit: Math.min(parseInt(limit) || 20, 50),
		});

		res.json({ success: true, data: { places, count: places.length } });
	}),
);

/**
 * @route   POST /api/v1/ai/recommendations/artifacts
 * @desc    Get interest-based artifact recommendations
 * @access  Public
 */
router.post(
	'/recommendations/artifacts',
	optionalAuth,
	asyncHandler(async (req, res) => {
		const { interests, limit } = req.body;

		if (!interests || !Array.isArray(interests) || interests.length === 0) {
			throw new AppError('interests[] is required', 400);
		}

		const artifacts = await getRecommendedArtifacts({
			interests,
			limit: Math.min(parseInt(limit) || 20, 50),
		});

		res.json({ success: true, data: { artifacts, count: artifacts.length } });
	}),
);

/**
 * @route   GET /api/v1/ai/recommendations/similar/:artifactId
 * @desc    Get similar artifacts (same category/culture/tags)
 * @access  Public
 */
router.get(
	'/recommendations/similar/:artifactId',
	asyncHandler(async (req, res) => {
		const { artifactId } = req.params;
		const { limit } = req.query;

		if (!artifactId || artifactId.length !== 24) {
			throw new AppError('Valid artifact ID is required', 400);
		}

		const artifacts = await getSimilarArtifacts(
			artifactId,
			Math.min(parseInt(limit) || 8, 20),
		);

		res.json({ success: true, data: { artifacts, count: artifacts.length } });
	}),
);

module.exports = router;
