import { MedicalRecord, Doctor, Appointment } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { todayString, nowTimeString } from '../utils/dates.js'
import { fieldError } from '../services/appointmentRules.js'
import { removeFile, removeRecordFolder } from '../services/recordFiles.js'
import { serializeRecord, serializeSummary } from '../services/recordViews.js'
import { APPOINTMENT_STATUS } from '../constants.js'

const notFound = (what = 'Record') => new AppError(404, 'NOT_FOUND', `${what} not found`)
const notCompleted = () => new AppError(409, 'NOT_COMPLETED', 'The visit must be marked completed first')
const alreadyHasRecord = (recordId) => new AppError(409, 'RECORD_EXISTS', 'This visit already has a medical record', { recordId })

/** The Doctor profile of the logged-in doctor account. */
async function doctorProfileOf(user) {
  const doctor = await Doctor.findOne({ user: user._id })
  if (!doctor) throw new AppError(403, 'FORBIDDEN', 'No doctor profile for this account')
  return doctor
}

/** Is this appointment already used by a record (as its origin or as a follow-up entry)? Returns that record's id. */
async function recordUsing(appointmentId) {
  const hit = await MedicalRecord.findOne({ $or: [{ appointment: appointmentId }, { 'entries.appointment': appointmentId }] }).select('_id')
  return hit ? hit.id : null
}

// ---------------------------------------------------------------- lists
/** GET /api/records/mine  (patient): my records, most recently updated first */
export const listMine = asyncHandler(async (req, res) => {
  const list = await MedicalRecord.find({ patient: req.user._id }).sort({ updatedAt: -1 }).limit(500)
  res.json(list.map(serializeSummary))
})

/** GET /api/records/doctor[?patientId=]  (doctor): the records of MY patients */
export const listForDoctor = asyncHandler(async (req, res) => {
  const doctor = await doctorProfileOf(req.user)
  const filter = { doctor: doctor._id }
  if (req.validQuery.patientId) filter.patient = req.validQuery.patientId
  const list = await MedicalRecord.find(filter).sort({ updatedAt: -1 }).limit(500)
  res.json(list.map(serializeSummary))
})

/** GET /api/records/:id  (patient or treating doctor) */
export const getRecord = (req, res) => res.json(serializeRecord(req.record))

// ---------------------------------------------------------------- create / edit / delete the record
/**
 * POST /api/records  (doctors only)
 * Creates the case file from one of MY appointments, which must be completed. The patient comes from the appointment,
 * the doctor from the login: nothing about who is who is taken from the request.
 */
export const createRecord = asyncHandler(async (req, res) => {
  const doctor = await doctorProfileOf(req.user)
  const { appointmentId, diagnosis, bloodType, chronicDiseases, note } = req.body

  const appointment = await Appointment.findOne({ _id: appointmentId, doctor: doctor._id })
  if (!appointment) throw notFound('Appointment')
  if (appointment.status !== APPOINTMENT_STATUS.COMPLETED) throw notCompleted()

  const existing = await recordUsing(appointment._id)
  if (existing) throw alreadyHasRecord(existing)

  try {
    const record = await MedicalRecord.create({
      patient: appointment.patient,
      doctor: doctor._id,
      appointment: appointment._id,
      patientName: appointment.patientName,
      doctorName: doctor.name,
      doctorSpecialty: doctor.specialty,
      bloodType: bloodType ?? 'unknown',
      chronicDiseases: chronicDiseases ?? [],
      diagnosis,
      entries: [{ appointment: appointment._id, visitDate: appointment.date, visitTime: appointment.time, note: note ?? '' }]
    })
    res.status(201).json(serializeRecord(record))
  } catch (error) {
    if (error.code === 11000) throw alreadyHasRecord(await recordUsing(appointment._id)) // two clicks at once
    throw error
  }
})

/** PUT /api/records/:id  (treating doctor): diagnosis summary, blood type, chronic diseases, case status */
export const updateRecord = asyncHandler(async (req, res) => {
  req.record.set(req.body) // only whitelisted, validated fields
  await req.record.save()
  res.json(serializeRecord(req.record))
})

/** DELETE /api/records/:id  (treating doctor): the record and all its files */
export const deleteRecord = asyncHandler(async (req, res) => {
  const id = req.record.id
  await req.record.deleteOne() // database first: a leftover file is harmless, a record without files is not
  await removeRecordFolder(id).catch(() => {})
  res.json({ deleted: true })
})

// ---------------------------------------------------------------- visits / follow-ups
/**
 * POST /api/records/:id/entries  (treating doctor): a follow-up.
 * With appointmentId it is that (completed) follow-up appointment of the same patient; without it, a note dated now.
 */
export const addEntry = asyncHandler(async (req, res) => {
  const record = req.record
  const { note, appointmentId, visitDate } = req.body
  let entry

  if (appointmentId) {
    const appointment = await Appointment.findOne({ _id: appointmentId, doctor: record.doctor, patient: record.patient })
    if (!appointment) throw notFound('Appointment')
    if (appointment.status !== APPOINTMENT_STATUS.COMPLETED) throw notCompleted()
    const used = await recordUsing(appointment._id)
    if (used) throw alreadyHasRecord(used)
    entry = { appointment: appointment._id, visitDate: appointment.date, visitTime: appointment.time, note }
  } else {
    const date = visitDate ?? todayString()
    if (date > todayString()) throw fieldError('visitDate', 'The visit date cannot be in the future')
    entry = { visitDate: date, visitTime: nowTimeString(), note }
  }

  record.entries.push(entry)
  await record.save()
  res.status(201).json(serializeRecord(record))
})

/** PUT /api/records/:id/entries/:entryId  (treating doctor): edit a visit's note (and the date of an unlinked one) */
export const updateEntry = asyncHandler(async (req, res) => {
  const entry = req.record.entries.id(req.params.entryId)
  if (!entry) throw notFound('Visit')

  const { note, visitDate } = req.body
  if (visitDate !== undefined) {
    if (entry.appointment) throw fieldError('visitDate', 'The date of a visit linked to an appointment cannot be changed')
    if (visitDate > todayString()) throw fieldError('visitDate', 'The visit date cannot be in the future')
    entry.visitDate = visitDate
  }
  if (note !== undefined) entry.note = note

  await req.record.save()
  res.json(serializeRecord(req.record))
})

/**
 * DELETE /api/records/:id/entries/:entryId  (treating doctor): removes the visit and the files attached to it.
 * The first visit (the one the record was created from) cannot be removed alone: delete the whole record instead.
 */
export const deleteEntry = asyncHandler(async (req, res) => {
  const record = req.record
  const entry = record.entries.id(req.params.entryId)
  if (!entry) throw notFound('Visit')
  if (entry.appointment && record.appointment && entry.appointment.equals(record.appointment)) {
    throw new AppError(409, 'CANNOT_DELETE_FIRST_VISIT', 'Delete the whole record instead of its first visit')
  }

  // The arrays are rewritten without the removed items (works on every MongoDB-compatible database)
  const entryId = entry._id
  const doomed = record.files.filter((f) => f.entry && f.entry.equals(entryId))
  record.entries = record.entries.filter((e) => !e._id.equals(entryId))
  record.files = record.files.filter((f) => !(f.entry && f.entry.equals(entryId)))
  await record.save()
  await Promise.all(doomed.map((f) => removeFile(record.id, f.id, f.extension).catch(() => {})))
  res.json(serializeRecord(record))
})