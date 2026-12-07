import { z } from 'zod'
import { BLOOD_TYPES, RECORD_STATUS, FILE_CATEGORIES, DATE_REGEX } from '../constants.js'
import { isRealDate } from '../utils/dates.js'

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id')
const date = z.string().trim().regex(DATE_REGEX, 'Invalid date (YYYY-MM-DD)').refine(isRealDate, 'Invalid date')
const bloodType = z.enum(BLOOD_TYPES, { errorMap: () => ({ message: 'Invalid blood type' }) })
const status = z.enum(Object.values(RECORD_STATUS), { errorMap: () => ({ message: 'Invalid status' }) })
const category = z.enum(FILE_CATEGORIES, { errorMap: () => ({ message: 'Invalid category' }) })
const diagnosis = z.string().trim().min(3, 'At least 3 characters').max(1000, 'At most 1000 characters')

// up to 20 chronic diseases, each up to 80 characters; blanks and repeats are dropped
const chronicDiseases = z
  .array(z.string().trim().max(80, 'At most 80 characters'))
  .max(20, 'At most 20')
  .transform((list) => [...new Set(list.filter(Boolean))])

// Zod drops every field not listed: a client can never set patient, doctor, names, files or ids.
export const createRecordSchema = z.object({
  appointmentId: objectId,
  diagnosis,
  bloodType: bloodType.optional(),
  chronicDiseases: chronicDiseases.optional(),
  note: z.string().trim().max(2000).optional() // notes of the first visit
})

export const updateRecordSchema = z.object({ diagnosis, bloodType, chronicDiseases, status }).partial()

export const createEntrySchema = z.object({
  note: z.string().trim().min(1, 'Required').max(2000),
  appointmentId: objectId.optional(), // the follow-up visit this is about
  visitDate: date.optional() // for a follow-up with no appointment (e.g. a phone call)
})

export const updateEntrySchema = z.object({ note: z.string().trim().min(1, 'Required').max(2000), visitDate: date }).partial()

export const recordListQuerySchema = z.object({ patientId: objectId.optional() })

// the text fields that arrive together with an uploaded file
export const uploadFieldsSchema = z.object({
  category,
  description: z.string().trim().max(200, 'At most 200 characters').optional(),
  entryId: objectId.optional()
})

export const updateFileSchema = z
  .object({
    category,
    description: z.string().trim().max(200),
    entryId: z.union([objectId, z.literal('')]) // '' = not attached to a particular visit
  })
  .partial()