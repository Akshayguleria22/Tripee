require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const passport = require('passport');
const path = require('path');

// Import configurations
const connectDB = require('./config/database');
const { connectRedis } = require('./config/redis');
const configurePassport = require('./config/passport');

// Import middleware
const { errorHandler, notFound } = require('./middleware/errorHandler');

// Import routes
const authRoutes = require('./routes/auth');
const artifactRoutes = require('./routes/artifacts');
const imageRoutes = require('./routes/images');
const tripRoutes = require('./routes/trips');
const reviewRoutes = require('./routes/reviews');
const placeRoutes = require('./routes/places');
const adminRoutes = require('./routes/admin');
const aiRoutes = require('./routes/ai');
const externalRoutes = require('./routes/external');

// Initialize express
const app = express();
const PORT = process.env.PORT || 4000;
const HOST = '0.0.0.0';
const MAX_PORT_RETRIES = 10;

// Connect to databases
connectDB();
connectRedis();

// Configure Passport
configurePassport();
app.use(passport.initialize());

// Middleware
const allowedOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || 'http://localhost:5173,http://localhost:5174')
	.split(',')
	.map((origin) => origin.trim())
	.filter(Boolean);

const corsOptions = {
	origin: (origin, callback) => {
		// Allow requests with no Origin (e.g., curl, Postman, server-to-server)
		if (!origin) return callback(null, true);
		if (allowedOrigins.includes(origin)) return callback(null, true);
		return callback(null, false);
	},
	credentials: true,
	methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
	allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Static files (for development - use CDN in production)
const UPLOAD_DIR = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(UPLOAD_DIR));

// Health check
app.get('/health', (req, res) => {
	res.json({ 
		status: 'ok', 
		timestamp: new Date().toISOString(),
		environment: process.env.NODE_ENV || 'development',
	});
});

// API Routes
const API_VERSION = process.env.API_VERSION || 'v1';
app.use(`/api/${API_VERSION}/auth`, authRoutes);
app.use(`/api/${API_VERSION}/artifacts`, artifactRoutes);
app.use(`/api/${API_VERSION}/images`, imageRoutes);
app.use(`/api/${API_VERSION}/trips`, tripRoutes);
app.use(`/api/${API_VERSION}/reviews`, reviewRoutes);
app.use(`/api/${API_VERSION}/places`, placeRoutes);
app.use(`/api/${API_VERSION}/admin`, adminRoutes);
app.use(`/api/${API_VERSION}/ai`, aiRoutes);
app.use(`/api/${API_VERSION}/external`, externalRoutes);

// Welcome route
app.get('/', (req, res) => {
	res.json({
		message: 'Welcome to Tripee API',
		version: API_VERSION,
		documentation: `/api/${API_VERSION}/docs`,
		endpoints: {
			auth: `/api/${API_VERSION}/auth`,
			artifacts: `/api/${API_VERSION}/artifacts`,
			images: `/api/${API_VERSION}/images`,
			trips: `/api/${API_VERSION}/trips`,
			reviews: `/api/${API_VERSION}/reviews`,
			places: `/api/${API_VERSION}/places`,
			admin: `/api/${API_VERSION}/admin`,
			ai: `/api/${API_VERSION}/ai`,
		},
	});
});

// 404 handler
app.use(notFound);

// Error handler (must be last)
app.use(errorHandler);

// Start server with automatic port fallback (avoids EADDRINUSE crashes)
let server;
let activePort = Number(PORT);

const printServerBanner = (port) => {
	console.log(`
╔════════════════════════════════════════╗
║                                        ║
║   🚀 Tripee API Server Running         ║
║                                        ║
║   Environment: ${process.env.NODE_ENV || 'development'}                ║
║   Port: ${port}                           ║
║   API Version: ${API_VERSION}                      ║
║                                        ║
║   📍 http://localhost:${port}              ║
║                                        ║
╚════════════════════════════════════════╝
	`);
};

const startServer = (port, retry = 0) => {
	activePort = Number(port);

	server = app
		.listen(activePort, HOST)
		.once('listening', () => {
			if (retry > 0) {
				console.warn(`⚠️  Port ${PORT} was busy. Server started on ${activePort} instead.`);
				console.warn(`ℹ️  If needed, set VITE_API_URL=http://127.0.0.1:${activePort}/api/${API_VERSION} in client env.`);
			}
			printServerBanner(activePort);
		})
		.once('error', (err) => {
			if (err.code === 'EADDRINUSE' && retry < MAX_PORT_RETRIES) {
				const nextPort = activePort + 1;
				console.warn(`⚠️  Port ${activePort} in use. Retrying on ${nextPort}...`);
				return startServer(nextPort, retry + 1);
			}

			console.error('❌ Failed to start server:', err.message);
			process.exit(1);
		});
};

startServer(PORT);

// Graceful shutdown
const gracefulShutdown = (signal) => {
	console.log(`\n${signal} signal received: closing HTTP server`);
	server.close(async () => {
		console.log('HTTP server closed');
		
		// Close database connections
		const mongoose = require('mongoose');
		await mongoose.connection.close();
		console.log('MongoDB connection closed');
		
		process.exit(0);
	});
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
	console.error('❌ Unhandled Promise Rejection:', err);
	if (process.env.NODE_ENV === 'production') {
		server.close(() => process.exit(1));
	}
});
