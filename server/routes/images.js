const express = require('express');
const axios = require('axios');
const FormData = require('form-data');
const ArtifactImage = require('../models/ArtifactImage');
const Artifact = require('../models/Artifact');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const { uploadSingle } = require('../middleware/upload');
const { uploadImage, deleteFromS3 } = require('../utils/s3');
const { enqueueEmbeddingJob, searchSimilar } = require('../services/embeddingService');

const router = express.Router();
const normalizeMlServiceUrl = (url) => {
	if (!url) return 'http://127.0.0.1:8000';
	return url.replace('://localhost', '://127.0.0.1');
};

const ML_SERVICE_URL = normalizeMlServiceUrl(process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000');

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

	try {
		const formData = new FormData();
		formData.append('file', req.file.buffer, {
			filename: req.file.originalname || 'query-image.jpg',
			contentType: req.file.mimetype || 'image/jpeg',
		});

		// Send image to ML service for embedding
		const mlResponse = await axios.post(
			`${ML_SERVICE_URL}/embed`,
			formData,
			{
				headers: formData.getHeaders(),
				maxBodyLength: Infinity,
				timeout: 30000,
			}
		);

		const { vector } = mlResponse.data;

		// Search for similar embeddings
		const results = await searchSimilar(vector, 5);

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
			const fallbackArtifacts = await Artifact.find({ status: 'published' })
				.sort({ viewCount: -1, averageRating: -1 })
				.limit(5)
				.populate('images', 'url thumbnailUrl')
				.lean();

			return res.json({
				success: true,
				data: {
					results: fallbackArtifacts.map(a => ({
						artifact: a,
						confidence: 0,
						similarity: 0,
						fallback: true,
					})),
					count: fallbackArtifacts.length,
					note: 'No embedding matches found. Showing popular artifacts instead.',
				},
			});
		}

		res.json({
			success: true,
			data: {
				results: formattedResults,
				count: formattedResults.length,
			},
		});
	} catch (error) {
		console.error('Visual search error:', error);
		
		if (error.code === 'ECONNREFUSED' || error.code === 'ECONNABORTED') {
			throw new AppError('ML service unavailable. Please try again later.', 503);
		}

		if (error.response?.status === 422) {
			throw new AppError('ML service rejected the image payload. Please upload a valid image and try again.', 422);
		}
		
		throw new AppError('Visual search failed', 500);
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
