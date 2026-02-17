const AWS = require('aws-sdk');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

// Configure AWS S3 (or compatible service like MinIO)
const s3 = new AWS.S3({
	accessKeyId: process.env.AWS_ACCESS_KEY_ID,
	secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
	region: process.env.AWS_REGION || 'us-east-1',
	...(process.env.S3_ENDPOINT && { 
		endpoint: process.env.S3_ENDPOINT,
		s3ForcePathStyle: true, // Required for MinIO
	}),
});

const BUCKET_NAME = process.env.S3_BUCKET_NAME || 'tripee-images';

/**
 * Upload buffer to S3
 */
const uploadToS3 = async (buffer, filename, contentType) => {
	const key = `uploads/${Date.now()}-${filename}`;
	
	const params = {
		Bucket: BUCKET_NAME,
		Key: key,
		Body: buffer,
		ContentType: contentType,
		ACL: 'public-read', // Make images publicly accessible
	};

	try {
		const result = await s3.upload(params).promise();
		return {
			key: result.Key,
			url: result.Location,
			bucket: result.Bucket,
		};
	} catch (error) {
		console.error('S3 upload error:', error);
		throw new Error('Failed to upload image to storage');
	}
};

/**
 * Delete file from S3
 */
const deleteFromS3 = async (key) => {
	const params = {
		Bucket: BUCKET_NAME,
		Key: key,
	};

	try {
		await s3.deleteObject(params).promise();
		return true;
	} catch (error) {
		console.error('S3 delete error:', error);
		return false;
	}
};

/**
 * Process image: resize, optimize, create thumbnail
 */
const processImage = async (buffer) => {
	try {
		// Get metadata
		const metadata = await sharp(buffer).metadata();

		// Process main image (max 1920px width)
		const processed = await sharp(buffer)
			.resize(1920, 1920, {
				fit: 'inside',
				withoutEnlargement: true,
			})
			.jpeg({ quality: 85, progressive: true })
			.toBuffer();

		// Create thumbnail (400px width)
		const thumbnail = await sharp(buffer)
			.resize(400, 400, {
				fit: 'cover',
				position: 'center',
			})
			.jpeg({ quality: 80 })
			.toBuffer();

		return {
			processed,
			thumbnail,
			metadata: {
				width: metadata.width,
				height: metadata.height,
				format: metadata.format,
				size: buffer.length,
			},
		};
	} catch (error) {
		console.error('Image processing error:', error);
		throw new Error('Failed to process image');
	}
};

/**
 * Upload and process image
 */
const uploadImage = async (file, folder = 'uploads') => {
	const filename = `${uuidv4()}${path.extname(file.originalname)}`;
	const thumbnailFilename = `${uuidv4()}-thumb${path.extname(file.originalname)}`;

	// Process image
	const { processed, thumbnail, metadata } = await processImage(file.buffer);

	// Upload to S3
	const [mainUpload, thumbUpload] = await Promise.all([
		uploadToS3(processed, filename, file.mimetype),
		uploadToS3(thumbnail, thumbnailFilename, file.mimetype),
	]);

	return {
		url: mainUpload.url,
		key: mainUpload.key,
		thumbnailUrl: thumbUpload.url,
		thumbnailKey: thumbUpload.key,
		metadata,
	};
};

/**
 * Generate signed URL for private files
 */
const getSignedUrl = (key, expiresIn = 3600) => {
	const params = {
		Bucket: BUCKET_NAME,
		Key: key,
		Expires: expiresIn,
	};

	return s3.getSignedUrl('getObject', params);
};

module.exports = {
	uploadToS3,
	deleteFromS3,
	processImage,
	uploadImage,
	getSignedUrl,
	s3,
};
