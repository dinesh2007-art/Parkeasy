const mongoose = require('mongoose');
const User = require('../models/User');
const ParkingSpot = require('../models/ParkingSpot');
const Booking = require('../models/Booking');
const Report = require('../models/Report');
const { ACTIVE_BOOKING_STATUSES } = require('../utils/availability');

const ALLOWED_REPORT_STATUSES = ['open', 'investigating', 'resolved', 'dismissed'];

/**
 * GET /api/admin/stats
 * Admin only: total users, spots, active bookings, and open reports.
 */
const getStats = async (req, res) => {
  try {
    const [totalUsers, totalSpots, activeBookings, openReports] = await Promise.all([
      User.countDocuments(),
      ParkingSpot.countDocuments(),
      Booking.countDocuments({ status: { $in: ACTIVE_BOOKING_STATUSES } }),
      Report.countDocuments({ status: 'open' }),
    ]);

    return res.status(200).json({
      stats: {
        totalUsers,
        totalSpots,
        activeBookings,
        openReports,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch admin statistics' });
  }
};

/**
 * GET /api/admin/users
 * Admin only: list all users excluding password hashes.
 */
const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
    return res.status(200).json({ users });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch users' });
  }
};

/**
 * PATCH /api/admin/users/:id/verify
 * Admin only: verify (or toggle) a user account.
 */
const verifyUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }

    const user = await User.findById(id).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isVerified =
      typeof req.body?.isVerified === 'boolean' ? req.body.isVerified : true;
    await user.save();

    return res.status(200).json({ user });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to verify user' });
  }
};

/**
 * GET /api/admin/spots
 * Admin only: list all parking spots with owner info.
 */
const getSpots = async (req, res) => {
  try {
    const spots = await ParkingSpot.find()
      .populate('ownerId', 'name email phone isVerified trustScore')
      .sort({ createdAt: -1 });
    return res.status(200).json({ spots });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch parking spots' });
  }
};

/**
 * PATCH /api/admin/spots/:id/verify
 * Admin only: verify (or toggle) a parking spot listing.
 */
const verifySpot = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid spot ID' });
    }

    const spot = await ParkingSpot.findById(id);
    if (!spot) {
      return res.status(404).json({ message: 'Parking spot not found' });
    }

    spot.isVerified =
      typeof req.body?.isVerified === 'boolean' ? req.body.isVerified : true;
    await spot.save();

    return res.status(200).json({ spot });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to verify parking spot' });
  }
};

/**
 * GET /api/admin/reports
 * Admin only: list all reports with reporter, spot, and booking context.
 */
const getReports = async (req, res) => {
  try {
    const reports = await Report.find()
      .populate('reporterId', 'name email role')
      .populate('spotId', 'title address')
      .populate('bookingId', 'vehicleNumber status qrCodeToken')
      .sort({ createdAt: -1 });
    return res.status(200).json({ reports });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch reports' });
  }
};

/**
 * PATCH /api/admin/reports/:id
 * Admin only: update report status and adminNotes.
 */
const updateReport = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid report ID' });
    }

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    const { status, adminNotes } = req.body;
    if (status !== undefined) {
      if (!ALLOWED_REPORT_STATUSES.includes(status)) {
        return res.status(400).json({
          message: `Invalid status. Allowed values: ${ALLOWED_REPORT_STATUSES.join(', ')}`,
        });
      }
      report.status = status;
    }

    if (adminNotes !== undefined) {
      report.adminNotes = adminNotes;
    }

    await report.save();
    return res.status(200).json({ report });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update report' });
  }
};

module.exports = {
  getStats,
  getUsers,
  verifyUser,
  getSpots,
  verifySpot,
  getReports,
  updateReport,
};

