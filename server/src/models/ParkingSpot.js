const mongoose = require('mongoose');

const parkingSpotSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
      },
    },
    photos: [
      {
        type: String,
      },
    ],
    vehicleTypes: [
      {
        type: String,
        enum: ['2-wheeler', 'hatchback', 'sedan', 'suv', 'ev'],
      },
    ],
    hourlyRate: {
      type: Number,
      required: true,
      min: 0,
    },
    totalSlots: {
      type: Number,
      default: 1,
      min: 1,
    },
    operatingHours: {
      open: {
        type: String,
      },
      close: {
        type: String,
      },
    },
    blockedDates: [
      {
        type: Date,
      },
    ],
    isVerified: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    averageRating: {
      type: Number,
      default: 0,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

parkingSpotSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('ParkingSpot', parkingSpotSchema);

