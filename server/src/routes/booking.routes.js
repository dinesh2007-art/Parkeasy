const express = require('express');
const {
  createBooking,
  getDriverBookings,
  getOwnerBookings,
  verifyQrPass,
  cancelBooking,
} = require('../controllers/booking.controller');
const auth = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const { createRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const bookingWriteLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 40,
  message: 'Too many booking actions. Please wait before trying again.',
});

router.post('/', auth, authorizeRoles('driver'), bookingWriteLimiter, createBooking);
router.get('/driver', auth, authorizeRoles('driver'), getDriverBookings);
router.get('/owner', auth, authorizeRoles('owner'), getOwnerBookings);
router.post('/verify-qr', auth, authorizeRoles('owner'), bookingWriteLimiter, verifyQrPass);
router.patch('/:id/cancel', auth, authorizeRoles('driver', 'owner'), bookingWriteLimiter, cancelBooking);

module.exports = router;

