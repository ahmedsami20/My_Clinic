import mongoose from 'mongoose'
import { Appointment, Doctor, Rating } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { generateBookingId } from '../utils/bookingId.js'
import { todayString } from '../utils/dates.js'
import {
  assertBookableDate,
  isSlotTaken,
  fieldError,
  canModifyAppointment,
  canDeleteAppointment
} from '../services/appointmentRules.js'
import { recordIdsByAppointment } from '../services/recordViews.js'
import { notifyAppointment } from '../services/appointmentEmails.js'
import { DOCTOR_STATUS, SLOT_HOLDING_STATUSES, APPOINTMENT_STATUS } from '../constants.js'

const slotTaken = () => new AppError(409, 'SLOT_TAKEN', 'This time slot was just booked')
const isBookingIdClash = (error) =>
  error.code === 11000 && (error.keyPattern?.bookingId || /bookingId/.test(error.message || ''))

/**
 * POST /api/appointments  (patients only)
 * The patient comes from the login token and the doctor details are copied from the database:
 * nothing about them is trusted from the request.
 */
export const createAppointment = asyncHandler(async (req, res) => {
  const body = req.body
  assertBookableDate(body.date)

  // only approved doctors can be booked
  const doctor = await Doctor.findOne({ _id: body.doctorId, status: DOCTOR_STATUS.ACTIVE })
  if (!doctor) throw new AppError(404, 'NOT_FOUND', 'Doctor not found')
  if (!doctor.availableSlots.includes(body.time)) throw fieldError('time', 'This time is not offered by the doctor')

  if (await isSlotTaken(doctor._id, body.date, body.time)) throw slotTaken()

  const data = {
    doctor: doctor._id,
    patient: req.user._id,
    doctorName: doctor.name,
    doctorSpecialty: doctor.specialty,
    doctorLocation: doctor.location,
    doctorImage: doctor.image || '',
    patientName: body.patientName,
    phone: body.phone,
    email: body.email,
    date: body.date,
    time: body.time,
    notes: body.notes || '',
    locale: body.locale || 'ar'
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const appointment = await Appointment.create({ ...data, bookingId: generateBookingId() })
      notifyAppointment(appointment, 'confirmed') // e-mail in the background: the booking never waits for it
      return res.status(201).json(appointment)
    } catch (error) {
      if (isBookingIdClash(error)) continue // astronomically rare: draw another code
      // Two requests passed the check above at the same instant: the unique index lets only one in.
      if (error.code === 11000) throw slotTaken()
      throw error
    }
  }
  throw new AppError(500, 'INTERNAL_ERROR', 'Could not create the booking, try again')
})

/** GET /api/appointments/mine  (patients only): the logged-in patient's own appointments, newest date first */
export const getMyAppointments = asyncHandler(async (req, res) => {
  const list = await Appointment.find({ patient: req.user._id }).sort({ date: -1, time: -1, createdAt: -1 }).limit(500)

  // attach the patient's own rating (or null) so the page can show "rate" or "edit your rating"
  const ratings = await Rating.find({ appointment: mongoose.trusted({ $in: list.map((a) => a._id) }) })
  const byAppointment = new Map(ratings.map((r) => [String(r.appointment), r]))
  // and the id of the medical record written about each visit (null if none), to open it from the page
  const recordIds = await recordIdsByAppointment(list.map((a) => a._id), { patient: req.user._id })
  res.json(
    list.map((a) => {
      const r = byAppointment.get(String(a._id))
      return {
        ...a.toJSON(),
        myRating: r ? { rating: r.rating, comment: r.comment, updatedAt: r.updatedAt } : null,
        recordId: recordIds.get(String(a._id)) ?? null
      }
    })
  )
})

/** GET /api/doctors/:id/booked-slots?date=YYYY-MM-DD  (public): ['09:00', '10:30'] */
export const getBookedSlots = asyncHandler(async (req, res) => {
  const { date } = req.validQuery
  const doctor = await Doctor.exists({ _id: req.params.id, status: DOCTOR_STATUS.ACTIVE })
  if (!doctor) throw new AppError(404, 'NOT_FOUND', 'Doctor not found')

  const times = await Appointment.distinct('time', {
    doctor: req.params.id,
    date,
    status: mongoose.trusted({ $in: SLOT_HOLDING_STATUSES })
  })
  res.json(times.sort())
})

