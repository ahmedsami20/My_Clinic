import { User, Doctor } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { hashPassword, verifyPassword, verifyAgainstDummy } from '../utils/password.js'
import { signToken } from '../utils/token.js'
import { buildAuthUser } from '../utils/serializeUser.js'
import { DOCTOR_STATUS } from '../constants.js'
import { requestReset, consumeReset } from '../services/passwordReset.js'
import { background } from '../services/mailer.js'

/** POST /api/auth/register  (req.body already validated and cleaned) */
export const register = asyncHandler(async (req, res) => {
  const data = req.body
  const passwordHash = await hashPassword(data.password)

  let user
  try {
    user = await User.create({ name: data.name, email: data.email, phone: data.phone, passwordHash, role: data.role })
  } catch (error) {
    // the unique index on email also protects against two simultaneous registrations
    if (error.code === 11000) throw new AppError(409, 'EMAIL_EXISTS', 'This email is already registered')
    throw error
  }

  if (data.role === 'doctor') {
    try {
      // The public profile stays 'pending' until the admin approves it.
      await Doctor.create({
        user: user._id,
        name: data.name,
        specialty: data.specialty,
        licenseNumber: data.licenseNumber,
        yearsExperience: data.yearsExperience,
        price: data.price,
        phone: data.phone,
        email: data.email,
        status: DOCTOR_STATUS.PENDING
      })
    } catch (error) {
      await User.deleteOne({ _id: user._id }) // no account without its profile
      throw error
    }
  }

  res.status(201).json({ token: signToken(user), user: await buildAuthUser(user) })
})

/** POST /api/auth/login */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body

  const user = await User.findOne({ email }).select('+passwordHash')
  let valid = false
  if (user) valid = await verifyPassword(password, user.passwordHash)
  else await verifyAgainstDummy(password) // same cost either way

  // Same answer for "unknown email" and "wrong password": do not reveal which emails exist.
  if (!valid) throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password')

  res.json({ token: signToken(user), user: await buildAuthUser(user) })
})

/** GET /api/auth/me  (the current user, e.g. to refresh the session on page load) */
export const me = asyncHandler(async (req, res) => {
  res.json(await buildAuthUser(req.user))
})

/**
 * POST /api/auth/forgot-password  { email, locale? }
 * The answer is ALWAYS the same and comes at once, whether or not the e-mail belongs to an account, so nobody can use
 * this page to find out who is registered. The real work (and the e-mail) happens in the background.
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  background(requestReset(req.body.email, { locale: req.body.locale }))
  res.json({ ok: true })
})

/** POST /api/auth/reset-password  { token, password }: sets the new password. The person then logs in again. */
export const resetPassword = asyncHandler(async (req, res) => {
  await consumeReset(req.body.token, req.body.password)
  res.json({ ok: true })
})