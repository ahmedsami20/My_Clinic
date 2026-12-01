import { randomBytes } from 'node:crypto'

/** Short code the patient can quote, e.g. 'A3F9C21B07'. Random, not guessable from a counter. */
export const generateBookingId = () => randomBytes(5).toString('hex').toUpperCase()