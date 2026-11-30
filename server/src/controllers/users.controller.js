import { User, Doctor } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { buildAuthUser } from '../utils/serializeUser.js'

/**
 * PUT /api/users/me : the profile form. Only name, phone, email (and, for doctors, specialty and
 * address = clinic/hospital) can change. Role and password can never be changed here.
 * A doctor's changes are mirrored to the public Doctor profile.
 */
export const updateMe = asyncHandler(async (req, res) => {
  const user = req.user
  const { name, phone, email, specialty, address } = req.body

  const doctor = user.role === 'doctor' ? await Doctor.findOne({ user: user._id }) : null

  // Clear answer before writing anything (the unique index below still guards against a simultaneous race)
  if (email !== undefined && email !== user.email) {
    const owner = await User.findOne({ email }).select('_id')
    if (owner) throw new AppError(409, 'EMAIL_EXISTS', 'This email is already registered')
  }

  if (name !== undefined) user.name = name
  if (phone !== undefined) user.phone = phone
  if (email !== undefined) user.email = email

  if (doctor) {
    // Keep the English name / location in step only when they were just a copy of the Arabic one
    if (name !== undefined) {
      if (doctor.nameEn === doctor.name) doctor.nameEn = name
      doctor.name = name
    }
    if (address !== undefined) {
      if (doctor.locationEn === doctor.location) doctor.locationEn = address
      doctor.location = address
    }
    if (specialty !== undefined) doctor.specialty = specialty
    if (phone !== undefined) doctor.phone = phone
    if (email !== undefined) doctor.email = email
  }

  // Validate both before saving either, so a failure never leaves them half-updated.
  await user.validate()
  if (doctor) await doctor.validate()

  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, 'EMAIL_EXISTS', 'This email is already registered')
    throw error
  }
  if (doctor) await doctor.save()

  res.json(await buildAuthUser(user))
})