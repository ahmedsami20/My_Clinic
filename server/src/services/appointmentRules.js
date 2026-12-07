import mongoose from 'mongoose'
import { Appointment } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { todayString, nowTimeString, addDays } from '../utils/dates.js'
import { SLOT_HOLDING_STATUSES, APPOINTMENT_STATUS } from '../constants.js'

export const MAX_DAYS_AHEAD = 365

/** 400 in the same shape as a schema error, so the form can show the message under the right field. */
export const fieldError = (field, message) => new AppError(400, 'VALIDATION_ERROR', 'Invalid data', { [field]: message })

/** A booking must be for a day after today (Egypt time) and at most a year ahead. */
export function assertBookableDate(date, time) {
  const today = todayString()

  if (date < today) {
    throw fieldError('date', 'Date must be in the future')
  }

  if (date > addDays(today, MAX_DAYS_AHEAD)) {
    throw fieldError('date', 'Date is too far ahead')
  }

  /*if (date === today) {
    const now = new Date()
    const [hours, minutes] = time.split(':').map(Number)

    const appointmentTime = new Date(now)
    appointmentTime.setHours(hours, minutes, 0, 0)

    if (appointmentTime <= now) {
      throw fieldError('time', 'Appointment time must be in the future')
    }
  }*/

  // If the appointment is today, its time must not have passed.
  if (date === today && time <= nowTimeString()) {
    throw fieldError('time', 'Appointment time must be in the future')
  }
}

/**
 * Is this doctor + date + time already held by an active appointment? (cancelled ones free the slot)
 * `trusted`: the operator is ours, not the client's (see sanitizeFilter in config/db.js).
 */
export async function isSlotTaken(doctorId, date, time, excludeId) {
  const filter = { doctor: doctorId, date, time, status: mongoose.trusted({ $in: SLOT_HOLDING_STATUSES }) }
  if (excludeId) filter._id = mongoose.trusted({ $ne: excludeId })
  return Boolean(await Appointment.exists(filter))
}

/**
 * Hours from now until the start of the appointment's day. This is the SAME formula the Vue app uses
 * (new Date('YYYY-MM-DD') is midnight UTC) so a button shown in the page is never refused here.
 */
export const hoursUntilDay = (date) => (Date.parse(`${date}T00:00:00Z`) - Date.now()) / 36e5

/** A patient may edit only a CONFIRMED appointment that is more than 24 hours away. */
export const canModifyAppointment = (appointment) =>
  appointment.status === APPOINTMENT_STATUS.CONFIRMED && hoursUntilDay(appointment.date) > 24

/** ...and delete the same ones, plus cancelled ones (clean-up). Completed / no-show stay as medical history. */
export const canDeleteAppointment = (appointment) =>
  canModifyAppointment(appointment) || appointment.status === APPOINTMENT_STATUS.CANCELLED