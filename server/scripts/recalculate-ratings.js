/**
 * Recomputes every doctor's rating and ratingCount from the ratings collection.
 * Run it ONCE after installing the ratings feature: it replaces the sample ratings (4.8, 4.9 ...) that came
 * with the demo doctors by the real ones (0 / no ratings until patients rate).
 *
 *   npm run ratings:recalc
 */
import { config } from '../src/config/env.js'
import { connectDB, disconnectDB } from '../src/config/db.js'
import { Doctor } from '../src/models/index.js'
import { recalculateDoctorRating } from '../src/services/ratings.js'

try {
  await connectDB()
  const doctors = await Doctor.find().select('_id')
  for (const d of doctors) await recalculateDoctorRating(d._id)
  console.log(`Ratings recalculated for ${doctors.length} doctors.`)
} catch (error) {
  console.error('Failed:', config.isProd ? error.name : error)
  process.exitCode = 1
} finally {
  await disconnectDB()
}