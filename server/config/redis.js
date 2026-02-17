const Redis = require('ioredis');

let redisClient = null;

const connectRedis = () => {
	try {
		const redisURL = process.env.REDIS_URL || 'redis://localhost:6379';
		
		// Make Redis optional for development
		if (process.env.NODE_ENV !== 'production' && redisURL === 'redis://localhost:6379') {
			console.log('⚠️  Redis not configured - Running in development mode without Redis');
			console.log('ℹ️  Background job processing will be disabled');
			console.log('💡 To enable Redis:');
			console.log('   - Option 1: Run "docker-compose up -d redis"');
			console.log('   - Option 2: Install Redis locally');
			console.log('   - Option 3: Use a cloud Redis service\n');
			redisClient = null;
			return null;
		}
		
		redisClient = new Redis(redisURL, {
			maxRetriesPerRequest: 3,
			enableReadyCheck: true,
			retryStrategy: (times) => {
				if (times > 3) {
					console.log('⚠️  Redis connection failed after 3 retries');
					console.log('ℹ️  Continuing without Redis - background jobs disabled\n');
					return null; // Stop retrying
				}
				const delay = Math.min(times * 50, 2000);
				return delay;
			},
		});
		
		redisClient.on('connect', () => {
			console.log('✅ Redis connected');
		});
		
		redisClient.on('error', (err) => {
			console.error('❌ Redis error:', err.message);
			console.log('ℹ️  Continuing without Redis - background jobs disabled\n');
			redisClient = null;
		});
		
		redisClient.on('close', () => {
			console.warn('⚠️  Redis connection closed');
		});
		
		return redisClient;
	} catch (error) {
		console.error('❌ Redis connection failed:', error.message);
		console.log('ℹ️  Continuing without Redis - background jobs disabled\n');
		return null;
	}
};

const getRedisClient = () => {
	if (!redisClient) {
		redisClient = connectRedis();
	}
	return redisClient;
};

module.exports = { connectRedis, getRedisClient };
