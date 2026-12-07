import { Appointment, Doctor, Rating } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { recalculateDoctorRating } from '../services/ratings.js'
import { APPOINTMENT_STATUS } from '../constants.js'

const notRateable = (message) => new AppError(409, 'NOT_RATEABLE', message)

/** The patient's own appointment, or 404 (someone else's looks the same as a missing one). */
async function ownAppointment(id, patientId) {
  const appointment = await Appointment.findOne({ _id: id, patient: patientId })
  if (!appointment) throw new AppError(404, 'NOT_FOUND', 'Appointment not found')
  return appointment
}

/**
 * PUT /api/appointments/:id/rating   { rating: 1-5, comment?: string }   (the patient who owns it)
 * Creates the rating, or updates it if the patient already rated this appointment.
 * Only a COMPLETED appointment can be rated (the doctor marked the visit as done).
 */
export const rateAppointment = asyncHandler(async (req, res) => {
  const appointment = await ownAppointment(req.params.id, req.user._id)
  if (appointment.status !== APPOINTMENT_STATUS.COMPLETED) {
    throw notRateable('Only a completed appointment can be rated')
  }
  if (!(await Doctor.exists({ _id: appointment.doctor }))) throw notRateable('The doctor is no longer available')

  const { rating, comment } = req.body
  const save = () =>
    Rating.findOneAndUpdate(
      { appointment: appointment._id },
      { $set: { rating, comment: comment ?? '', doctor: appointment.doctor, patient: req.user._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    )

  let saved
  try {
    saved = await save()
  } catch (error) {
    if (error.code !== 11000) throw error
    saved = await save() // two simultaneous first ratings: the second one now updates the first
  }

  const summary = await recalculateDoctorRating(appointment.doctor)
  res.json({ ...saved.toJSON(), doctorRating: summary })
})

/** DELETE /api/appointments/:id/rating  (the patient who owns it) */
export const deleteRating = asyncHandler(async (req, res) => {
  const appointment = await ownAppointment(req.params.id, req.user._id)
  const removed = await Rating.findOneAndDelete({ appointment: appointment._id })
  if (!removed) throw new AppError(404, 'NOT_FOUND', 'No rating to delete')

  const summary = await recalculateDoctorRating(appointment.doctor)
  res.json({ deleted: true, doctorRating: summary })
})