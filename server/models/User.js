const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
	{
		email: {
			type: String,
			required: [true, 'Email is required'],
			unique: true,
			lowercase: true,
			trim: true,
			match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
		},
		name: {
			type: String,
			trim: true,
			default: '',
		},
		password: {
			type: String,
			minlength: [6, 'Password must be at least 6 characters'],
			select: false, // Don't return password by default
		},
		provider: {
			type: String,
			enum: ['email', 'google', 'github'],
			default: 'email',
		},
		googleId: {
			type: String,
			sparse: true,
		},
		githubId: {
			type: String,
			sparse: true,
		},
		avatar: {
			type: String,
			default: null,
		},
		emailVerified: {
			type: Boolean,
			default: false,
		},
		role: {
			type: String,
			enum: ['user', 'admin', 'moderator'],
			default: 'user',
		},
		refreshTokens: [{
			token: String,
			createdAt: { type: Date, default: Date.now },
		}],
		resetPasswordToken: String,
		resetPasswordExpires: Date,
		preferences: {
			language: { type: String, default: 'en' },
			currency: { type: String, default: 'USD' },
			notifications: {
				email: { type: Boolean, default: true },
				push: { type: Boolean, default: true },
			},
		},
		isActive: {
			type: Boolean,
			default: true,
		},
		lastLoginAt: Date,
	},
	{
		timestamps: true,
		toJSON: {
			virtuals: true,
			transform: function (doc, ret) {
				delete ret.password;
				delete ret.refreshTokens;
				delete ret.resetPasswordToken;
				delete ret.resetPasswordExpires;
				return ret;
			},
		},
	}
);

// Indexes
userSchema.index({ createdAt: -1 });

// Hash password before saving
userSchema.pre('save', async function (next) {
	if (!this.isModified('password')) return next();
	
	if (this.password) {
		this.password = await bcrypt.hash(this.password, 10);
	}
	next();
});

// Method to compare password
userSchema.methods.comparePassword = async function (candidatePassword) {
	if (!this.password) return false;
	return await bcrypt.compare(candidatePassword, this.password);
};

// Method to generate reset token
userSchema.methods.createPasswordResetToken = function () {
	const crypto = require('crypto');
	const resetToken = crypto.randomBytes(32).toString('hex');
	
	this.resetPasswordToken = crypto
		.createHash('sha256')
		.update(resetToken)
		.digest('hex');
	
	this.resetPasswordExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
	
	return resetToken;
};

module.exports = mongoose.model('User', userSchema);
