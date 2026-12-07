/**
 * Appointments service (talks to the backend).
 *
 * Patient:
 *   createAppointment(data)         POST   /appointments
 *   getMyAppointments()             GET    /appointments/mine
 *   updateAppointment(id, updates)  PUT    /appointments/:id
 *   deleteAppointment(id)           DELETE /appointments/:id
 * Public:
 *   getBookedSlots(doctorId, date)  GET    /doctors/:id/booked-slots?date=
 * Rating (after a completed visit):
 *   rateAppointment(id, { rating, comment })  PUT    /appointments/:id/rating
 *   deleteRating(id)                          DELETE /appointments/:id/rating
 * Doctor (dashboard):
 *   getDoctorAppointments()              GET   /appointments/doctor
 *   updateAppointmentStatus(id, status)  PATCH /appointments/:id/status   ('مكتمل' | 'لم يحضر')
 *
 * Error codes the pages handle: SLOT_TAKEN, NOT_EDITABLE, NOT_DELETABLE, NOT_FOUND,
 * INVALID_TRANSITION, TOO_EARLY, VALIDATION_ERROR (+ details), UNAUTHORIZED, FORBIDDEN.
 */
import { apiRequest } from './api'
import img1 from '@/assets/images/1.jpg'

const CANCELLED = 'ملغي'
const CONFIRMED = 'مؤكد'

/** Appointments of doctors without a picture show the bundled one. */
const normalize = (a) => ({ ...a, doctorImage: a.doctorImage || img1 })

/** Same rule the server enforces: a confirmed appointment more than 24h away (counted from the start of its day, UTC). */
export function canModify(appointment) {
  const hours = (new Date(appointment.date) - new Date()) / (1000 * 60 * 60)
  return appointment.status === CONFIRMED && hours > 24
}
export const canDelete = (appointment) => canModify(appointment) || appointment.status === CANCELLED

export const getBookedSlots = (doctorId, date) =>
  apiRequest(`/doctors/${encodeURIComponent(doctorId)}/booked-slots?date=${encodeURIComponent(date)}`)

/** Only what the server needs. The patient comes from the login token; the doctor's details from the database. */
export async function createAppointment(data) {
  const body = {
    doctorId: data.doctorId,
    patientName: data.patientName,
    phone: data.phone,
    email: data.email,
    date: data.date,
    time: data.time,
    notes: data.notes,
    locale: data.locale
  }
  return normalize(await apiRequest('/appointments', { method: 'POST', body }))
}

export async function getMyAppointments() {
  return (await apiRequest('/appointments/mine')).map(normalize)
}

export async function updateAppointment(id, updates) {
  const { patientName, phone, email, date, time, notes } = updates
  const body = { patientName, phone, email, date, time, notes }
  return normalize(await apiRequest(`/appointments/${encodeURIComponent(id)}`, { method: 'PUT', body }))
}

/** The patient rates the doctor after a completed visit (PUT creates or updates; one rating per appointment). */
export const rateAppointment = (id, { rating, comment }) =>
  apiRequest(`/appointments/${encodeURIComponent(id)}/rating`, { method: 'PUT', body: { rating, comment } })

export const deleteRating = (id) => apiRequest(`/appointments/${encodeURIComponent(id)}/rating`, { method: 'DELETE' })

export const deleteAppointment = (id) => apiRequest(`/appointments/${encodeURIComponent(id)}`, { method: 'DELETE' })

export async function getDoctorAppointments() {
  return (await apiRequest('/appointments/doctor')).map(normalize)
}

export async function updateAppointmentStatus(id, status) {
  return normalize(
    await apiRequest(`/appointments/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } })
  )
}