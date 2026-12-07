import mongoose from 'mongoose'
import { User } from '../models/index.js'
import { verifyToken } from '../utils/token.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'

/**
 * Requires `Authorization: Bearer <token>`. The user is loaded from the database on every request, so a
 * deleted account is rejected immediately and the role is always the current one (never trusted from the token).
 */
export const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'UNAUTHORIZED', 'Login required')

  let payload
  try {
    payload = verifyToken(token)
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired token')
  }
  if (!mongoose.isValidObjectId(payload.sub)) throw new AppError(401, 'UNAUTHORIZED', 'Invalid token')

  const user = await User.findById(payload.sub)
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Account no longer exists')

  // the password was changed (reset) after this token was issued: the session is over
  if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
    throw new AppError(401, 'UNAUTHORIZED', 'Session ended, please log in again')
  }

  req.user = user
  next()
})

/** After authenticate: requireRole('admin') or requireRole('patient', 'doctor'). */
export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role) ? next() : next(new AppError(403, 'FORBIDDEN', 'You are not allowed to do this'))