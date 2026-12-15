const mongoose = require('mongoose');
const Review = require('../models/Review');
const Report = require('../models/Report');
const Booking = require('../models/Booking');
const ParkingSpot = require('../models/ParkingSpot');
const User = require('../models/User');

/**
 * Aggregate average rating and review count for a given field ('spotId' or 'targetUserId').
 */
const aggregateRatingStats = async (field, id) => {
  const [result] = await Review.aggregate([
    { $match: { [field]: id } },
    {
      $group: {
        _id: `$${field}`,
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  if (!result) {
    return { average: 0, count: 0 };
  }

  return {
    average: Math.round(result.avgRating * 100) / 100,
    count: result.count,
  };
};

/**
 * POST /api/reviews
 * Driver only: submit a 1-5 rating and comment once for a completed booking,
 * then recalculate spot averageRating/reviewCount and owner trustScore.
 */
const createReview = async (req, res) => {
  try {
    const { bookingId, rating, comment } = req.body;

    if (!bookingId || rating === undefined) {
      return res.status(400).json({ message: 'bookingId and rating are required' });
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid bookingId' });
    }

    const numericRating = Number(rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'rating must be a number between 1 and 5' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.driverId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only review your own bookings' });
    }

    if (booking.status !== 'completed') {
      return res.status(400).json({ message: 'You can only review a completed booking' });
    }

    const existingReview = await Review.findOne({ bookingId: booking._id });
    if (existingReview) {
      return res.status(409).json({ message: 'This booking has already been reviewed' });
    }

    const review = await Review.create({
      bookingId: booking._id,
      spotId: booking.spotId,
      reviewerId: req.user._id,
      targetUserId: booking.ownerId,
      rating: numericRating,
      comment,
    });

    const [spotStats, ownerStats] = await Promise.all([
      aggregateRatingStats('spotId', booking.spotId),
      aggregateRatingStats('targetUserId', booking.ownerId),
    ]);

    await Promise.all([
      ParkingSpot.findByIdAndUpdate(booking.spotId, {
        averageRating: spotStats.average,
        reviewCount: spotStats.count,
      }),
      User.findByIdAndUpdate(booking.ownerId, {
        trustScore: ownerStats.average,
        totalRatings: ownerStats.count,
      }),
    ]);

    return res.status(201).json({ review });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'This booking has already been reviewed' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to submit review' });
  }
};

/**
 * POST /api/reviews/reports
 * Protected: submit a dispute or report.
 */
const createReport = async (req, res) => {
  try {
    const { bookingId, spotId, reason, description } = req.body;

    if (!reason || !description) {
      return res.status(400).json({ message: 'reason and description are required' });
    }

    if (bookingId && !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid bookingId' });
    }

    if (spotId && !mongoose.Types.ObjectId.isValid(spotId)) {
      return res.status(400).json({ message: 'Invalid spotId' });
    }

    const report = await Report.create({
      reporterId: req.user._id,
      bookingId: bookingId || undefined,
      spotId: spotId || undefined,
      reason,
      description,
    });

    return res.status(201).json({ report });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to submit report' });
  }
};

module.exports = {
  createReview,
  createReport,
};

