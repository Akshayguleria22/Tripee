const mongoose = require('mongoose');

const connectDB = async () => {
	try {
		const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/tripee';
		
		const options = {
			// useNewUrlParser: true, // deprecated
			// useUnifiedTopology: true, // deprecated
			maxPoolSize: 10,
			serverSelectionTimeoutMS: 5000,
			socketTimeoutMS: 45000,
			family: 4, // Force IPv4 — prevents IPv6/NAT64 timeouts on Atlas
		};

		await mongoose.connect(mongoURI, options);
		
		console.log(`✅ MongoDB connected: ${mongoose.connection.host}`);
		
		// Handle connection events
		mongoose.connection.on('error', (err) => {
			console.error('❌ MongoDB connection error:', err);
		});
		
		mongoose.connection.on('disconnected', () => {
			console.warn('⚠️  MongoDB disconnected');
		});
		
		// Graceful shutdown
		process.on('SIGINT', async () => {
			await mongoose.connection.close();
			console.log('MongoDB connection closed through app termination');
			process.exit(0);
		});
		
	} catch (error) {
		console.error('❌ MongoDB connection failed:', error.message);
		process.exit(1);
	}
};

module.exports = connectDB;
