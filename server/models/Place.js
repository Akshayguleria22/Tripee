const mongoose = require('mongoose');

const placeSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			required: true,
			trim: true,
			index: 'text',
		},
		type: {
			type: String,
			enum: ['museum', 'gallery', 'monument', 'historical_site', 'park', 'landmark', 'restaurant', 'other'],
			default: 'other',
		},
		description: {
			type: String,
			default: '',
		},
		address: String,
		city: String,
		state: String,
		country: String,
		postalCode: String,
		location: {
			type: { type: String, enum: ['Point'], default: 'Point' },
			coordinates: {
				type: [Number],
				required: true,
				validate: {
					validator: function (coords) {
						return coords.length === 2 && 
							coords[0] >= -180 && coords[0] <= 180 && 
							coords[1] >= -90 && coords[1] <= 90;
					},
					message: 'Invalid coordinates format [longitude, latitude]',
				},
			},
		},
		contact: {
			phone: String,
			email: String,
			website: String,
		},
		hours: {
			monday: String,
			tuesday: String,
			wednesday: String,
			thursday: String,
			friday: String,
			saturday: String,
			sunday: String,
		},
		admission: {
			isFree: { type: Boolean, default: false },
			price: {
				adult: Number,
				child: Number,
				senior: Number,
				student: Number,
				currency: { type: String, default: 'USD' },
			},
			bookingUrl: String,
		},
		amenities: [{
			type: String,
			enum: ['wifi', 'parking', 'cafe', 'gift_shop', 'restroom', 'wheelchair_accessible', 'audio_guide', 'guided_tour'],
		}],
		images: [String],
		// Primary display image URL
		imageUrl: String,
		rating: {
			average: { type: Number, default: 0, min: 0, max: 5 },
			count: { type: Number, default: 0 },
		},
		artifacts: [{
			type: mongoose.Schema.Types.ObjectId,
			ref: 'Artifact',
		}],
		externalIds: {
			googlePlaceId: String,
			foursquareId: String,
			wikidataId: String,
		},
		tags: [{
			type: String,
			trim: true,
			lowercase: true,
		}],
		source: {
			type: String,
			enum: ['seed', 'osm', 'wikidata', 'admin', 'user'],
			default: 'seed',
		},
		popularityScore: {
			type: Number,
			default: 0,
		},
		osmId: String,
		wikidataId: String,
		wikipediaUrl: String,
		cachedAt: {
			type: Date,
		},
		status: {
			type: String,
			enum: ['active', 'temporarily_closed', 'permanently_closed', 'draft'],
			default: 'active',
		},
		createdBy: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
		},
	},
	{
		timestamps: true,
		toJSON: { virtuals: true },
		toObject: { virtuals: true },
	}
);

// Indexes
placeSchema.index({ location: '2dsphere' });
placeSchema.index({ name: 'text', description: 'text' });
placeSchema.index({ type: 1 });
placeSchema.index({ country: 1, city: 1 });
placeSchema.index({ status: 1 });
placeSchema.index({ 'rating.average': -1 });
placeSchema.index({ source: 1 });
placeSchema.index({ popularityScore: -1 });
placeSchema.index({ tags: 1 });
placeSchema.index({ cachedAt: 1 }, { expireAfterSeconds: 86400 }); // TTL 24h for OSM cached data

module.exports = mongoose.model('Place', placeSchema);
