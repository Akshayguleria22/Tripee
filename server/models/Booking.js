const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
	{
		user: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
			required: true,
			index: true,
		},
		trip: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Trip',
			index: true,
		},
		bookingType: {
			type: String,
			enum: ['accommodation', 'tour', 'ticket', 'transportation', 'activity'],
			required: true,
		},
		provider: {
			name: String,
			id: String,
			type: {
				type: String,
				enum: ['booking_com', 'airbnb', 'viator', 'getyourguide', 'direct', 'other'],
			},
		},
		place: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Place',
		},
		artifact: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Artifact',
		},
		details: {
			title: { type: String, required: true },
			description: String,
			startDate: Date,
			endDate: Date,
			duration: Number, // minutes or nights
			location: {
				name: String,
				address: String,
				coordinates: {
					type: { type: String, enum: ['Point'] },
					coordinates: [Number],
				},
			},
			participants: {
				adults: { type: Number, default: 1 },
				children: { type: Number, default: 0 },
			},
		},
		pricing: {
			amount: { type: Number, required: true },
			currency: { type: String, default: 'USD' },
			breakdown: mongoose.Schema.Types.Mixed,
		},
		status: {
			type: String,
			enum: ['pending', 'confirmed', 'cancelled', 'completed', 'refunded'],
			default: 'pending',
		},
		confirmationNumber: String,
		bookingUrl: String,
		cancellationPolicy: String,
		notes: String,
	},
	{
		timestamps: true,
	}
);

// Indexes
bookingSchema.index({ user: 1, status: 1 });
bookingSchema.index({ trip: 1 });
bookingSchema.index({ 'details.startDate': 1 });
bookingSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Booking', bookingSchema);
