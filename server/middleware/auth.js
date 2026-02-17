const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Authentication middleware - verifies JWT token
 */
const authenticate = async (req, res, next) => {
	try {
		// Get token from header
		const authHeader = req.headers.authorization;
		
		if (!authHeader || !authHeader.startsWith('Bearer ')) {
			return res.status(401).json({ 
				success: false,
				error: 'No token provided' 
			});
		}

		const token = authHeader.substring(7); // Remove 'Bearer ' prefix

		// Verify token
		const decoded = jwt.verify(token, process.env.JWT_SECRET);
		
		// Get user from token
		const user = await User.findById(decoded.sub).select('-password -refreshTokens');
		
		if (!user) {
			return res.status(401).json({ 
				success: false,
				error: 'User not found' 
			});
		}

		if (!user.isActive) {
			return res.status(401).json({ 
				success: false,
				error: 'Account is deactivated' 
			});
		}

		// Attach user to request
		req.user = user;
		next();
	} catch (error) {
		if (error.name === 'JsonWebTokenError') {
			return res.status(401).json({ 
				success: false,
				error: 'Invalid token' 
			});
		}
		if (error.name === 'TokenExpiredError') {
			return res.status(401).json({ 
				success: false,
				error: 'Token expired' 
			});
		}
		
		return res.status(500).json({ 
			success: false,
			error: 'Authentication failed' 
		});
	}
};

/**
 * Optional authentication - attaches user if token is valid but doesn't fail if missing
 */
const optionalAuth = async (req, res, next) => {
	try {
		const authHeader = req.headers.authorization;
		
		if (authHeader && authHeader.startsWith('Bearer ')) {
			const token = authHeader.substring(7);
			const decoded = jwt.verify(token, process.env.JWT_SECRET);
			const user = await User.findById(decoded.sub).select('-password -refreshTokens');
			
			if (user && user.isActive) {
				req.user = user;
			}
		}
		next();
	} catch (error) {
		// Silently fail and continue without user
		next();
	}
};

/**
 * Role-based authorization middleware
 */
const authorize = (...roles) => {
	return (req, res, next) => {
		if (!req.user) {
			return res.status(401).json({ 
				success: false,
				error: 'Authentication required' 
			});
		}

		if (!roles.includes(req.user.role)) {
			return res.status(403).json({ 
				success: false,
				error: 'Insufficient permissions' 
			});
		}

		next();
	};
};

/**
 * Check if user is admin
 */
const isAdmin = (req, res, next) => {
	if (!req.user || req.user.role !== 'admin') {
		return res.status(403).json({ 
			success: false,
			error: 'Admin access required' 
		});
	}
	next();
};

module.exports = {
	authenticate,
	optionalAuth,
	authorize,
	isAdmin,
};