// ---------------------------------------------------------------------------------------------
// Stage 5B
// ---------------------------------------------------------------------------------------------

/** The patient's own appointment, or 404 (someone else's appointment looks exactly like a missing one). */
async function findOwnAppointment(id, patientId) {
  const appointment = await Appointment.findOne({ _id: id, patient: patientId })
  if (!appointment) throw new AppError(404, 'NOT_FOUND', 'Appointment not found')
  return appointment
}

/**
 * PUT /api/appointments/:id  (the patient who owns it)
 * Editable: patientName, phone, email, date, time, notes. Only a confirmed appointment more than 24h away.
 */
export const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await findOwnAppointment(req.params.id, req.user._id)
  if (!canModifyAppointment(appointment)) {
    throw new AppError(409, 'NOT_EDITABLE', 'This appointment can no longer be edited')
  }

  const changes = req.body
  const date = changes.date ?? appointment.date
  const time = changes.time ?? appointment.time

  if (date !== appointment.date || time !== appointment.time) {
    assertBookableDate(date)
    const doctor = await Doctor.findOne({ _id: appointment.doctor, status: DOCTOR_STATUS.ACTIVE })
    if (!doctor) throw new AppError(409, 'NOT_EDITABLE', 'The doctor is no longer available')
    if (!doctor.availableSlots.includes(time)) throw fieldError('time', 'This time is not offered by the doctor')
    // the appointment itself is excluded, otherwise it would clash with its own current slot
    if (await isSlotTaken(appointment.doctor, date, time, appointment._id)) throw slotTaken()
  }

  const moved = date !== appointment.date || time !== appointment.time
  appointment.set(changes) // only whitelisted, validated fields are in the body
  if (moved) {
    appointment.reminderSentAt = undefined // a new day or time needs a new reminder
    appointment.reminderAttempts = 0
  }
  try {
    await appointment.save()
  } catch (error) {
    if (error.code === 11000) throw slotTaken() // lost a simultaneous race for the new slot
    throw error
  }
  if (moved) notifyAppointment(appointment, 'updated')
  res.json(appointment)
})

/** DELETE /api/appointments/:id  (the patient who owns it): the time slot becomes free again */
export const deleteAppointment = asyncHandler(async (req, res) => {
  const appointment = await findOwnAppointment(req.params.id, req.user._id)
  if (!canDeleteAppointment(appointment)) {
    throw new AppError(409, 'NOT_DELETABLE', 'This appointment can no longer be deleted')
  }
  await appointment.deleteOne()
  res.json({ deleted: true })
})

/** The Doctor profile of the logged-in doctor account (null when the account has no profile). */
const profileOf = (user) => Doctor.findOne({ user: user._id }).select('_id')

/** GET /api/appointments/doctor  (doctors only): appointments booked with THIS doctor, newest first */
export const getDoctorAppointments = asyncHandler(async (req, res) => {
  const doctor = await profileOf(req.user)
  if (!doctor) return res.json([])
  const list = await Appointment.find({ doctor: doctor._id }).sort({ date: -1, time: -1 }).limit(1000)
  const recordIds = await recordIdsByAppointment(list.map((a) => a._id), { doctor: doctor._id }) // "open / write the record"
  res.json(list.map((a) => ({ ...a.toJSON(), recordId: recordIds.get(String(a._id)) ?? null })))
})

/**
 * PATCH /api/appointments/:id/status  (the doctor of that appointment)
 * Records the outcome: 'مكتمل' (completed) or 'لم يحضر' (no-show). Only from 'مؤكد', and not before the day.
 */
export const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const doctor = await profileOf(req.user)
  const appointment = doctor && (await Appointment.findOne({ _id: req.params.id, doctor: doctor._id }))
  if (!appointment) throw new AppError(404, 'NOT_FOUND', 'Appointment not found')

  if (appointment.status !== APPOINTMENT_STATUS.CONFIRMED) {
    throw new AppError(409, 'INVALID_TRANSITION', 'Only a confirmed appointment can be updated')
  }
  if (appointment.date > todayString()) {
    throw new AppError(409, 'TOO_EARLY', 'The appointment day has not come yet')
  }

  appointment.status = req.body.status
  await appointment.save()
  res.json(appointment)
})