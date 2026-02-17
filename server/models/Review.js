const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
	{
		user: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
			required: true,
			index: true,
		},
		targetType: {
			type: String,
			enum: ['artifact', 'place'],
			required: true,
		},
		artifact: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Artifact',
			index: true,
		},
		place: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Place',
			index: true,
		},
		rating: {
			type: Number,
			required: true,
			min: 1,
			max: 5,
		},
		title: {
			type: String,
			trim: true,
			maxlength: 200,
		},
		content: {
			type: String,
			required: true,
			maxlength: 2000,
		},
		images: [{
			url: String,
			s3Key: String,
			caption: String,
		}],
		visitDate: Date,
		helpful: {
			count: { type: Number, default: 0 },
			users: [{
				type: mongoose.Schema.Types.ObjectId,
				ref: 'User',
			}],
		},
		reported: {
			count: { type: Number, default: 0 },
			users: [{
				type: mongoose.Schema.Types.ObjectId,
				ref: 'User',
			}],
			reasons: [String],
		},
		status: {
			type: String,
			enum: ['pending', 'approved', 'rejected', 'flagged'],
			default: 'approved', // Auto-approve for MVP, add moderation later
		},
		moderationNotes: String,
		moderatedBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
		},
		moderatedAt: Date,
	},
	{
		timestamps: true,
		toJSON: { virtuals: true },
		toObject: { virtuals: true },
	}
);

// Indexes
reviewSchema.index(
	{ user: 1, artifact: 1 },
	{
		unique: true,
		partialFilterExpression: {
			targetType: 'artifact',
			artifact: { $type: 'objectId' },
		},
	}
);
reviewSchema.index(
	{ user: 1, place: 1 },
	{
		unique: true,
		partialFilterExpression: {
			targetType: 'place',
			place: { $type: 'objectId' },
		},
	}
);
reviewSchema.index({ artifact: 1, status: 1, createdAt: -1 });
reviewSchema.index({ place: 1, status: 1, createdAt: -1 });
reviewSchema.index({ rating: -1 });
reviewSchema.index({ 'helpful.count': -1 });

// Validate that either artifact or place is set
reviewSchema.pre('validate', function (next) {
	if (this.targetType === 'artifact' && !this.artifact) {
		return next(new Error('Artifact is required when targetType is artifact'));
	}
	if (this.targetType === 'place' && !this.place) {
		return next(new Error('Place is required when targetType is place'));
	}
	next();
});

// Update artifact/place rating after review save
reviewSchema.post('save', async function () {
	if (this.status === 'approved') {
		if (this.artifact) {
			const Artifact = mongoose.model('Artifact');
			const artifact = await Artifact.findById(this.artifact);
			if (artifact) await artifact.updateRating();
		}
		if (this.place) {
			const Place = mongoose.model('Place');
			const place = await Place.findById(this.place);
			if (place) {
				const Review = mongoose.model('Review');
				const stats = await Review.aggregate([
					{ $match: { place: place._id, status: 'approved' } },
					{
						$group: {
							_id: null,
							avgRating: { $avg: '$rating' },
							count: { $sum: 1 },
						},
					},
				]);
				if (stats.length > 0) {
					place.rating.average = Math.round(stats[0].avgRating * 10) / 10;
					place.rating.count = stats[0].count;
					await place.save();
				}
			}
		}
	}
});

module.exports = mongoose.model('Review', reviewSchema);
