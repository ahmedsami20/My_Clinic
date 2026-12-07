import mongoose from 'mongoose'
import { MedicalRecord } from '../models/index.js'

const iso = (d) => (d ? new Date(d).toISOString() : null)

export const serializeEntry = (e) => ({
  id: e.id,
  appointmentId: e.appointment ? String(e.appointment) : null,
  visitDate: e.visitDate,
  visitTime: e.visitTime || '',
  note: e.note,
  createdAt: iso(e.createdAt),
  updatedAt: iso(e.updatedAt)
})

// the stored name, the disk path and the uploader are never exposed
export const serializeFile = (f) => ({
  id: f.id,
  entryId: f.entry ? String(f.entry) : null,
  category: f.category,
  originalName: f.originalName,
  mimeType: f.mimeType,
  size: f.size,
  description: f.description,
  createdAt: iso(f.createdAt)
})

const base = (r) => ({
  id: r.id,
  patientId: String(r.patient),
  doctorId: String(r.doctor),
  patientName: r.patientName,
  doctorName: r.doctorName,
  doctorSpecialty: r.doctorSpecialty,
  appointmentId: r.appointment ? String(r.appointment) : null,
  bloodType: r.bloodType,
  chronicDiseases: [...r.chronicDiseases],
  diagnosis: r.diagnosis,
  status: r.status,
  createdAt: iso(r.createdAt),
  updatedAt: iso(r.updatedAt)
})

/** The whole record: summary + every visit + every file (metadata only). */
export const serializeRecord = (r) => ({
  ...base(r),
  entries: r.entries.map(serializeEntry),
  files: r.files.map(serializeFile)
})

/** One line of a list. */
export const serializeSummary = (r) => {
  const dates = r.entries.map((e) => e.visitDate).sort()
  return { ...base(r), entriesCount: r.entries.length, filesCount: r.files.length, lastVisit: dates.at(-1) || null }
}

/**
 * appointmentId -> recordId, so the pages can show "open the medical record" on a completed appointment.
 * `ownerFilter` restricts to the caller's own records ({ patient } or { doctor }).
 */
export async function recordIdsByAppointment(appointmentIds, ownerFilter) {
  if (!appointmentIds.length) return new Map()
  const ids = mongoose.trusted({ $in: appointmentIds }) // our operator, not the client's
  const records = await MedicalRecord.find({ ...ownerFilter, $or: [{ appointment: ids }, { 'entries.appointment': ids }] }).select(
    'appointment entries.appointment'
  )
  const map = new Map()
  for (const r of records) {
    if (r.appointment) map.set(String(r.appointment), r.id)
    for (const e of r.entries) if (e.appointment) map.set(String(e.appointment), r.id)
  }
  return map
}