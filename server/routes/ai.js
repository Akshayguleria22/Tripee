const express = require('express');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, optionalAuth } = require('../middleware/auth');
const {
	generateTripItinerary,
	getCulturalContext,
	getTripSuggestions,
} = require('../services/groqService');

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

module.exports = router;
