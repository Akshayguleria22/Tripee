/**
 * Cache service — Redis-backed with in-memory fallback
 *
 * Wraps Redis get/set with TTL and transparent JSON serialization.
 * Falls back to a Node Map when Redis is unavailable.
 */

const { getRedisClient } = require('../config/redis');

const DEFAULT_TTL = 86400; // 24 hours

// In-memory fallback when Redis is down
const memCache = new Map();

/**
 * Get a cached value by key
 * @param {string} key
 * @returns {Promise<any|null>}
 */
const getCache = async (key) => {
	try {
		const redis = getRedisClient();
		if (redis) {
			const data = await redis.get(key);
			return data ? JSON.parse(data) : null;
		}
		// Fallback: in-memory
		const entry = memCache.get(key);
		if (!entry) return null;
		if (Date.now() > entry.expiresAt) {
			memCache.delete(key);
			return null;
		}
		return entry.value;
	} catch (err) {
		console.error('Cache GET error:', err.message);
		return null;
	}
};

/**
 * Set a cached value
 * @param {string} key
 * @param {any} value    — will be JSON-stringified
 * @param {number} ttl   — seconds (default 24 h)
 */
const setCache = async (key, value, ttl = DEFAULT_TTL) => {
	try {
		const redis = getRedisClient();
		if (redis) {
			await redis.setex(key, ttl, JSON.stringify(value));
		} else {
			memCache.set(key, { value, expiresAt: Date.now() + ttl * 1000 });
		}
	} catch (err) {
		console.error('Cache SET error:', err.message);
	}
};

/**
 * Delete a cached key
 * @param {string} key
 */
const delCache = async (key) => {
	try {
		const redis = getRedisClient();
		if (redis) {
			await redis.del(key);
		} else {
			memCache.delete(key);
		}
	} catch (err) {
		console.error('Cache DEL error:', err.message);
	}
};

/**
 * Delete all keys matching a pattern (Redis only)
 * @param {string} pattern — e.g. 'osm:*'
 */
const delCachePattern = async (pattern) => {
	try {
		const redis = getRedisClient();
		if (redis) {
			const keys = await redis.keys(pattern);
			if (keys.length > 0) await redis.del(...keys);
		} else {
			for (const [k] of memCache) {
				if (k.startsWith(pattern.replace('*', ''))) memCache.delete(k);
			}
		}
	} catch (err) {
		console.error('Cache pattern DEL error:', err.message);
	}
};

module.exports = { getCache, setCache, delCache, delCachePattern };
