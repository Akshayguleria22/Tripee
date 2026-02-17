/**
 * Error handling middleware
 */

class AppError extends Error {
	constructor(message, statusCode) {
		super(message);
		this.statusCode = statusCode;
		this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
		this.isOperational = true;

		Error.captureStackTrace(this, this.constructor);
	}
}

const errorHandler = (err, req, res, next) => {
	let error = { ...err };
	error.message = err.message;

	// Log error for debugging
	if (process.env.NODE_ENV === 'development') {
		console.error('Error:', err);
	}

	// Mongoose bad ObjectId
	if (err.name === 'CastError') {
		const message = 'Resource not found';
		error = new AppError(message, 404);
	}

	// Mongoose duplicate key
	if (err.code === 11000) {
		const field = Object.keys(err.keyPattern)[0];
		const message = `${field} already exists`;
		error = new AppError(message, 400);
	}

	// Mongoose validation error
	if (err.name === 'ValidationError') {
		const messages = Object.values(err.errors).map(val => val.message);
		const message = messages.join(', ');
		error = new AppError(message, 400);
	}

	// JWT errors
	if (err.name === 'JsonWebTokenError') {
		error = new AppError('Invalid token', 401);
	}

	if (err.name === 'TokenExpiredError') {
		error = new AppError('Token expired', 401);
	}

	// Multer errors
	if (err.name === 'MulterError') {
		if (err.code === 'LIMIT_FILE_SIZE') {
			error = new AppError('File size too large', 400);
		} else if (err.code === 'LIMIT_FILE_COUNT') {
			error = new AppError('Too many files', 400);
		} else {
			error = new AppError(err.message, 400);
		}
	}

	res.status(error.statusCode || 500).json({
		success: false,
		error: error.message || 'Server Error',
		...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
	});
};

// 404 handler
const notFound = (req, res, next) => {
	const error = new AppError(`Route not found - ${req.originalUrl}`, 404);
	next(error);
};

// Async handler wrapper to catch errors in async route handlers
const asyncHandler = (fn) => (req, res, next) => {
	Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
	AppError,
	errorHandler,
	notFound,
	asyncHandler,
};
