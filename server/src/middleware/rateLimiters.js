import rateLimit from 'express-rate-limit'
import { config } from '../config/env.js'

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

// Limits uploads of medical files: 60 per logged-in doctor per hour (must run AFTER authenticate).
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  keyGenerator: (req) => String(req.user?._id ?? 'anonymous'),
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany
})

// Password reset: asking for an e-mail (per IP) and using a link (per IP). The numbers are read on every request.
export const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: () => config.forgotIpLimitPerHour,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany
})
export const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: () => config.resetIpLimitPerHour,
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