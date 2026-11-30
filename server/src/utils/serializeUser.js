import { Doctor } from '../models/index.js'

/**
 * The user object the Vue app stores after login. For a doctor it also carries the profile fields
 * the dashboard shows (specialty, address = clinic/hospital...), plus:
 *   doctorId     : id of the Doctor profile (appointments reference this, not the user id)
 *   doctorStatus : 'pending' until the admin approves the doctor
 */
export async function buildAuthUser(user) {
  const json = user.toJSON() // no passwordHash, id instead of _id
  if (user.role !== 'doctor') return json

  const doctor = await Doctor.findOne({ user: user._id })
  if (!doctor) return json

  return {
    ...json,
    doctorId: doctor.id,
    doctorStatus: doctor.status,
    specialty: doctor.specialty,
    licenseNumber: doctor.licenseNumber,
    yearsExperience: doctor.yearsExperience,
    price: doctor.price,
    address: doctor.location
  }
}