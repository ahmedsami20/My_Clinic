import mongoose from 'mongoose'
import {
  BLOOD_TYPES,
  RECORD_STATUS,
  FILE_CATEGORIES,
  DATE_REGEX,
  SLOT_REGEX
} from '../constants.js'

/**
 * A patient's CASE FILE with one doctor.
 *  - the summary: blood type, chronic diseases, diagnosis, status
 *  - `entries`: the visits / follow-ups (each with its date and time)
 *  - `files`: attachments (prescription, lab, X-ray, other). Only their metadata is here: the bytes live on
 *    the server disk, in a private folder (see services/recordFiles.js).
 * Only the patient and the treating doctor can read it (see services/recordAccess.js).
 * The doctor / patient names are copied here so the record stays readable if the doctor is later removed.
 */
const entrySchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' }, // the visit this entry is about (if any)
    visitDate: { type: String, required: true, match: [DATE_REGEX, 'Invalid date'] },
    visitTime: { type: String, match: [SLOT_REGEX, 'Invalid time'] },
    note: { type: String, trim: true, maxlength: 2000, default: '' }
  },
  { timestamps: true } // createdAt = when it was written, updatedAt = last edit
)

const fileSchema = new mongoose.Schema(
  {
    entry: { type: mongoose.Schema.Types.ObjectId }, // which visit it belongs to (optional)
    category: { type: String, enum: FILE_CATEGORIES, required: true },
    originalName: { type: String, required: true, maxlength: 120 }, // only for display; never used in a path
    mimeType: { type: String, required: true }, // detected from the file content, not from the client
    extension: { type: String, required: true, enum: ['jpg', 'png', 'webp', 'pdf'] },
    size: { type: Number, required: true, min: 1 },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true }
)

const recordSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    // the appointment the record was created from: at most ONE record per appointment (unique index)
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', unique: true, sparse: true },

    patientName: { type: String, required: true, maxlength: 100 },
    doctorName: { type: String, required: true, maxlength: 100 },
    doctorSpecialty: { type: String, required: true, maxlength: 50 },

    bloodType: { type: String, enum: BLOOD_TYPES, default: 'unknown' },
    chronicDiseases: {
      type: [{ type: String, trim: true, maxlength: 80 }],
      validate: { validator: (list) => list.length <= 20, message: 'At most 20 chronic diseases' }
    },
    diagnosis: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: Object.values(RECORD_STATUS), default: RECORD_STATUS.OPEN },

    entries: [entrySchema],
    files: [fileSchema]
  },
  { timestamps: true }
)

recordSchema.index({ patient: 1, updatedAt: -1 }) // "my records"
recordSchema.index({ doctor: 1, patient: 1, updatedAt: -1 }) // the doctor's list / one patient's records

export const MedicalRecord = mongoose.model('MedicalRecord', recordSchema)