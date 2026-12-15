const mongoose = require('mongoose');
const ParkingSpot = require('../models/ParkingSpot');
const Booking = require('../models/Booking');
const Review = require('../models/Review');
const {
  ACTIVE_BOOKING_STATUSES,
  hasBlockedDateOverlap,
} = require('../utils/availability');

/**
 * Parse optional start/end query params into a valid Date window.
 */
const parseAvailabilityWindow = (start, end) => {
  if (!start && !end) {
    const now = new Date();
    return { reqStart: now, reqEnd: new Date(now.getTime() + 1) };
  }
  if (!start || !end) {
    return { error: 'Both start and end query parameters are required when filtering by time' };
  }
  const reqStart = new Date(start);
  const reqEnd = new Date(end);
  if (Number.isNaN(reqStart.getTime()) || Number.isNaN(reqEnd.getTime())) {
    return { error: 'Invalid start or end date format' };
  }
  if (reqStart >= reqEnd) {
    return { error: 'start must be earlier than end' };
  }
  return { reqStart, reqEnd };
};

/**
 * Extract valid [lng, lat] coordinates from request payload.
 */
const parseCoordinates = (body) => {
  const coords = body.location?.coordinates || body.coordinates;
  if (Array.isArray(coords) && coords.length === 2) {
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (Number.isFinite(lng) && Number.isFinite(lat) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return [lng, lat];
    }
    return null;
  }
  if (body.lng !== undefined && body.lat !== undefined) {
    const lng = Number(body.lng);
    const lat = Number(body.lat);
    if (Number.isFinite(lng) && Number.isFinite(lat) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return [lng, lat];
    }
  }
  return null;
};

/**
 * GET /api/spots/nearby
 * Find active nearby parking spots using $geoNear, excluding blocked dates and full slots.
 */
const getNearbySpots = async (req, res) => {
  try {
    const { lat, lng, radiusKm = 5, start, end, vehicleType } = req.query;

    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    const radius = parseFloat(radiusKm);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({ message: 'Valid lat and lng query parameters are required' });
    }

    if (!Number.isFinite(radius) || radius <= 0) {
      return res.status(400).json({ message: 'radiusKm must be a positive number' });
    }

    const { reqStart, reqEnd, error: windowError } = parseAvailabilityWindow(start, end);
    if (windowError) {
      return res.status(400).json({ message: windowError });
    }

    const matchQuery = { isActive: true };
    if (vehicleType) {
      matchQuery.vehicleTypes = vehicleType;
    }

    const candidateSpots = await ParkingSpot.aggregate([
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [longitude, latitude] },
          distanceField: 'distanceMeters',
          maxDistance: radius * 1000,
          spherical: true,
          query: matchQuery,
        },
      },
    ]);

    const unblockedSpots = candidateSpots.filter(
      (spot) => !hasBlockedDateOverlap(spot.blockedDates, reqStart, reqEnd)
    );

    if (unblockedSpots.length === 0) {
      return res.status(200).json({ spots: [] });
    }

    const spotIds = unblockedSpots.map((spot) => spot._id);
    const overlappingCounts = await Booking.aggregate([
      {
        $match: {
          spotId: { $in: spotIds },
          status: { $in: ACTIVE_BOOKING_STATUSES },
          startTime: { $lt: reqEnd },
          endTime: { $gt: reqStart },
        },
      },
      {
        $group: {
          _id: '$spotId',
          count: { $sum: 1 },
        },
      },
    ]);

    const bookedMap = new Map(
      overlappingCounts.map((entry) => [entry._id.toString(), entry.count])
    );

    const spotsWithAvailability = unblockedSpots
      .map((spot) => {
        const booked = bookedMap.get(spot._id.toString()) || 0;
        const availableSlots = Math.max(0, spot.totalSlots - booked);
        return {
          ...spot,
          distanceKm: Math.round((spot.distanceMeters / 1000) * 100) / 100,
          availableSlots,
        };
      })
      .filter((spot) => spot.availableSlots > 0);

    await ParkingSpot.populate(spotsWithAvailability, {
      path: 'ownerId',
      select: 'name trustScore isVerified',
    });

    return res.status(200).json({ spots: spotsWithAvailability });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch nearby parking spots' });
  }
};

