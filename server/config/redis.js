const Redis = require('ioredis');

let redisClient = null;

const connectRedis = () => {
	try {
		const redisURL = process.env.REDIS_URL;
		
		if (!redisURL) {
			console.log('⚠️  REDIS_URL not configured - running without Redis cache/queues');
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
