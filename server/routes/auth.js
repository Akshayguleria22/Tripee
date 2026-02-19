const express = require('express');
const User = require('../models/User');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { validations, validate } = require('../middleware/validation');
const { generateTokenPair, verifyToken } = require('../utils/jwt');
const { authenticate } = require('../middleware/auth');
const passport = require('passport');
const crypto = require('crypto');

const router = express.Router();

const getDefaultNameFromEmail = (email) => {
	if (!email || typeof email !== 'string') return 'User';
	const localPart = email.split('@')[0] || '';
	const cleaned = localPart.replace(/[._-]+/g, ' ').trim();
	if (!cleaned) return 'User';
	return cleaned
		.split(' ')
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
};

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
		name: (typeof name === 'string' && name.trim()) ? name.trim() : getDefaultNameFromEmail(email),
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
 * @route   GET /api/v1/auth/me
 * @desc    Get current authenticated user
 * @access  Private
 */
router.get('/me', authenticate, asyncHandler(async (req, res) => {
	const user = await User.findById(req.user._id).select('-password -refreshTokens');

	if (!user) {
		throw new AppError('User not found', 404);
	}

	res.json({
		success: true,
		data: { user },
	});
}));

/**
 * @route   PUT /api/v1/auth/me
 * @desc    Update current user profile
 * @access  Private
 */
router.put('/me',
	authenticate,
	asyncHandler(async (req, res) => {
		const updates = {};

		if (typeof req.body.name === 'string') {
			const trimmedName = req.body.name.trim();
			updates.name = trimmedName || getDefaultNameFromEmail(req.user.email);
		}

		if (typeof req.body.email === 'string') {
			const nextEmail = req.body.email.trim().toLowerCase();
			const emailRegex = /^\S+@\S+\.\S+$/;
			if (!emailRegex.test(nextEmail)) {
				throw new AppError('Valid email is required', 400);
			}
			if (nextEmail !== req.user.email) {
				const existingUser = await User.findOne({ email: nextEmail, _id: { $ne: req.user._id } });
				if (existingUser) {
					throw new AppError('Email already registered', 409);
				}
			}
			updates.email = nextEmail;
		}

		const user = await User.findByIdAndUpdate(
			req.user._id,
			{ $set: updates },
			{ new: true, runValidators: true }
		).select('-password -refreshTokens');

		res.json({
			success: true,
			data: { user },
		});
	})
);

/**
 * @route   PUT /api/v1/auth/preferences
 * @desc    Update current user preferences
 * @access  Private
 */
router.put('/preferences', authenticate, asyncHandler(async (req, res) => {
	const { language, currency, notifications } = req.body || {};
	const setUpdates = {};

	if (typeof language === 'string' && language.trim()) {
		setUpdates['preferences.language'] = language.trim();
	}

	if (typeof currency === 'string' && currency.trim()) {
		setUpdates['preferences.currency'] = currency.trim().toUpperCase();
	}

	if (notifications && typeof notifications === 'object') {
		if (typeof notifications.email === 'boolean') {
			setUpdates['preferences.notifications.email'] = notifications.email;
		}
		if (typeof notifications.push === 'boolean') {
			setUpdates['preferences.notifications.push'] = notifications.push;
		}
	}

	const user = await User.findByIdAndUpdate(
		req.user._id,
		{ $set: setUpdates },
		{ new: true, runValidators: true }
	).select('-password -refreshTokens');

	res.json({
		success: true,
		data: { user },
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
 * @route   GET /api/v1/auth/github
 * @desc    GitHub OAuth login
 * @access  Public
 */
router.get('/github',
	passport.authenticate('github', {
		scope: ['user:email'],
		session: false,
	})
);

/**
 * @route   GET /api/v1/auth/github/callback
 * @desc    GitHub OAuth callback
 * @access  Public
 */
router.get('/github/callback',
	passport.authenticate('github', {
		failureRedirect: `${process.env.FRONTEND_URL}/login?error=oauth_failed`,
		session: false,
	}),
	asyncHandler(async (req, res) => {
		const tokens = generateTokenPair(req.user._id, req.user.email);
		req.user.refreshTokens.push({ token: tokens.refreshToken });
		req.user.lastLoginAt = new Date();
		await req.user.save();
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
	
	// Send password reset email via Mailtrap
	try {
		const response = await fetch('https://send.api.mailtrap.io/api/send', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'Authorization': `Bearer ${process.env.MAILTRAP_TOKEN}`,
			},
			body: JSON.stringify({
				from: { email: 'noreply@tripee.app', name: 'Tripee' },
				to: [{ email: user.email }],
				subject: 'Password Reset Request',
				html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;">
					<h2 style="color:#6366f1;">Tripee — Password Reset</h2>
					<p>Hi ${user.name || 'there'},</p>
					<p>You requested a password reset. Click below to reset your password:</p>
					<p><a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px;">Reset Password</a></p>
					<p style="color:#888;font-size:12px;">This link expires in 10 minutes. If you didn't request this, ignore this email.</p>
				</div>`,
			}),
		});
		if (!response.ok) {
			console.error('Mailtrap email failed:', await response.text());
		}
	} catch (emailErr) {
		console.error('Failed to send reset email:', emailErr.message);
	}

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
