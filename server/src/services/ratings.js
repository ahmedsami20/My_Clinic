import mongoose from 'mongoose'
import { Doctor, Rating } from '../models/index.js'

/**
 * Recomputes a doctor's average (one decimal) and number of ratings from the ratings themselves.
 * Called after every create / update / delete of a rating, so the numbers can never drift.
 * Two simple queries (a count and a sum) instead of one combined aggregation, so it behaves the same on
 * every MongoDB-compatible database.
 */
export async function recalculateDoctorRating(doctorId) {
  const id = new mongoose.Types.ObjectId(String(doctorId)) // aggregate() does not cast ids by itself

  const [count, [row]] = await Promise.all([
    Rating.countDocuments({ doctor: id }),
    Rating.aggregate([{ $match: { doctor: id } }, { $group: { _id: null, total: { $sum: '$rating' } } }])
  ])

  const average = count > 0 && row ? Math.round((row.total / count) * 10) / 10 : 0
  const rating = Number.isFinite(average) ? average : 0

  await Doctor.updateOne({ _id: id }, { $set: { rating, ratingCount: count } })
  return { rating, ratingCount: count }
}