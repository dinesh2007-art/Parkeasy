const express = require('express');
const { createReview, createReport } = require('../controllers/review.controller');
const auth = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/role');
const { createRateLimiter, rejectHoneypot } = require('../middleware/rateLimit');

const router = express.Router();
const submissionLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many submissions. Please wait before trying again.',
});

router.post('/', auth, authorizeRoles('driver'), submissionLimiter, rejectHoneypot, createReview);
router.post('/reports', auth, submissionLimiter, rejectHoneypot, createReport);

module.exports = router;

