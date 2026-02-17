const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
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
