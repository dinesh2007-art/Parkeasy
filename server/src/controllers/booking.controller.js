const crypto = require('crypto');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const ParkingSpot = require('../models/ParkingSpot');
const {
  ACTIVE_BOOKING_STATUSES,
  hasBlockedDateOverlap,
} = require('../utils/availability');

// Per-spot promise queue used as an atomic lock when MongoDB runs standalone (no replica set)
const spotLocks = new Map();

const withSpotLock = async (spotId, fn) => {
  const key = spotId.toString();
  const prev = spotLocks.get(key) || Promise.resolve();
  let release;
  const next = new Promise((resolve) => {
    release = resolve;
  });
  spotLocks.set(key, prev.then(() => next));

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (spotLocks.get(key) === next) {
      spotLocks.delete(key);
    }
  }
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isTransactionUnsupportedError = (error) => {
  return (
    error?.code === 20 ||
    /Transaction numbers are only allowed on a replica set/i.test(error?.message || '')
  );
};

/**
 * Core reservation logic shared by transactional and lock+rollback paths.
 */
const executeReservation = async ({ spotId, driverId, vehicleNumber, start, end, session = null }) => {
  const spotQuery = ParkingSpot.findById(spotId);
  if (session) spotQuery.session(session);
  const spot = await spotQuery;

  if (!spot) {
    throw new HttpError(404, 'Parking spot not found');
  }
  if (!spot.isActive) {
    throw new HttpError(400, 'Parking spot is currently inactive');
  }
  if (spot.ownerId.toString() === driverId.toString()) {
    throw new HttpError(400, 'Owners cannot book their own parking spot');
  }
  if (hasBlockedDateOverlap(spot.blockedDates, start, end)) {
    throw new HttpError(400, 'Parking spot is blocked on the requested date');
  }

  const overlapFilter = {
    spotId: spot._id,
    status: { $in: ACTIVE_BOOKING_STATUSES },
    startTime: { $lt: end },
    endTime: { $gt: start },
  };

  const countQuery = Booking.countDocuments(overlapFilter);
  if (session) countQuery.session(session);
  const overlappingCount = await countQuery;

  if (overlappingCount >= spot.totalSlots) {
    throw new HttpError(409, 'No slots available for the selected time window');
  }

  const hours = Math.ceil((end.getTime() - start.getTime()) / 3600000);
  const totalAmount = hours * spot.hourlyRate;
  const qrCodeToken = crypto.randomBytes(8).toString('hex').toUpperCase();

  const payload = {
    spotId: spot._id,
    driverId,
    ownerId: spot.ownerId,
    vehicleNumber: String(vehicleNumber).trim().toUpperCase(),
    startTime: start,
    endTime: end,
    totalAmount,
    status: 'confirmed',
    qrCodeToken,
  };

  if (session) {
    const [created] = await Booking.create([payload], { session });
    return created;
  }

  const created = await Booking.create(payload);

  // Post-insert capacity verification with rollback in case of concurrent multi-process writes
  const postCount = await Booking.countDocuments(overlapFilter);
  if (postCount > spot.totalSlots) {
    await Booking.findByIdAndDelete(created._id);
    throw new HttpError(409, 'No slots available for the selected time window');
  }

  return created;
};

/**
 * POST /api/bookings
 * Driver only: atomically check slot capacity, calculate amount, generate QR pass, and book.
 */
const createBooking = async (req, res) => {
  try {
    const { spotId, vehicleNumber, startTime, endTime } = req.body;

    if (!spotId || !vehicleNumber || !startTime || !endTime) {
      return res.status(400).json({
        message: 'spotId, vehicleNumber, startTime, and endTime are required',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(spotId)) {
      return res.status(400).json({ message: 'Invalid spotId' });
    }

    if (!String(vehicleNumber).trim()) {
      return res.status(400).json({ message: 'vehicleNumber cannot be empty' });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ message: 'Invalid startTime or endTime' });
    }
    if (start >= end) {
      return res.status(400).json({ message: 'endTime must be after startTime' });
    }
    if (start.getTime() < Date.now() - 5 * 60 * 1000) {
      return res.status(400).json({ message: 'startTime cannot be in the past' });
    }

    let booking;
    const session = await mongoose.startSession();
    try {
      session.startTransaction();
      booking = await executeReservation({
        spotId,
        driverId: req.user._id,
        vehicleNumber,
        start,
        end,
        session,
      });
      await session.commitTransaction();
    } catch (txError) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      if (!isTransactionUnsupportedError(txError)) {
        throw txError;
      }
      // Fallback for standalone MongoDB instances without replica-set transaction support
      booking = await withSpotLock(spotId, () =>
        executeReservation({
          spotId,
          driverId: req.user._id,
          vehicleNumber,
          start,
          end,
        })
      );
    } finally {
      await session.endSession();
    }

    return res.status(201).json({ booking });
  } catch (error) {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ message: error.message });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Failed to create booking' });
  }
};

