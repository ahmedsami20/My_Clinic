import mongoose from 'mongoose'
import { ROLES, EMAIL_REGEX, EG_MOBILE_REGEX } from '../constants.js'
import { cleanJSON } from './plugins.js'

/**
 * Login account (patient, doctor or admin).
 * A doctor's public profile (specialty, clinic, price, slots...) lives in the Doctor model.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true, // unique index: two accounts can never share an email
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [EMAIL_REGEX, 'Invalid email']
    },
    phone: { type: String, required: true, trim: true, match: [EG_MOBILE_REGEX, 'Invalid phone'] },
    // bcrypt hash only. `select: false` => never returned unless a query asks for it explicitly (login).
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'patient', index: true },
    // set when the password is reset: login tokens issued BEFORE this moment stop working (see middleware/auth.js)
    passwordChangedAt: { type: Date }
  },
  { timestamps: true }
)

cleanJSON(userSchema, { hide: ['passwordHash', 'passwordChangedAt'] })

export const User = mongoose.model('User', userSchema)