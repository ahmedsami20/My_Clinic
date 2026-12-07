import { z } from 'zod'

export const ratingSchema = z.object({
  rating: z.coerce.number().int('Rating must be a whole number').min(1, 'From 1 to 5').max(5, 'From 1 to 5'),
  comment: z.string().trim().max(300, 'At most 300 characters').optional()
})