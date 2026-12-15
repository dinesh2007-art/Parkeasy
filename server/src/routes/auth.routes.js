const express = require('express');
const { register, login, getMe } = require('../controllers/auth.controller');
const auth = require('../middleware/auth');
const { createRateLimiter, rejectHoneypot } = require('../middleware/rateLimit');

const router = express.Router();
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please try again in a few minutes.',
});

router.post('/register', authLimiter, rejectHoneypot, register);
router.post('/login', authLimiter, login);
router.get('/me', auth, getMe);

module.exports = router;

