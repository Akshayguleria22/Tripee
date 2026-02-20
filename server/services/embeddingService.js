const Bull = require('bull');
const axios = require('axios');
const FormData = require('form-data');
const ArtifactImage = require('../models/ArtifactImage');
const ArtifactEmbedding = require('../models/ArtifactEmbedding');
const { s3 } = require('../utils/s3');
const { getRedisClient } = require('../config/redis');

// Create job queue only if Redis is available
let embeddingQueue = null;
const redisClient = getRedisClient();

if (redisClient && process.env.REDIS_URL) {
	try {
		embeddingQueue = new Bull('embedding-processing', process.env.REDIS_URL, {
			redis: { family: 4, connectTimeout: 5000, maxRetriesPerRequest: 2 },
			settings: { stalledInterval: 30000, maxStalledCount: 1 },
		});
		embeddingQueue.on('error', (err) => {
			if (!embeddingQueue._errorLogged) {
				console.warn('⚠️  Embedding queue error:', err.message, '— queue disabled');
				embeddingQueue._errorLogged = true;
			}
		});
		console.log('📦 Embedding queue initialized with Redis');
	} catch (err) {
		console.warn('⚠️  Could not create embedding queue:', err.message);
		embeddingQueue = null;
	}
} else {
	console.log('⚠️  Embedding queue disabled - Redis not available');
	console.log('ℹ️  Image uploads will work, but embeddings won\'t be generated automatically');
}

const ML_SERVICE_URL = (process.env.ML_SERVICE_URL || 'https://USERNAME-tripee-ml.hf.space').replace(/\/+$/, '');
const ML_REQUEST_TIMEOUT_MS = Number(process.env.ML_REQUEST_TIMEOUT_MS || 25000);
const ML_REQUEST_RETRIES = Number(process.env.ML_REQUEST_RETRIES || 2);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const requestMlEmbeddingWithRetry = async (formData) => {
	let lastError = null;

	for (let attempt = 0; attempt <= ML_REQUEST_RETRIES; attempt++) {
		try {
			const response = await axios.post(`${ML_SERVICE_URL}/embed`, formData, {
				headers: formData.getHeaders(),
				maxBodyLength: Infinity,
				timeout: ML_REQUEST_TIMEOUT_MS,
			});
			return response;
		} catch (error) {
			lastError = error;
			const canRetry = attempt < ML_REQUEST_RETRIES;
			const status = error?.response?.status;
			const retryable = !status || status >= 500 || status === 429;

			if (!canRetry || !retryable) break;
			await sleep(500 * 2 ** attempt);
		}
	}

	throw lastError;
};

/**
 * Add job to embedding queue
 */
const enqueueEmbeddingJob = async (imageId, s3Key) => {
	// If Redis/queue not available, skip job enqueueing
	if (!embeddingQueue) {
		console.log(`⚠️  Skipping embedding job for image ${imageId} - Redis not available`);
		return false;
	}
	
	try {
		await embeddingQueue.add('generate-embedding', {
			imageId,
			s3Key,
			timestamp: new Date().toISOString(),
		}, {
			attempts: 3,
			backoff: {
				type: 'exponential',
				delay: 2000,
			},
			removeOnComplete: true,
			removeOnFail: false,
		});
		
		console.log(`✅ Enqueued embedding job for image ${imageId}`);
		return true;
	} catch (error) {
		console.error('Failed to enqueue embedding job:', error);
		return false;
	}
};

/**
 * Process embedding job
 */
if (embeddingQueue) {
	embeddingQueue.process('generate-embedding', async (job) => {
		const { imageId, s3Key } = job.data;
		
		try {
			console.log(`Processing embedding for image ${imageId}...`);
			
			// Update image status
			await ArtifactImage.findByIdAndUpdate(imageId, { status: 'processing' });

			// Download image from S3
			const s3Object = await s3.getObject({
				Bucket: process.env.S3_BUCKET_NAME,
				Key: s3Key,
			}).promise();

			// Send to ML service for embedding generation
			const formData = new FormData();
			formData.append('file', s3Object.Body, {
				filename: `${imageId}.jpg`,
				contentType: 'image/jpeg',
			});

			const startTime = Date.now();
			const response = await requestMlEmbeddingWithRetry(formData);

			const processingTime = Date.now() - startTime;
			const { vector, confidence } = response.data;

			// Get artifact image details
			const artifactImage = await ArtifactImage.findById(imageId);
			if (!artifactImage) {
				throw new Error('Artifact image not found');
			}

			// Save embedding to database
			const embedding = await ArtifactEmbedding.create({
				artifactImage: imageId,
				artifact: artifactImage.artifact,
				vector,
				confidence,
				processingTime,
				modelVersion: 'clip-vit-l-14',
				dimensions: vector.length,
			});

			// Update artifact image with embedding reference and status
			artifactImage.embedding = embedding._id;
			artifactImage.status = 'processed';
			await artifactImage.save();

			console.log(`✅ Embedding generated for image ${imageId} in ${processingTime}ms`);
			
			return { success: true, embeddingId: embedding._id };
		} catch (error) {
			console.error(`❌ Failed to process embedding for image ${imageId}:`, error.message);
			
			// Update image status to failed
			await ArtifactImage.findByIdAndUpdate(imageId, { status: 'failed' });
			
			throw error;
		}
	});
}

/**
 * Search similar images using embeddings
 */
const searchSimilar = async (queryVector, limit = 5, filters = {}) => {
	try {
		// For MVP, we'll do a simple MongoDB lookup
		// In production, use a dedicated vector database (Milvus, Weaviate, Pinecone)
		
		const embeddings = await ArtifactEmbedding.find()
			.populate({
				path: 'artifact',
				match: filters,
			})
			.limit(100); // Get top 100 candidates

		// Calculate cosine similarity
		const results = embeddings
			.filter(emb => emb.artifact) // Filter out null artifacts
			.map(emb => {
				const similarity = cosineSimilarity(queryVector, emb.vector);
				return {
					artifact: emb.artifact,
					similarity,
					confidence: similarity,
					embeddingId: emb._id,
				};
			})
			.sort((a, b) => b.similarity - a.similarity)
			.slice(0, limit);

		return results;
	} catch (error) {
		console.error('Search similar error:', error);
		throw error;
	}
};

/**
 * Calculate cosine similarity between two vectors
 */
const cosineSimilarity = (vec1, vec2) => {
	if (!vec1 || !vec2 || vec1.length !== vec2.length) return 0;
	
	let dotProduct = 0;
	let norm1 = 0;
	let norm2 = 0;
	
	for (let i = 0; i < vec1.length; i++) {
		dotProduct += vec1[i] * vec2[i];
		norm1 += vec1[i] * vec1[i];
		norm2 += vec2[i] * vec2[i];
	}
	
	return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
};

/**
 * Queue events for monitoring
 */
if (embeddingQueue) {
	embeddingQueue.on('completed', (job, result) => {
		console.log(`Job ${job.id} completed successfully`);
	});

	embeddingQueue.on('failed', (job, err) => {
		console.error(`Job ${job.id} failed:`, err.message);
	});

	embeddingQueue.on('error', (error) => {
		console.error('Queue error:', error);
	});
}

module.exports = {
	embeddingQueue,
	enqueueEmbeddingJob,
	searchSimilar,
	cosineSimilarity,
};
