/** Loads .env and validates it once, so the app fails fast with a clear message. */
import 'dotenv/config'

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
  // Appointment dates are plain 'YYYY-MM-DD' strings in this timezone (Egypt)
  timezone: process.env.APP_TIMEZONE || 'Africa/Cairo',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  geminiKey: process.env.GEMINI_API_KEY || '',
  chatModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  // never allowed in production: a client could inject fake doctors into the prompt
  allowClientDoctors: process.env.ALLOW_CLIENT_DOCTORS === 'true' && !isProd
}