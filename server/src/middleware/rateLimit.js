const buckets = new Map();

/**
 * In-memory sliding-window rate limiter by client IP to mitigate brute-force and spam requests.
 */
const createRateLimiter = ({ windowMs = 60_000, max = 30, message = 'Too many requests. Please wait a moment and try again.' } = {}) => {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.baseUrl || ''}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    const existing = buckets.get(key) || [];
    const recent = existing.filter((ts) => now - ts < windowMs);

    if (recent.length >= max) {
      const retryAfterSec = Math.ceil((windowMs - (now - recent[0])) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSec)));
      return res.status(429).json({ message });
    }

    recent.push(now);
    buckets.set(key, recent);
    return next();
  };
};

/**
 * Reject automated form submissions that populate hidden honeypot fields.
 */
const rejectHoneypot = (req, res, next) => {
  if (req.body && (req.body.website || req.body._hp)) {
    return res.status(400).json({ message: 'Automated submission rejected.' });
  }
  return next();
};

module.exports = {
  createRateLimiter,
  rejectHoneypot,
};
