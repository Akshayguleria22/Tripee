const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');

const configurePassport = () => {
	// Google OAuth Strategy
	if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
		passport.use(
			new GoogleStrategy(
				{
					clientID: process.env.GOOGLE_CLIENT_ID,
					clientSecret: process.env.GOOGLE_CLIENT_SECRET,
					callbackURL: process.env.GOOGLE_CALLBACK_URL || '/api/v1/auth/google/callback',
				},
				async (accessToken, refreshToken, profile, done) => {
					try {
						// Check if user exists
						let user = await User.findOne({ 
							$or: [
								{ googleId: profile.id },
								{ email: profile.emails[0].value }
							]
						});

						if (user) {
							// Update Google ID if not set
							if (!user.googleId) {
								user.googleId = profile.id;
								user.provider = 'google';
								await user.save();
							}
							return done(null, user);
						}

						// Create new user
						user = await User.create({
							email: profile.emails[0].value,
							name: profile.displayName,
							googleId: profile.id,
							provider: 'google',
							avatar: profile.photos[0]?.value,
							emailVerified: true, // Google emails are verified
						});

						done(null, user);
					} catch (error) {
						done(error, null);
					}
				}
			)
		);
	}

	// GitHub OAuth Strategy
	if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
		passport.use(
			new GitHubStrategy(
				{
					clientID: process.env.GITHUB_CLIENT_ID,
					clientSecret: process.env.GITHUB_CLIENT_SECRET,
					callbackURL: process.env.GITHUB_CALLBACK_URL || '/api/v1/auth/github/callback',
					scope: ['user:email'],
				},
				async (accessToken, refreshToken, profile, done) => {
					try {
						const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;

						let user = await User.findOne({
							$or: [
								{ githubId: profile.id },
								...(email ? [{ email }] : []),
							],
						});

						if (user) {
							if (!user.githubId) {
								user.githubId = profile.id;
								user.provider = 'github';
								await user.save();
							}
							return done(null, user);
						}

						if (!email) {
							return done(new Error('No public email found on GitHub account'), null);
						}

						user = await User.create({
							email,
							name: profile.displayName || profile.username,
							githubId: profile.id,
							provider: 'github',
							avatar: profile.photos[0]?.value,
							emailVerified: true,
						});

						done(null, user);
					} catch (error) {
						done(error, null);
					}
				}
			)
		);
	}

	passport.serializeUser((user, done) => {
		done(null, user.id);
	});

	passport.deserializeUser(async (id, done) => {
		try {
			const user = await User.findById(id);
			done(null, user);
		} catch (error) {
			done(error, null);
		}
	});
};

module.exports = configurePassport;
