import rateLimit from 'express-rate-limit'

const tooMany = (req, res) => res.status(429).json({ code: 'RATE_LIMITED', message: 'Too many attempts, try again later' })

// Slows down password guessing: 10 FAILED logins per IP every 15 minutes (successful logins don't count).
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany
})

// Limits booking spam: 30 booking requests per logged-in user per hour (must run AFTER authenticate).
export const bookingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => String(req.user?._id ?? 'anonymous'),
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany
})

// Limits fake-account creation: 10 registrations per IP per hour.
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany
})