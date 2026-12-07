import mongoose from 'mongoose'
import {
  SPECIALTIES,
  DOCTOR_STATUS,
  DEFAULT_SLOTS,
  SLOT_REGEX,
  EMAIL_REGEX,
  CONTACT_PHONE_REGEX
} from '../constants.js'
import { cleanJSON } from './plugins.js'

/**
 * Public profile of a doctor, as shown to patients and managed by the admin.
 * `user` links it to the doctor's login account; doctors added by the admin have no account (yet).
 * `location` is the clinic / hospital (there is no city search).
 */
const doctorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },

    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    nameEn: { type: String, trim: true, maxlength: 100, default: '' },
    specialty: { type: String, required: true, enum: SPECIALTIES },

    location: { type: String, trim: true, maxlength: 150, default: '' },
    locationEn: { type: String, trim: true, maxlength: 150, default: '' },

    yearsExperience: { type: Number, min: 0, max: 60, default: 0 },
    price: { type: Number, required: true, min: 1, max: 100000 },
    // Both are COMPUTED from the patients' ratings (see services/ratings.js), never typed by hand.
    rating: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },

    availableSlots: {
      type: [String],
      default: DEFAULT_SLOTS,
      validate: [
        {
          validator: (slots) => slots.length > 0 && slots.length <= 24,
          message: 'Between 1 and 24 slots are required'
        },
        { validator: (slots) => slots.every((s) => SLOT_REGEX.test(s)), message: 'Invalid time slot (use 09:00)' },
        { validator: (slots) => new Set(slots).size === slots.length, message: 'Duplicate time slot' }
      ]
    },

    phone: { type: String, trim: true, default: '', validate: { validator: (v) => !v || CONTACT_PHONE_REGEX.test(v), message: 'Invalid phone' } },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      validate: { validator: (v) => !v || EMAIL_REGEX.test(v), message: 'Invalid email' }
    },
    licenseNumber: { type: String, trim: true, maxlength: 50, default: '' }, // shown to the admin only
    image: {
      type: String,
      trim: true,
      maxlength: 5 * 1024 * 1024,
      validate: {
        validator: (v) => {
          if (!v) return true
          
          return (
            /^https?:\/\//i.test(v) ||
            /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(v)
          )
        },
        message: 'Image must be an http(s) URL or a valid Base64 image'
      }
    },

    // New self-registered doctors are 'pending' until the admin approves them.
    status: { type: String, enum: Object.values(DOCTOR_STATUS), default: DOCTOR_STATUS.PENDING }
  },
  { timestamps: true }
)

// The public listing filters by status (and often specialty)
doctorSchema.index({ status: 1, specialty: 1 })

// What public endpoints may return (no license number, no account link, no internal status).
export const PUBLIC_DOCTOR_FIELDS = 'name nameEn specialty location locationEn yearsExperience price rating ratingCount availableSlots phone email image status'

cleanJSON(doctorSchema, { rename: { user: 'userId' } })

export const Doctor = mongoose.model('Doctor', doctorSchema)