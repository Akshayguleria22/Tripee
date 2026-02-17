const jwt = require('jsonwebtoken');

/**
 * Generate JWT access token
 */
const generateAccessToken = (userId, email) => {
	return jwt.sign(
		{ sub: userId, email },
		process.env.JWT_SECRET,
		{ expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
	);
};

/**
 * Generate JWT refresh token
 */
const generateRefreshToken = (userId) => {
	return jwt.sign(
		{ sub: userId, type: 'refresh' },
		process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
		{ expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }
	);
};

/**
 * Verify JWT token
 */
const verifyToken = (token, secret = process.env.JWT_SECRET) => {
	try {
		return jwt.verify(token, secret);
	} catch (error) {
		throw error;
	}
};

/**
 * Generate token pair (access + refresh)
 */
const generateTokenPair = (userId, email) => {
	const accessToken = generateAccessToken(userId, email);
	const refreshToken = generateRefreshToken(userId);
	
	return {
		accessToken,
		refreshToken,
		tokenType: 'Bearer',
		expiresIn: process.env.JWT_EXPIRES_IN || '7d',
	};
};

module.exports = {
	generateAccessToken,
	generateRefreshToken,
	verifyToken,
	generateTokenPair,
};
