const express = require('express');
const axios = require('axios');
const FormData = require('form-data');
const crypto = require('crypto');
const ArtifactImage = require('../models/ArtifactImage');
const Artifact = require('../models/Artifact');
const ArtifactEmbedding = require('../models/ArtifactEmbedding');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const { uploadSingle } = require('../middleware/upload');
const { uploadImage, deleteFromS3 } = require('../utils/s3');
const { enqueueEmbeddingJob, searchSimilar } = require('../services/embeddingService');
const { getCache, setCache } = require('../services/cacheService');

const router = express.Router();
const ML_SERVICE_URL = (process.env.ML_SERVICE_URL || 'https://USERNAME-tripee-ml.hf.space').replace(/\/+$/, '');
const ML_REQUEST_TIMEOUT_MS = Number(process.env.ML_REQUEST_TIMEOUT_MS || 25000);
const ML_REQUEST_RETRIES = Number(process.env.ML_REQUEST_RETRIES || 2);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const requestMlEmbedding = async (formData) => {
	let lastError = null;

	for (let attempt = 0; attempt <= ML_REQUEST_RETRIES; attempt++) {
		try {
			const response = await axios.post(`${ML_SERVICE_URL}/embed`, formData, {
				headers: formData.getHeaders(),
				maxBodyLength: Infinity,
				timeout: ML_REQUEST_TIMEOUT_MS,
			});
			return response.data;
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

const getMetadataFallbackResults = async (note) => {
	const fallbackArtifacts = await Artifact.find({ status: 'published' })
		.sort({ viewCount: -1, averageRating: -1 })
		.limit(5)
		.populate('images', 'url thumbnailUrl')
		.lean();

	return {
		results: fallbackArtifacts.map((a) => ({
			artifact: a,
			confidence: null,
			similarity: null,
			fallback: true,
		})),
		count: fallbackArtifacts.length,
		note,
	};
};

/**
 * @route   POST /api/v1/images/upload
 * @desc    Upload image and optionally link to artifact
 * @access  Private
 */
router.post('/upload', authenticate, uploadSingle, asyncHandler(async (req, res) => {
	if (!req.file) {
		throw new AppError('No image file provided', 400);
	}

	const { artifactId } = req.body;

	// Verify artifact exists if provided
	if (artifactId) {
		const artifact = await Artifact.findById(artifactId);
		if (!artifact) {
			throw new AppError('Artifact not found', 404);
		}
	}

	// Upload to S3 and process
	const { url, key, thumbnailUrl, metadata } = await uploadImage(req.file);

	// Create image record
	const image = await ArtifactImage.create({
		artifact: artifactId || null,
		s3Key: key,
		url,
		thumbnailUrl,
		filename: req.file.originalname,
		originalFilename: req.file.originalname,
		mimeType: req.file.mimetype,
		size: metadata.size,
		width: metadata.width,
		height: metadata.height,
		uploadedBy: req.user._id,
		source: 'user_upload',
		status: 'pending',
	});

	// If artifact provided, add image to artifact
	if (artifactId) {
		await Artifact.findByIdAndUpdate(artifactId, {
			$push: { images: image._id },
		});
	}

	// Enqueue embedding generation
	await enqueueEmbeddingJob(image._id, key);

	res.status(201).json({
		success: true,
		data: {
			imageId: image._id,
			url: image.url,
			thumbnailUrl: image.thumbnailUrl,
			status: image.status,
		},
	});
}));

/**
 * @route   GET /api/v1/images/:imageId/status
 * @desc    Check image processing status
 * @access  Private
 */
router.get('/:imageId/status', authenticate, asyncHandler(async (req, res) => {
	const image = await ArtifactImage.findById(req.params.imageId)
		.populate('embedding')
		.lean();

	if (!image) {
		throw new AppError('Image not found', 404);
	}

	res.json({
		success: true,
		data: {
			imageId: image._id,
			status: image.status,
			hasEmbedding: !!image.embedding,
			url: image.url,
		},
	});
}));

/**
 * @route   POST /api/v1/images/search
 * @desc    Visual search - upload image and find similar artifacts
 * @access  Public (or authenticated for better results)
 */
router.post('/search', uploadSingle, asyncHandler(async (req, res) => {
	if (!req.file) {
		throw new AppError('No image file provided', 400);
	}

	const imageHash = crypto
		.createHash('sha256')
		.update(req.file.buffer)
		.digest('hex');
	const responseCacheKey = `visual:search:response:${imageHash}`;
	const vectorCacheKey = `visual:search:vector:${imageHash}`;

	const cachedResponse = await getCache(responseCacheKey);
	if (cachedResponse) {
		return res.json({
			success: true,
			data: {
				...cachedResponse,
				cached: true,
			},
		});
	}

	try {
		let vector = await getCache(vectorCacheKey);

		if (!vector) {
			const formData = new FormData();
			formData.append('file', req.file.buffer, {
				filename: req.file.originalname || 'query-image.jpg',
				contentType: req.file.mimetype || 'image/jpeg',
			});

			const mlResponse = await requestMlEmbedding(formData);
			vector = mlResponse.vector;
			await setCache(vectorCacheKey, vector, 24 * 3600);
		}

		// Search for similar embeddings (if available)
		const embeddingCount = await ArtifactEmbedding.estimatedDocumentCount();
		const hasEmbeddings = embeddingCount > 0;
		const results = hasEmbeddings ? await searchSimilar(vector, 5) : [];

		// Format results
		const formattedResults = await Promise.all(
			results.map(async (result) => {
				const artifact = await Artifact.findById(result.artifact._id)
					.populate('images', 'url thumbnailUrl')
					.lean();

				return {
					artifact,
					confidence: result.confidence,
					similarity: result.similarity,
				};
			})
		);

		// If visual search returned nothing, fall back to metadata-based results
		if (formattedResults.length === 0) {
			const fallbackPayload = await getMetadataFallbackResults(
				hasEmbeddings
					? 'No close visual matches found. Showing popular artifacts instead.'
					: 'Visual embeddings are not available yet. Showing popular artifacts. Run npm run bootstrap-embeddings in server to enable true visual similarity.'
			);

			await setCache(responseCacheKey, fallbackPayload, 15 * 60);

			return res.json({
				success: true,
				data: fallbackPayload,
			});
		}

		const successPayload = {
			results: formattedResults,
			count: formattedResults.length,
		};

		await setCache(responseCacheKey, successPayload, 15 * 60);

		res.json({
			success: true,
			data: successPayload,
		});
	} catch (error) {
		console.error('Visual search error:', error);

		const cachedAfterFailure = await getCache(responseCacheKey);
		if (cachedAfterFailure) {
			return res.json({
				success: true,
				data: {
					...cachedAfterFailure,
					cached: true,
					note: 'ML service unavailable. Returning cached visual search results.',
				},
			});
		}

		if (error.response?.status === 422) {
			throw new AppError('ML service rejected the image payload. Please upload a valid image and try again.', 422);
		}

		const fallbackPayload = await getMetadataFallbackResults(
			'ML service is temporarily unavailable. Showing popular artifacts as a fallback.'
		);
		await setCache(responseCacheKey, fallbackPayload, 5 * 60);

		return res.json({
			success: true,
			data: fallbackPayload,
		});
	}
}));

/**
 * @route   DELETE /api/v1/images/:imageId
 * @desc    Delete image
 * @access  Private (Owner or Admin)
 */
router.delete('/:imageId', authenticate, asyncHandler(async (req, res) => {
	const image = await ArtifactImage.findById(req.params.imageId);

	if (!image) {
		throw new AppError('Image not found', 404);
	}

	// Check ownership or admin
	if (image.uploadedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
		throw new AppError('Not authorized to delete this image', 403);
	}

	// Delete from S3
	await deleteFromS3(image.s3Key);

	// Remove from artifact if linked
	if (image.artifact) {
		await Artifact.findByIdAndUpdate(image.artifact, {
			$pull: { images: image._id },
		});
	}

	// Delete image record and embedding
	await Promise.all([
		ArtifactImage.findByIdAndDelete(image._id),
		image.embedding ? require('../models/ArtifactEmbedding').findByIdAndDelete(image.embedding) : Promise.resolve(),
	]);

	res.json({
		success: true,
		message: 'Image deleted successfully',
	});
}));

module.exports = router;
