/**
 * Appointments service (patient side).
 *
 * Contract (identical for mock and real backend):
 *   createAppointment(data)         POST /appointments                       patient only; patientId comes from the JWT, never from the body
 *   getMyAppointments()             GET  /appointments/mine                  patient only
 *   getBookedSlots(doctorId, date)  GET  /doctors/:id/booked-slots?date=     public => ['09:00', ...]
 *
 *   updateAppointment(id, updates)  PUT    /appointments/:id                 patient only, own appointment only
 *   deleteAppointment(id)           DELETE /appointments/:id                 patient only, own appointment only
 *
 * Editable fields: patientName, phone, email, date, time, notes (the doctor cannot be changed).
 * Rules: edit => confirmed appointment more than 24h away. Delete => same, or an already cancelled one.
 *
 * Error codes: UNAUTHORIZED (401), FORBIDDEN (403), NOT_FOUND (404), SLOT_TAKEN (409),
 *              NOT_EDITABLE (409), NOT_DELETABLE (409).
 */
import { apiRequest, USE_MOCK } from './api'
import { authState } from '@/stores/auth'

const KEY = 'appointments' // same key the doctor dashboard already reads
const CANCELLED = 'ملغي'
const CONFIRMED = 'مؤكد'

/** Confirmed and more than 24h away (same rule the page used before). */
export function canModify(appointment) {
  const hours = (new Date(appointment.date) - new Date()) / (1000 * 60 * 60)
  return appointment.status === CONFIRMED && hours > 24
}
export const canDelete = (appointment) => canModify(appointment) || appointment.status === CANCELLED

const delay = (ms) => new Promise((r) => setTimeout(r, ms))
const fail = (code) => Object.assign(new Error(code), { code })

const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}
const writeAll = (list) => localStorage.setItem(KEY, JSON.stringify(list))

/** Mock version of what the server does with the JWT. */
function requirePatient() {
  const user = authState.user
  if (!authState.token || !user) throw fail('UNAUTHORIZED')
  if (user.role !== 'patient') throw fail('FORBIDDEN')
  return user
}

export async function getBookedSlots(doctorId, date) {
  if (!USE_MOCK) return apiRequest(`/doctors/${doctorId}/booked-slots?date=${encodeURIComponent(date)}`)
  return readAll()
    .filter((a) => String(a.doctorId) === String(doctorId) && a.date === date && a.status !== CANCELLED)
    .map((a) => a.time)
}

export async function createAppointment(data) {
  if (!USE_MOCK) return apiRequest('/appointments', { method: 'POST', body: data })

  await delay(800)
  const user = requirePatient()
  const list = readAll()

  const taken = list.some(
    (a) => String(a.doctorId) === String(data.doctorId) && a.date === data.date && a.time === data.time && a.status !== CANCELLED
  )
  if (taken) throw fail('SLOT_TAKEN')

  const appointment = {
    ...data,
    id: Date.now(),
    bookingId: Math.random().toString(36).slice(2, 11).toUpperCase(),
    patientId: user.id, // set by the "server", ignores anything sent by the client
    status: CONFIRMED,
    createdAt: new Date().toISOString()
  }
  list.push(appointment)
  writeAll(list)
  return appointment
}

export async function getMyAppointments() {
  if (!USE_MOCK) return apiRequest('/appointments/mine')

  const user = requirePatient()
  // Older bookings made before accounts existed have no patientId: match them by email.
  return readAll().filter((a) => (a.patientId != null ? a.patientId === user.id : a.email === user.email))
}

// ---------- step 4: edit / delete ----------
const EDITABLE = ['patientName', 'phone', 'email', 'date', 'time', 'notes']

/** Finds the appointment only if it belongs to the logged-in patient (the server does this with the JWT). */
function findOwn(list, id, user) {
  const i = list.findIndex((a) => String(a.id) === String(id))
  if (i === -1) throw fail('NOT_FOUND')
  const a = list[i]
  const own = a.patientId != null ? a.patientId === user.id : a.email === user.email
  if (!own) throw fail('NOT_FOUND') // do not reveal that it exists
  return i
}

export async function updateAppointment(id, updates) {
  if (!USE_MOCK) return apiRequest(`/appointments/${id}`, { method: 'PUT', body: updates })

  await delay(600)
  const user = requirePatient()
  const list = readAll()
  const i = findOwn(list, id, user)
  const current = list[i]
  if (!canModify(current)) throw fail('NOT_EDITABLE')

  // whitelist: nothing else (doctor, status, patientId...) can be changed from here
  const safe = {}
  for (const key of EDITABLE) if (key in updates) safe[key] = updates[key]
  const next = { ...current, ...safe }

  const moved = next.date !== current.date || next.time !== current.time
  if (moved) {
    const taken = list.some(
      (a, idx) =>
        idx !== i &&
        String(a.doctorId) === String(next.doctorId) &&
        a.date === next.date &&
        a.time === next.time &&
        a.status !== CANCELLED
    )
    if (taken) throw fail('SLOT_TAKEN')
  }

  list[i] = { ...next, updatedAt: new Date().toISOString() }
  writeAll(list)
  return list[i]
}

export async function deleteAppointment(id) {
  if (!USE_MOCK) return apiRequest(`/appointments/${id}`, { method: 'DELETE' })

  await delay(500)
  const user = requirePatient()
  const list = readAll()
  const i = findOwn(list, id, user)
  if (!canDelete(list[i])) throw fail('NOT_DELETABLE')

  list.splice(i, 1) // the time slot becomes free again
  writeAll(list)
  return { deleted: true }
}