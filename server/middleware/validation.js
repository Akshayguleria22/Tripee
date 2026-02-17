/**
 * Validation middleware
 */

const { body, param, query, validationResult } = require('express-validator');

/**
 * Validate request and return errors
 */
const validate = (req, res, next) => {
	const errors = validationResult(req);
	
	if (!errors.isEmpty()) {
		return res.status(400).json({
			success: false,
			errors: errors.array().map(err => ({
				field: err.path,
				message: err.msg,
			})),
		});
	}
	
	next();
};

/**
 * Common validation rules
 */
const validations = {
	// Auth validations
	register: [
		body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
		body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
		body('name').optional().trim().isLength({ max: 100 }),
	],
	
	login: [
		body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
		body('password').notEmpty().withMessage('Password is required'),
	],

	// Artifact validations
	createArtifact: [
		body('title').trim().notEmpty().withMessage('Title is required')
			.isLength({ max: 200 }).withMessage('Title too long'),
		body('description').optional().isLength({ max: 5000 }),
		body('originCountry').optional().trim(),
		body('era').optional().trim(),
		body('tags').optional().isArray(),
		body('category').optional().isIn(['sculpture', 'painting', 'artifact', 'architecture', 'manuscript', 'textile', 'ceramic', 'jewelry', 'weapon', 'tool', 'other']),
	],

	// Trip validations
	createTrip: [
		body('title').trim().notEmpty().withMessage('Title is required'),
		body('startDate').isISO8601().toDate().withMessage('Valid start date required'),
		body('endDate').isISO8601().toDate().withMessage('Valid end date required')
			.custom((endDate, { req }) => {
				if (new Date(endDate) < new Date(req.body.startDate)) {
					throw new Error('End date must be after start date');
				}
				return true;
			}),
		body('budget.total.amount').optional().isFloat({ min: 0 }),
	],

	addTripItem: [
		body('type').isIn(['artifact', 'place', 'accommodation', 'transportation', 'activity', 'meal', 'other'])
			.withMessage('Invalid item type'),
		body('title').optional().trim(),
		body('cost.amount').optional().isFloat({ min: 0 }),
	],

	// Review validations
	createReview: [
		body('targetType').isIn(['artifact', 'place']).withMessage('Invalid target type'),
		body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
		body('title').optional().trim().isLength({ max: 200 }),
		body('content').trim().notEmpty().withMessage('Review content is required')
			.isLength({ max: 2000 }).withMessage('Review too long'),
	],

	// Place validations
	createPlace: [
		body('name').trim().notEmpty().withMessage('Name is required'),
		body('location.coordinates').isArray({ min: 2, max: 2 }).withMessage('Valid coordinates required'),
		body('location.coordinates[0]').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
		body('location.coordinates[1]').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
	],

	// Query validations
	pagination: [
		query('page').optional().isInt({ min: 1 }).toInt(),
		query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
	],

	objectId: [
		param('id').isMongoId().withMessage('Invalid ID format'),
	],
};

module.exports = {
	validate,
	validations,
};
