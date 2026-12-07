import { Doctor } from '../models/index.js'
import { config } from '../config/env.js'
import { background, sendMail } from './mailer.js'
import { appointmentEmail } from './emailTemplates.js'

/** Sends one appointment e-mail to the contact address of the booking. Rejects if SMTP fails. */
export async function sendAppointmentEmail(appointment, kind) {
  const doctor = await Doctor.findById(appointment.doctor).select('nameEn location locationEn').lean() // may be gone: that is fine
  const message = appointmentEmail({ kind, appointment, doctor, locale: appointment.locale })
  return sendMail({ to: appointment.email, ...message })
}

/** Confirmation / change notice, sent in the background so the booking itself never waits for (or fails because of) e-mail. */
export function notifyAppointment(appointment, kind) {
  if (!config.bookingEmails) return Promise.resolve()
  return background(sendAppointmentEmail(appointment, kind))
}