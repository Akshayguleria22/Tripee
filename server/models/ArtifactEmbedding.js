const mongoose = require('mongoose');

const artifactEmbeddingSchema = new mongoose.Schema(
	{
		artifactImage: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'ArtifactImage',
			required: false,
		},
		artifact: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Artifact',
			required: true,
		},
		// Store reference to vector DB
		vectorDbId: {
			type: String,
		},
		// Optionally store embedding directly (for small-scale or pgvector)
		vector: [Number],
		modelVersion: {
			type: String,
			default: 'clip-vit-l-14',
		},
		dimensions: {
			type: Number,
			default: 512,
		},
		processingTime: Number, // milliseconds
		confidence: Number,
		metadata: mongoose.Schema.Types.Mixed,
	},
	{
		timestamps: true,
	}
);

// Indexes
artifactEmbeddingSchema.index({ artifactImage: 1 }, { unique: true, sparse: true });
artifactEmbeddingSchema.index({ vectorDbId: 1 });
artifactEmbeddingSchema.index({ artifact: 1 });
artifactEmbeddingSchema.index({ createdAt: -1 });

module.exports = mongoose.model('ArtifactEmbedding', artifactEmbeddingSchema);
