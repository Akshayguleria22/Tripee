const mongoose = require('mongoose');

const tripItemSchema = new mongoose.Schema({
	type: {
		type: String,
		enum: ['artifact', 'place', 'accommodation', 'transportation', 'activity', 'meal', 'other'],
		required: true,
	},
	reference: {
		model: {
			type: String,
			enum: ['Artifact', 'Place', 'Booking'],
		},
		id: mongoose.Schema.Types.ObjectId,
	},
	title: String,
	description: String,
	date: Date,
	startTime: String,
	endTime: String,
	duration: Number, // minutes
	cost: {
		amount: { type: Number, default: 0 },
		currency: { type: String, default: 'INR' },
	},
	notes: String,
	location: {
		name: String,
		address: String,
		coordinates: {
			type: { type: String, enum: ['Point'] },
			coordinates: [Number],
		},
	},
	bookingDetails: {
		confirmationNumber: String,
		bookingUrl: String,
		status: {
			type: String,
			enum: ['pending', 'confirmed', 'cancelled'],
		},
	},
	order: {
		type: Number,
		default: 0,
	},
	completed: {
		type: Boolean,
		default: false,
	},
}, { _id: true, timestamps: true });

const tripSchema = new mongoose.Schema(
	{
		user: {
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
			required: true,
			index: true,
		},
		title: {
			type: String,
			required: true,
			trim: true,
		},
		description: String,
		destination: {
			city: String,
			country: String,
			coordinates: {
				type: { type: String, enum: ['Point'] },
				coordinates: [Number],
			},
		},
		startDate: {
			type: Date,
			required: true,
		},
		endDate: {
			type: Date,
			required: true,
			validate: {
				validator: function (endDate) {
					return endDate >= this.startDate;
				},
				message: 'End date must be after start date',
			},
		},
		budget: {
			total: {
				amount: { type: Number, default: 0 },
				currency: { type: String, default: 'INR' },
			},
			spent: {
				amount: { type: Number, default: 0 },
				currency: { type: String, default: 'INR' },
			},
			categories: {
				accommodation: { type: Number, default: 0 },
				transportation: { type: Number, default: 0 },
				food: { type: Number, default: 0 },
				activities: { type: Number, default: 0 },
				shopping: { type: Number, default: 0 },
				other: { type: Number, default: 0 },
			},
		},
		items: [tripItemSchema],
		travelers: {
			adults: { type: Number, default: 1, min: 1 },
			children: { type: Number, default: 0, min: 0 },
		},
		tags: [String],
		status: {
			type: String,
			enum: ['planning', 'upcoming', 'ongoing', 'completed', 'cancelled'],
			default: 'planning',
		},
		privacy: {
			type: String,
			enum: ['private', 'shared', 'public'],
			default: 'private',
		},
		sharedWith: [{
			type: mongoose.Schema.Types.ObjectId,
			ref: 'User',
		}],
		coverImage: String,
		notes: String,
	},
	{
		timestamps: true,
		toJSON: { virtuals: true },
		toObject: { virtuals: true },
	}
);

// Indexes
tripSchema.index({ user: 1, status: 1 });
tripSchema.index({ startDate: 1 });
tripSchema.index({ 'destination.country': 1, 'destination.city': 1 });
tripSchema.index({ createdAt: -1 });

// Virtual for duration
tripSchema.virtual('duration').get(function () {
	if (!this.startDate || !this.endDate) return 0;
	const diff = this.endDate - this.startDate;
	return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

// Virtual for budget remaining
tripSchema.virtual('budgetRemaining').get(function () {
	return this.budget.total.amount - this.budget.spent.amount;
});

// Method to calculate total spent
tripSchema.methods.calculateSpent = function () {
	let total = 0;
	this.items.forEach(item => {
		if (item.cost && item.cost.amount) {
			// TODO: Handle currency conversion
			total += item.cost.amount;
		}
	});
	this.budget.spent.amount = total;
	return total;
};

// Method to update trip status based on dates
tripSchema.methods.updateStatus = function () {
	const now = new Date();
	if (this.status === 'cancelled') return;
	
	if (now < this.startDate) {
		this.status = 'upcoming';
	} else if (now >= this.startDate && now <= this.endDate) {
		this.status = 'ongoing';
	} else if (now > this.endDate) {
		this.status = 'completed';
	}
};

module.exports = mongoose.model('Trip', tripSchema);