/**
 * Flag any checked-in bookings whose endTime has passed as 'overstay'.
 */
const flagOverstayBookings = async (filter) => {
  await Booking.updateMany(
    {
      ...filter,
      status: 'checked_in',
      endTime: { $lt: new Date() },
    },
    { $set: { status: 'overstay' } }
  );
};

/**
 * GET /api/bookings/driver
 * Driver only: list driver's bookings populated with spot details.
 */
const getDriverBookings = async (req, res) => {
  try {
    await flagOverstayBookings({ driverId: req.user._id });

    const bookings = await Booking.find({ driverId: req.user._id })
      .populate('spotId', 'title address location hourlyRate photos vehicleTypes')
      .populate('ownerId', 'name phone trustScore')
      .sort({ createdAt: -1 });

    return res.status(200).json({ bookings });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch driver bookings' });
  }
};

/**
 * GET /api/bookings/owner
 * Owner only: list bookings and entry logs across all spots owned by the user.
 */
const getOwnerBookings = async (req, res) => {
  try {
    await flagOverstayBookings({ ownerId: req.user._id });

    const bookings = await Booking.find({ ownerId: req.user._id })
      .populate('spotId', 'title address hourlyRate')
      .populate('driverId', 'name email phone trustScore')
      .sort({ createdAt: -1 });

    return res.status(200).json({ bookings });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch owner bookings' });
  }
};

/**
 * POST /api/bookings/verify-qr
 * Owner only: verify qrCodeToken for checkin or checkout and update entryLog/status.
 */
const verifyQrPass = async (req, res) => {
  try {
    const { qrCodeToken, action } = req.body;

    if (!qrCodeToken || !['checkin', 'checkout'].includes(action)) {
      return res.status(400).json({
        message: "qrCodeToken and valid action ('checkin' or 'checkout') are required",
      });
    }

    const booking = await Booking.findOne({
      qrCodeToken: String(qrCodeToken).trim().toUpperCase(),
    });

    if (!booking) {
      return res.status(404).json({ message: 'Invalid QR code token: booking not found' });
    }

    if (booking.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: 'You are not authorized to verify passes for this parking spot',
      });
    }

    if (action === 'checkin') {
      if (booking.status !== 'confirmed') {
        return res.status(400).json({
          message: `Cannot check in booking with status '${booking.status}'`,
        });
      }
      booking.status = 'checked_in';
      booking.entryLog = {
        ...booking.entryLog,
        checkedInAt: new Date(),
      };
    } else {
      if (!['checked_in', 'overstay'].includes(booking.status)) {
        return res.status(400).json({
          message: `Cannot check out booking with status '${booking.status}'`,
        });
      }
      booking.status = 'completed';
      booking.entryLog = {
        ...booking.entryLog,
        checkedOutAt: new Date(),
      };
    }

    await booking.save();
    await booking.populate([
      { path: 'spotId', select: 'title address' },
      { path: 'driverId', select: 'name phone' },
    ]);

    return res.status(200).json({ booking });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to verify QR pass' });
  }
};

/**
 * PATCH /api/bookings/:id/cancel
 * Driver or Owner: cancel a confirmed booking.
 */
const cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid booking ID' });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const userId = req.user._id.toString();
    const isParticipant =
      booking.driverId.toString() === userId || booking.ownerId.toString() === userId;

    if (!isParticipant) {
      return res.status(403).json({ message: 'You are not authorized to cancel this booking' });
    }

    if (booking.status !== 'confirmed') {
      return res.status(400).json({
        message: 'Only confirmed bookings can be cancelled',
      });
    }

    booking.status = 'cancelled';
    await booking.save();

    return res.status(200).json({ booking });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to cancel booking' });
  }
};

module.exports = {
  createBooking,
  getDriverBookings,
  getOwnerBookings,
  verifyQrPass,
  cancelBooking,
};

