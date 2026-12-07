import { MedicalRecord, Doctor } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const notFound = () => new AppError(404, 'NOT_FOUND', 'Record not found')

/**
 * THE privacy rule for medical records: only the PATIENT it belongs to and the TREATING doctor can open it.
 * Everybody else (other patients, other doctors, the admin) gets 404, exactly as if the record did not exist.
 * Sets req.record, req.recordRole ('patient' | 'doctor') and, for the doctor, req.doctorProfile.
 */
export const loadRecord = asyncHandler(async (req, res, next) => {
  const record = await MedicalRecord.findById(req.params.id)
  if (!record) throw notFound()

  const user = req.user
  if (user.role === 'patient' && record.patient.equals(user._id)) {
    req.record = record
    req.recordRole = 'patient'
    return next()
  }
  if (user.role === 'doctor') {
    const doctor = await Doctor.findOne({ user: user._id }).select('_id')
    if (doctor && record.doctor.equals(doctor._id)) {
      req.record = record
      req.recordRole = 'doctor'
      req.doctorProfile = doctor
      return next()
    }
  }
  throw notFound()
})

/** After loadRecord: writing is for the treating doctor only (the patient can read but not change). */
export const treatingDoctorOnly = (req, res, next) =>
  req.recordRole === 'doctor' ? next() : next(new AppError(403, 'FORBIDDEN', 'Only the treating doctor can change the record'))