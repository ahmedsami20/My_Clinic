import mongoose from 'mongoose'
import { Doctor, Appointment, Rating } from '../models/index.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { config } from '../config/env.js'
import { SPECIALTIES, SLOT_HOLDING_STATUSES } from '../constants.js'

let cache = { at: 0, data: null }

async function compute() {
  const [doctors, perSpecialty, appointments, satisfied] = await Promise.all([
    Doctor.countDocuments({ status: 'active' }),
    Doctor.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$specialty', count: { $sum: 1 } } }]),
    // every appointment that was really booked (cancelled ones are not counted)
    Appointment.countDocuments({ status: mongoose.trusted({ $in: SLOT_HOLDING_STATUSES }) }),
    // patients who gave at least one rating of 4 or 5 stars (each patient counts once)
    Rating.distinct('patient', { rating: mongoose.trusted({ $gte: 4 }) })
  ])

  const bySpecialty = Object.fromEntries(SPECIALTIES.map((s) => [s, 0])) // every specialty is present, even with 0
  for (const row of perSpecialty) if (row._id in bySpecialty) bySpecialty[row._id] = row.count

  return {
    doctors,
    appointments,
    satisfiedPatients: satisfied.length,
    specialties: Object.values(bySpecialty).filter((n) => n > 0).length, // specialties that have at least one doctor
    bySpecialty,
    updatedAt: new Date().toISOString()
  }
}

/** GET /api/stats  (public): the live numbers of the home page. Aggregates only, no personal data. */
export const getStats = asyncHandler(async (req, res) => {
  const ttl = config.statsCacheSeconds * 1000
  if (!cache.data || Date.now() - cache.at >= ttl) cache = { at: Date.now(), data: await compute() }
  res.set('Cache-Control', `public, max-age=${config.statsCacheSeconds}`)
  res.json(cache.data)
})