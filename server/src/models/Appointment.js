import mongoose from 'mongoose'
import {
  APPOINTMENT_STATUS,
  SLOT_HOLDING_STATUSES,
  SLOT_REGEX,
  DATE_REGEX,
  EMAIL_REGEX,
  EG_MOBILE_REGEX
} from '../constants.js'
import { cleanJSON } from './plugins.js'

/**
 * One booking. `doctor` and `patient` are references; the doctor* fields are a snapshot taken at
 * booking time so the patient's history stays readable even if the doctor is edited or removed.
 * The API exposes `doctorId` / `patientId` (see cleanJSON rename) like the Vue app expects.
 */
const appointmentSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // snapshot (set by the server from the Doctor document, never trusted from the client)
    doctorName: { type: String, required: true, maxlength: 100 },
    doctorSpecialty: { type: String, required: true, maxlength: 50 },
    doctorLocation: { type: String, default: '', maxlength: 150 },
    doctorImage: { type: String, default: '', maxlength: 5 * 1024 * 1024 },

    // contact details for this booking (editable by the patient)
    patientName: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    phone: { type: String, required: true, trim: true, match: [EG_MOBILE_REGEX, 'Invalid phone'] },
    email: { type: String, required: true, trim: true, lowercase: true, match: [EMAIL_REGEX, 'Invalid email'] },

    // Same formats as the Vue app: '2026-12-05' and '09:00'
    date: { type: String, required: true, match: [DATE_REGEX, 'Invalid date (YYYY-MM-DD)'] },
    time: { type: String, required: true, match: [SLOT_REGEX, 'Invalid time (09:00)'] },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    locale: { type: String, enum: ['ar', 'en'], default: 'ar' },

    // set by the reminder job (jobs/reminders.js): when the e-mail reminder was claimed, and how many times it was tried
    reminderSentAt: { type: Date },
    reminderAttempts: { type: Number, default: 0 },

    bookingId: { type: String, required: true, unique: true },
    status: { type: String, enum: Object.values(APPOINTMENT_STATUS), default: APPOINTMENT_STATUS.CONFIRMED }
  },
  { timestamps: true }
)

// Two active bookings can never share the same doctor + date + time, even under simultaneous requests.
// Cancelled ones don't count, so a cancelled slot can be booked again. (partial $in needs MongoDB >= 6.0)
appointmentSchema.index(
  { doctor: 1, date: 1, time: 1 },
  { unique: true, partialFilterExpression: { status: { $in: SLOT_HOLDING_STATUSES } } }
)
// "My appointments"
appointmentSchema.index({ patient: 1, date: -1 })

cleanJSON(appointmentSchema, { rename: { doctor: 'doctorId', patient: 'patientId' }, hide: ['reminderSentAt', 'reminderAttempts'] })

export const Appointment = mongoose.model('Appointment', appointmentSchema)