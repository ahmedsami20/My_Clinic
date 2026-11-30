import { z } from 'zod'
import { SPECIALTIES, EMAIL_REGEX, EG_MOBILE_REGEX } from '../constants.js'

// Zod removes keys that are not declared, so a client can never sneak in fields like `role: 'admin'`
// or `status: 'active'` (mass-assignment protection).

const name = z.string().trim().min(3, 'At least 3 characters').max(100)
const email = z.string().trim().toLowerCase().max(254).regex(EMAIL_REGEX, 'Invalid email')
const phone = z.string().trim().regex(EG_MOBILE_REGEX, 'Invalid phone')
const specialty = z.enum(SPECIALTIES, { errorMap: () => ({ message: 'Invalid specialty' }) })

// bcrypt only uses the first 72 BYTES, so longer passwords would be silently cut: refuse them.
const password = z
  .string()
  .min(8, 'At least 8 characters')
  .refine((p) => Buffer.byteLength(p, 'utf8') <= 72, 'Password is too long (max 72 bytes)')

const patientFields = { name, email, phone, password }

export const registerSchema = z.discriminatedUnion('role', [
  z.object({ role: z.literal('patient'), ...patientFields }),
  z.object({
    role: z.literal('doctor'),
    ...patientFields,
    specialty,
    licenseNumber: z.string().trim().min(3, 'Required').max(50),
    yearsExperience: z.coerce.number().int().min(0).max(60),
    price: z.coerce.number().min(1).max(100000)
  })
])

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Required').max(200) // no strength rules at login
})

// Fields the profile form may change. Role, password and id are not here on purpose.
export const updateMeSchema = z.object({
  name: name.optional(),
  phone: phone.optional(),
  email: email.optional(),
  specialty: specialty.optional(), // doctors only (ignored for other roles)
  address: z.string().trim().max(150).optional() // doctors only: clinic / hospital
})