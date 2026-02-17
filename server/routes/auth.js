const express = require('express');
const User = require('../models/User');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { validations, validate } = require('../middleware/validation');
const { generateTokenPair, verifyToken } = require('../utils/jwt');
const passport = require('passport');
const crypto = require('crypto');

const router = express.Router();

/**
 * @route   POST /api/v1/auth/register
 * @desc    Register new user
 * @access  Public
 */
router.post('/register', validations.register, validate, asyncHandler(async (req, res) => {
	const { email, password, name } = req.body;

	// Check if user exists
	const existingUser = await User.findOne({ email });
	if (existingUser) {
		throw new AppError('Email already registered', 409);
	}

	// Create user
	const user = await User.create({
		email,
		password,
		name: name || '',
		provider: 'email',
	});

	// Generate tokens
	const tokens = generateTokenPair(user._id, user.email);

	// Save refresh token to user
	user.refreshTokens.push({ token: tokens.refreshToken });
	await user.save();

	res.status(201).json({
		success: true,
		data: {
			user: {
				id: user._id,
				email: user.email,
				name: user.name,
				role: user.role,
			},
			tokens,
		},
	});
}));

/**
 * @route   POST /api/v1/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', validations.login, validate, asyncHandler(async (req, res) => {
	const { email, password } = req.body;

	// Find user with password field
	const user = await User.findOne({ email }).select('+password');
	if (!user) {
		throw new AppError('Invalid credentials', 401);
	}

	// Check password
	const isMatch = await user.comparePassword(password);
	if (!isMatch) {
		throw new AppError('Invalid credentials', 401);
	}

	if (!user.isActive) {
		throw new AppError('Account is deactivated', 401);
	}

	// Update last login
	user.lastLoginAt = new Date();
	await user.save();

	// Generate tokens
	const tokens = generateTokenPair(user._id, user.email);

	// Save refresh token
	user.refreshTokens.push({ token: tokens.refreshToken });
	await user.save();

	res.json({
		success: true,
		data: {
			user: {
				id: user._id,
				email: user.email,
				name: user.name,
				role: user.role,
				avatar: user.avatar,
			},
			tokens,
		},
	});
}));

/**
 * @route   POST /api/v1/auth/refresh
 * @desc    Refresh access token
 * @access  Public
 */
router.post('/refresh', asyncHandler(async (req, res) => {
	const { refreshToken } = req.body;

	if (!refreshToken) {
		throw new AppError('Refresh token required', 400);
	}

	// Verify refresh token
	const decoded = verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);

	// Find user with this refresh token
	const user = await User.findOne({
		_id: decoded.sub,
		'refreshTokens.token': refreshToken,
	});

	if (!user || !user.isActive) {
		throw new AppError('Invalid refresh token', 401);
	}

	// Generate new token pair
	const tokens = generateTokenPair(user._id, user.email);

	// Replace old refresh token with new one
	user.refreshTokens = user.refreshTokens.filter(rt => rt.token !== refreshToken);
	user.refreshTokens.push({ token: tokens.refreshToken });
	await user.save();

	res.json({
		success: true,
		data: { tokens },
	});
}));

/**
 * @route   POST /api/v1/auth/logout
 * @desc    Logout user (invalidate refresh token)
 * @access  Private
 */
router.post('/logout', asyncHandler(async (req, res) => {
	const { refreshToken } = req.body;

	if (refreshToken) {
		// Remove specific refresh token
		await User.updateOne(
			{ 'refreshTokens.token': refreshToken },
			{ $pull: { refreshTokens: { token: refreshToken } } }
		);
	}

	res.json({
		success: true,
		message: 'Logged out successfully',
	});
}));

/**
 * @route   GET /api/v1/auth/google
 * @desc    Google OAuth login
 * @access  Public
 */
router.get('/google',
	passport.authenticate('google', {
		scope: ['profile', 'email'],
		session: false,
	})
);

/**
 * @route   GET /api/v1/auth/google/callback
 * @desc    Google OAuth callback
 * @access  Public
 */
router.get('/google/callback',
	passport.authenticate('google', { 
		failureRedirect: `${process.env.FRONTEND_URL}/login?error=oauth_failed`,
		session: false,
	}),
	asyncHandler(async (req, res) => {
		// Generate tokens
		const tokens = generateTokenPair(req.user._id, req.user.email);

		// Save refresh token
		req.user.refreshTokens.push({ token: tokens.refreshToken });
		req.user.lastLoginAt = new Date();
		await req.user.save();

		// Redirect to frontend with tokens
		const redirectUrl = `${process.env.FRONTEND_URL}/auth/callback?token=${tokens.accessToken}&refresh=${tokens.refreshToken}`;
		res.redirect(redirectUrl);
	})
);

/**
 * @route   POST /api/v1/auth/forgot-password
 * @desc    Request password reset
 * @access  Public
 */
router.post('/forgot-password', asyncHandler(async (req, res) => {
	const { email } = req.body;

	if (!email) {
		throw new AppError('Email is required', 400);
	}

	const user = await User.findOne({ email });
	if (!user) {
		// Don't reveal if email exists
		return res.json({
			success: true,
			message: 'If email exists, password reset link has been sent',
		});
	}

	// Generate reset token
	const resetToken = user.createPasswordResetToken();
	await user.save({ validateBeforeSave: false });

	// Send email (implement email service)
	// For MVP, just return the token (in production, send via email)
	const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
	
	console.log('Password reset URL:', resetUrl);

	res.json({
		success: true,
		message: 'Password reset link has been sent',
		...(process.env.NODE_ENV === 'development' && { resetUrl }), // Only in dev
	});
}));

/**
 * @route   POST /api/v1/auth/reset-password
 * @desc    Reset password with token
 * @access  Public
 */
router.post('/reset-password', asyncHandler(async (req, res) => {
	const { token, password } = req.body;

	if (!token || !password) {
		throw new AppError('Token and password are required', 400);
	}

	if (password.length < 6) {
		throw new AppError('Password must be at least 6 characters', 400);
	}

	// Hash token
	const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

	// Find user with valid token
	const user = await User.findOne({
		resetPasswordToken: hashedToken,
		resetPasswordExpires: { $gt: Date.now() },
	});

	if (!user) {
		throw new AppError('Invalid or expired reset token', 400);
	}

	// Update password
	user.password = password;
	user.resetPasswordToken = undefined;
	user.resetPasswordExpires = undefined;
	user.refreshTokens = []; // Invalidate all sessions
	await user.save();

	res.json({
		success: true,
		message: 'Password has been reset successfully',
	});
}));

module.exports = router;
