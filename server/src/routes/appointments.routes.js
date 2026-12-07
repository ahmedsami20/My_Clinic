import { Router } from 'express'
import {
  createAppointment,
  getMyAppointments,
  updateAppointment,
  deleteAppointment,
  getDoctorAppointments,
  updateAppointmentStatus
} from '../controllers/appointments.controller.js'
import { authenticate, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { validObjectId } from '../middleware/objectId.js'
import { bookingLimiter } from '../middleware/rateLimiters.js'
import { rateAppointment, deleteRating } from '../controllers/ratings.controller.js'
import { ratingSchema } from '../validators/ratings.js'
import { createAppointmentSchema, updateAppointmentSchema, statusSchema } from '../validators/appointments.js'

const router = Router()
const patientOnly = [authenticate, requireRole('patient')]
const doctorOnly = [authenticate, requireRole('doctor')]

// patient
router.post('/', ...patientOnly, bookingLimiter, validate(createAppointmentSchema), createAppointment)
router.get('/mine', ...patientOnly, getMyAppointments)
router.put('/:id', validObjectId(), ...patientOnly, validate(updateAppointmentSchema), updateAppointment)
router.delete('/:id', validObjectId(), ...patientOnly, deleteAppointment)

// patient rates the doctor after a completed visit (one rating per appointment; PUT creates or updates it)
router.put('/:id/rating', validObjectId(), ...patientOnly, bookingLimiter, validate(ratingSchema), rateAppointment)
router.delete('/:id/rating', validObjectId(), ...patientOnly, deleteRating)

// doctor (dashboard)
router.get('/doctor', ...doctorOnly, getDoctorAppointments)
router.patch('/:id/status', validObjectId(), ...doctorOnly, validate(statusSchema), updateAppointmentStatus)

export default router