/**
 * GET /api/spots/:id
 * Get single spot details, live available slot count, and populated reviews.
 */
const getSpotById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid spot ID' });
    }

    const spot = await ParkingSpot.findById(id).populate(
      'ownerId',
      'name trustScore isVerified totalRatings'
    );
    if (!spot) {
      return res.status(404).json({ message: 'Parking spot not found' });
    }

    const { reqStart, reqEnd, error: windowError } = parseAvailabilityWindow(
      req.query.start,
      req.query.end
    );
    if (windowError) {
      return res.status(400).json({ message: windowError });
    }

    let availableSlots = 0;
    if (spot.isActive && !hasBlockedDateOverlap(spot.blockedDates, reqStart, reqEnd)) {
      const overlappingCount = await Booking.countDocuments({
        spotId: spot._id,
        status: { $in: ACTIVE_BOOKING_STATUSES },
        startTime: { $lt: reqEnd },
        endTime: { $gt: reqStart },
      });
      availableSlots = Math.max(0, spot.totalSlots - overlappingCount);
    }

    const reviews = await Review.find({ spotId: spot._id })
      .populate('reviewerId', 'name')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      spot,
      availableSlots,
      reviews,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch parking spot details' });
  }
};

/**
 * POST /api/spots
 * Owner only: create a new parking spot with [lng, lat] GeoJSON coordinates.
 */
const createSpot = async (req, res) => {
  try {
    const {
      title,
      description,
      address,
      photos,
      vehicleTypes,
      hourlyRate,
      totalSlots,
      operatingHours,
      blockedDates,
    } = req.body;

    if (!title || !address || hourlyRate === undefined) {
      return res.status(400).json({
        message: 'title, address, and hourlyRate are required',
      });
    }

    const coordinates = parseCoordinates(req.body);
    if (!coordinates) {
      return res.status(400).json({
        message: 'Valid [longitude, latitude] coordinates are required',
      });
    }

    const spot = await ParkingSpot.create({
      ownerId: req.user._id,
      title,
      description,
      address,
      location: {
        type: 'Point',
        coordinates,
      },
      photos,
      vehicleTypes,
      hourlyRate,
      totalSlots,
      operatingHours,
      blockedDates,
    });

    return res.status(201).json({ spot });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to create parking spot' });
  }
};

/**
 * GET /api/spots/owner/mine
 * Owner only: list spots owned by the authenticated owner.
 */
const getOwnerSpots = async (req, res) => {
  try {
    const spots = await ParkingSpot.find({ ownerId: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json({ spots });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch owner spots' });
  }
};

/**
 * PATCH /api/spots/:id
 * Owner only: update own spot details, pricing, active status, or blockedDates.
 */
const updateSpot = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid spot ID' });
    }

    const spot = await ParkingSpot.findById(id);
    if (!spot) {
      return res.status(404).json({ message: 'Parking spot not found' });
    }

    if (spot.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You are not authorized to update this spot' });
    }

    const updatableFields = [
      'title',
      'description',
      'address',
      'photos',
      'vehicleTypes',
      'hourlyRate',
      'totalSlots',
      'operatingHours',
      'blockedDates',
      'isActive',
    ];

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        spot[field] = req.body[field];
      }
    });

    if (req.body.location || req.body.coordinates || (req.body.lat !== undefined && req.body.lng !== undefined)) {
      const coordinates = parseCoordinates(req.body);
      if (!coordinates) {
        return res.status(400).json({
          message: 'Valid [longitude, latitude] coordinates are required',
        });
      }
      spot.location = { type: 'Point', coordinates };
    }

    await spot.save();
    return res.status(200).json({ spot });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to update parking spot' });
  }
};

module.exports = {
  getNearbySpots,
  getSpotById,
  createSpot,
  getOwnerSpots,
  updateSpot,
};
