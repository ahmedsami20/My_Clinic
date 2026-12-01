import { z } from 'zod'
import { SLOT_REGEX, DATE_REGEX, EMAIL_REGEX, EG_MOBILE_REGEX, APPOINTMENT_STATUS } from '../constants.js'
import { isRealDate } from '../utils/dates.js'

const date = z.string().trim().regex(DATE_REGEX, 'Invalid date (YYYY-MM-DD)').refine(isRealDate, 'Invalid date')
const time = z.string().trim().regex(SLOT_REGEX, 'Invalid time (use 09:00)')

// Zod drops every field not listed here. In particular the doctor snapshot (name, specialty, image, ...),
// `patientId`, `status` and `bookingId` sent by a client are ignored: the server sets them.
export const createAppointmentSchema = z.object({
  doctorId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid doctor'),
  patientName: z.string().trim().min(3, 'At least 3 characters').max(100),
  phone: z.string().trim().regex(EG_MOBILE_REGEX, 'Invalid phone'),
  email: z.string().trim().toLowerCase().regex(EMAIL_REGEX, 'Invalid email'),
  date,
  time,
  notes: z.string().trim().max(500).optional(),
  locale: z.enum(['ar', 'en']).optional()
})

// GET /doctors/:id/booked-slots?date=2026-12-05
export const slotsQuerySchema = z.object({ date })

// PUT /appointments/:id : only what the "edit appointment" form changes (the doctor cannot be changed).
export const updateAppointmentSchema = z
  .object({
    patientName: z.string().trim().min(3, 'At least 3 characters').max(100),
    phone: z.string().trim().regex(EG_MOBILE_REGEX, 'Invalid phone'),
    email: z.string().trim().toLowerCase().regex(EMAIL_REGEX, 'Invalid email'),
    date,
    time,
    notes: z.string().trim().max(500)
  })
  .partial()

// PATCH /appointments/:id/status : what a doctor can record after the visit
export const statusSchema = z.object({
  status: z.enum([APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.NO_SHOW], {
    errorMap: () => ({ message: 'Status must be completed or no-show' })
  })
})