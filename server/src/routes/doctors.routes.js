
import { Router } from 'express'
import {
  listDoctors,
  getDoctor,
  getMyDoctorProfile,
  createDoctor,
  updateDoctor,
  deleteDoctor
} from '../controllers/doctors.controller.js'

import { authenticate, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { validObjectId } from '../middleware/objectId.js'
import { getBookedSlots } from '../controllers/appointments.controller.js'
import { slotsQuerySchema } from '../validators/appointments.js'
import { createDoctorSchema, updateDoctorSchema, listQuerySchema } from '../validators/doctors.js'

const router = Router()
const adminOnly = [authenticate, requireRole('admin')]

const chain = (list) => (req, res, next) => {
  let i = 0
  const step = (err) => {
    if (err) return next(err)
    const fn = list[i++]
    return fn ? fn(req, res, step) : next()
  }
  step()
}

const adminIfAll = (req, res, next) =>
  req.query.all === 'true' ? chain(adminOnly)(req, res, next) : next()

// Doctor's own profile — must be before /:id
router.get('/me', authenticate, requireRole('doctor'), getMyDoctorProfile)

router.get('/', adminIfAll, validate(listQuerySchema, 'query'), listDoctors)

// Public doctor routes
router.get('/:id/booked-slots', validObjectId(), validate(slotsQuerySchema, 'query'), getBookedSlots)
router.get('/:id', validObjectId(), getDoctor)

router.post('/', ...adminOnly, validate(createDoctorSchema), createDoctor)
router.put('/:id', validObjectId(), ...adminOnly, validate(updateDoctorSchema), updateDoctor)
router.delete('/:id', validObjectId(), ...adminOnly, deleteDoctor)

export default router
