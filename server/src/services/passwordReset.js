import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { User, PasswordReset } from '../models/index.js'
import { config } from '../config/env.js'
import { AppError } from '../utils/AppError.js'
import { hashPassword } from '../utils/password.js'
import { background, sendMail } from './mailer.js'
import { resetPasswordEmail, passwordChangedEmail } from './emailTemplates.js'

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex')
const USED = 'used:' // prefix of the marker that says "this link was used"
const invalidToken = () => new AppError(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid or has expired')

/**
 * Starts a reset for this e-mail. It ALWAYS finishes quietly: whether the e-mail belongs to an account, whether the
 * cooldown applies or whether the sending fails, the caller (and so the person asking) sees the same thing.
 */
export async function requestReset(email, { locale = 'ar' } = {}) {
  const user = await User.findOne({ email })
  if (!user) return // no account: send nothing, say nothing

  const now = Date.now()
  // tidy up: links that expired more than a day ago
  await PasswordReset.deleteMany({ expiresAt: mongoose.trusted({ $lt: new Date(now - 24 * 3600 * 1000) }) })

  // limits per account: one e-mail per cooldown, and a few per hour
  const lastHour = await PasswordReset.find({ user: user._id, createdAt: mongoose.trusted({ $gte: new Date(now - 3600 * 1000) }) }).select('createdAt')
  if (lastHour.length >= config.resetMaxPerHour) return
  const newest = Math.max(0, ...lastHour.map((r) => r.createdAt.getTime()))
  if (now - newest < config.resetCooldownSeconds * 1000) return

  const token = crypto.randomBytes(32).toString('base64url') // 256 random bits: cannot be guessed
  await PasswordReset.create({ user: user._id, tokenHash: sha256(token), expiresAt: new Date(now + config.resetTokenMinutes * 60 * 1000) })

  const link = `${config.clientUrl}/reset-password?token=${token}`
  const message = resetPasswordEmail({ name: user.name, link, minutes: config.resetTokenMinutes, locale })
  await sendMail({ to: user.email, ...message })
}

/**
 * Uses a reset link: sets the new password. The link works once, only while it is the newest one of the account, and
 * only before it expires. Every login session opened before this moment stops working.
 */
export async function consumeReset(token, newPassword) {
  const hash = sha256(token)
  const record = await PasswordReset.findOne({ tokenHash: hash })
  if (!record || record.expiresAt.getTime() < Date.now()) throw invalidToken()
  if (await PasswordReset.exists({ tokenHash: USED + hash })) throw invalidToken() // already used

  // a newer link exists: this one was cancelled by asking again
  const newer = await PasswordReset.exists({ user: record.user, createdAt: mongoose.trusted({ $gt: record.createdAt }) })
  if (newer) throw invalidToken()

  // CLAIM it: insert a "used" marker whose tokenHash is unique. Of several simultaneous uses of the same link only the
  // first insert succeeds (the unique index decides), so a link can never change the password twice. This does not
  // depend on how atomic an update is on a given database.
  try {
    await PasswordReset.create({ user: record.user, tokenHash: USED + hash, expiresAt: record.expiresAt, usedAt: new Date() })
  } catch (error) {
    if (error.code === 11000) throw invalidToken()
    throw error
  }

  try {
    const user = await User.findById(record.user)
    if (!user) throw invalidToken()
    user.passwordHash = await hashPassword(newPassword)
    user.passwordChangedAt = new Date()
    await user.save()
    await PasswordReset.deleteMany({ user: user._id })
    // tell the owner (a security notice); a failure here must not undo the change
    background(sendMail({ to: user.email, ...passwordChangedEmail({ name: user.name, locale: 'ar' }) }))
    return user
  } catch (error) {
    await PasswordReset.deleteOne({ tokenHash: USED + hash }) // release the claim: let the person try again
    throw error
  }
}