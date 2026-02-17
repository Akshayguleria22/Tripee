const mongoose = require('mongoose');

const artifactImageSchema = new mongoose.Schema(
	{
		artifact: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Artifact',
			required: true,
			index: true,
		},
		s3Key: {
			type: String,
			required: true,
		},
		url: {
			type: String,
			required: true,
		},
		thumbnailUrl: String,
		filename: String,
		originalFilename: String,
		mimeType: String,
		size: Number, // bytes
		width: Number,
		height: Number,
		uploadedBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
			required: true,
		},
		source: {
			type: String,
			enum: ['user_upload', 'admin', 'api_import', 'web_scrape'],
			default: 'user_upload',
		},
		isPrimary: {
			type: Boolean,
			default: false,
		},
		status: {
			type: String,
			enum: ['pending', 'processing', 'processed', 'failed'],
			default: 'pending',
		},
		metadata: {
			exifData: mongoose.Schema.Types.Mixed,
			location: {
				type: { type: String, enum: ['Point'] },
				coordinates: [Number],
			},
			capturedAt: Date,
		},
		embedding: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'ArtifactEmbedding',
		},
	},
	{
		timestamps: true,
	}
);

// Indexes
artifactImageSchema.index({ artifact: 1, isPrimary: -1 });
artifactImageSchema.index({ uploadedBy: 1 });
artifactImageSchema.index({ status: 1 });
artifactImageSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ArtifactImage', artifactImageSchema);
