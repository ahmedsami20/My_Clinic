import { z } from 'zod'
import { SPECIALTIES, SLOT_REGEX, EMAIL_REGEX, CONTACT_PHONE_REGEX } from '../constants.js'

const specialty = z.enum(SPECIALTIES, { errorMap: () => ({ message: 'Invalid specialty' }) })

// Fields an admin may write. `rating`, `user` (account link) and ids are NOT here: Zod drops them.
// An empty string clears an optional field (e.g. image: '' removes the picture).
const fields = {
  name: z.string().trim().min(3, 'At least 3 characters').max(100),
  nameEn: z.string().trim().max(100),
  specialty,
  location: z.string().trim().max(150), // clinic / hospital
  locationEn: z.string().trim().max(150),
  yearsExperience: z.coerce.number().int().min(0).max(60),
  price: z.coerce.number().min(1, 'Must be at least 1').max(100000),
  availableSlots: z
    .array(z.string().trim().regex(SLOT_REGEX, 'Invalid time (use 09:00)'))
    .min(1, 'At least one slot')
    .max(24)
    .refine((slots) => new Set(slots).size === slots.length, 'Duplicate time slot'),
  phone: z.string().trim().refine((v) => v === '' || CONTACT_PHONE_REGEX.test(v), 'Invalid phone'),
  email: z.string().trim().toLowerCase().refine((v) => v === '' || EMAIL_REGEX.test(v), 'Invalid email'),
  licenseNumber: z.string().trim().max(50),
  image: z.string().trim().max(5 * 1024 * 1024).refine(
    (v) =>
      v === '' ||
    /^https?:\/\//i.test(v) ||
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(v),
    'Image must be a valid URL or Base64 image'
  ),
  status: z.enum(['active', 'pending'])
}

// Create: name, specialty and price are required; everything else has a default.
// (A doctor created without `status` is 'pending'; the admin form sends 'active'.)
export const createDoctorSchema = z.object(fields).partial().required({ name: true, specialty: true, price: true })

// Update: any subset of the fields (the Vue admin page sends them all).
export const updateDoctorSchema = z.object(fields).partial()

// GET /doctors?specialty=قلب&q=ahmed   (all=true is checked by the route, admin only)
export const listQuerySchema = z.object({
  specialty: specialty.optional(),
  q: z.string().trim().max(50).optional(),
  all: z.enum(['true', 'false']).optional()
})