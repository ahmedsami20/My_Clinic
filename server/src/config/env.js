/** Loads .env and validates it once, so the app fails fast with a clear message. */
import 'dotenv/config'
import path from 'node:path'

const env = process.env.NODE_ENV || 'development'
const isProd = env === 'production'

const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((key) => !process.env[key])
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')} (see .env.example)`)
  process.exit(1)
}
// A short secret makes the login tokens guessable: refuse to start.
if (process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters. Generate one with:\n  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"')
  process.exit(1)
}

export const config = {
  env,
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  // ---- e-mail through Brevo SMTP (password reset, booking confirmation and reminder) ----
  // Without SMTP_USER + SMTP_PASS + EMAIL_FROM nothing is sent (the app keeps working; see services/mailer.js).
  smtp: {
    host: process.env.SMTP_HOST || 'smtp-relay.brevo.com',
    port: Number(process.env.SMTP_PORT) || 587, // 587 = STARTTLS (465 = SSL)
    user: process.env.SMTP_USER || '', // the "SMTP login" shown by Brevo (NOT the From address)
    pass: process.env.SMTP_PASS || '' // an SMTP key (NOT an API key)
  },
  emailFrom: process.env.EMAIL_FROM || '', // a sender verified in Brevo, e.g. My Clinic <no-reply@yourdomain.com>
  // where the pages live: used to build the links inside the e-mails
  clientUrl: (process.env.CLIENT_URL || (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0]).trim().replace(/\/+$/, ''),

  // password reset
  resetTokenMinutes: Number(process.env.RESET_TOKEN_MINUTES) || 30, // how long a reset link works
  resetCooldownSeconds: Number(process.env.RESET_COOLDOWN_SECONDS ?? 60), // at most one e-mail per minute per account
  resetMaxPerHour: Number(process.env.RESET_MAX_PER_HOUR) || 5, // ... and 5 per hour per account
  forgotIpLimitPerHour: Number(process.env.FORGOT_IP_LIMIT_PER_HOUR) || 5, // requests per IP per hour
  resetIpLimitPerHour: Number(process.env.RESET_IP_LIMIT_PER_HOUR) || 10,

  // booking e-mails
  bookingEmails: process.env.EMAIL_BOOKING_NOTICES !== 'false', // confirmation when booking / editing
  remindersEnabled: process.env.REMINDERS_ENABLED !== 'false', // e-mail reminder the day before
  reminderFromHour: Number(process.env.REMINDER_FROM_HOUR ?? 9), // reminders go out between these hours (Egypt time)
  reminderToHour: Number(process.env.REMINDER_TO_HOUR ?? 21),
  reminderIntervalMinutes: Number(process.env.REMINDER_INTERVAL_MINUTES) || 10,

  // Medical record attachments live on the server disk, OUTSIDE any folder that is served to the web.
  uploadDir: path.resolve(process.env.UPLOAD_DIR || 'storage'),
  maxUploadBytes: (Number(process.env.MAX_UPLOAD_MB) || 10) * 1024 * 1024,
  maxRecordFiles: Number(process.env.MAX_RECORD_FILES) || 50,
  // seconds the public home-page numbers are cached (0 = always fresh, used by the tests)
  statsCacheSeconds: Number(process.env.STATS_CACHE_SECONDS ?? 15),
  // Appointment dates are plain 'YYYY-MM-DD' strings in this timezone (Egypt)
  timezone: process.env.APP_TIMEZONE || 'Africa/Cairo',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  geminiKey: process.env.GEMINI_API_KEY || '',
  chatModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  chatFallbackModel: process.env.CHAT_FALLBACK_MODEL || 'gemini-3.5-flash-lite',
  // never allowed in production: a client could inject fake doctors into the prompt
  allowClientDoctors: process.env.ALLOW_CLIENT_DOCTORS === 'true' && !isProd
}