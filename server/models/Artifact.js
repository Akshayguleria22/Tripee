const mongoose = require('mongoose');

const artifactSchema = new mongoose.Schema(
	{
		title: {
			type: String,
			required: [true, 'Title is required'],
			trim: true,
			index: 'text',
		},
		description: {
			type: String,
			default: '',
			index: 'text',
		},
		originCountry: {
			type: String,
			trim: true,
		},
		era: {
			type: String,
			trim: true,
		},
		yearCreated: {
			type: String,
		},
		artist: {
			type: String,
			trim: true,
		},
		medium: {
			type: String,
			trim: true,
		},
		dimensions: {
			height: Number,
			width: Number,
			depth: Number,
			unit: { type: String, default: 'cm' },
		},
		sourceUrl: {
			type: String,
		},
		externalIds: {
			wikidata: String,
			wikimedia: String,
			museumId: String,
		},
		tags: [{
			type: String,
			trim: true,
			lowercase: true,
		}],
		category: {
			type: String,
			enum: ['sculpture', 'painting', 'artifact', 'architecture', 'manuscript', 'textile', 'ceramic', 'jewelry', 'weapon', 'tool', 'other'],
			default: 'other',
		},
		place: {
			name: String,
			address: String,
			city: String,
			country: String,
			location: {
				type: { type: String, enum: ['Point'] },
				coordinates: {
					type: [Number], // [longitude, latitude]
					default: undefined,
				},
			},
			placeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Place' },
		},
		ticketing: {
			required: { type: Boolean, default: false },
			price: {
				amount: Number,
				currency: { type: String, default: 'USD' },
			},
			bookingUrl: String,
		},
		visiting: {
			hours: String,
			bestTimeToVisit: String,
			averageDuration: Number, // minutes
		},
		images: [{
			type: mongoose.Schema.Types.ObjectId,
			ref: 'ArtifactImage',
		}],
		// Direct image URL (for seeded/external data without S3)
		imageUrl: {
			type: String,
		},
		relatedArtifacts: [{
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Artifact',
		}],
		status: {
			type: String,
			enum: ['draft', 'pending_review', 'published', 'archived'],
			default: 'published',
		},
		createdBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
		},
		approvedBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
		},
		approvedAt: Date,
		viewCount: {
			type: Number,
			default: 0,
		},
		averageRating: {
			type: Number,
			default: 0,
			min: 0,
			max: 5,
		},
		reviewCount: {
			type: Number,
			default: 0,
		},
		source: {
			type: String,
			enum: ['seed', 'met', 'wikidata', 'admin', 'user'],
			default: 'seed',
		},
		metObjectId: {
			type: Number,
			index: true,
			sparse: true,
		},
		culture: {
			type: String,
			trim: true,
		},
		embedding: [Number],
	},
	{
		timestamps: true,
		toJSON: { virtuals: true },
		toObject: { virtuals: true },
	}
);

// Indexes
artifactSchema.index({ title: 'text', description: 'text', tags: 'text' });
artifactSchema.index({ tags: 1 });
artifactSchema.index({ category: 1 });
artifactSchema.index({ status: 1 });
artifactSchema.index({ 'place.location': '2dsphere' });
artifactSchema.index({ createdAt: -1 });
artifactSchema.index({ averageRating: -1 });
artifactSchema.index({ viewCount: -1 });

// Virtual for reviews
artifactSchema.virtual('reviews', {
	ref: 'Review',
	localField: '_id',
	foreignField: 'artifact',
});

// Method to update rating
artifactSchema.methods.updateRating = async function () {
	const Review = mongoose.model('Review');
	const stats = await Review.aggregate([
		{ $match: { artifact: this._id, status: 'approved' } },
		{
			$group: {
				_id: null,
				avgRating: { $avg: '$rating' },
				count: { $sum: 1 },
			},
		},
	]);

	if (stats.length > 0) {
		this.averageRating = Math.round(stats[0].avgRating * 10) / 10;
		this.reviewCount = stats[0].count;
	} else {
		this.averageRating = 0;
		this.reviewCount = 0;
	}

	await this.save();
};

module.exports = mongoose.model('Artifact', artifactSchema);
