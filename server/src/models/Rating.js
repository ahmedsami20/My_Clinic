import mongoose from 'mongoose'
import { cleanJSON } from './plugins.js'

/**
 * A patient's rating of a doctor after a COMPLETED appointment. One rating per appointment (unique index):
 * rating again = update the same document. The doctor's average is recomputed from this collection.
 */
const ratingSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number from 1 to 5' }
    },
    comment: { type: String, trim: true, maxlength: 300, default: '' }
  },
  { timestamps: true }
)

cleanJSON(ratingSchema, { rename: { appointment: 'appointmentId', doctor: 'doctorId', patient: 'patientId' } })

export const Rating = mongoose.model('Rating', ratingSchema)