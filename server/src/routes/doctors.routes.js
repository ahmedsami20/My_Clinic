import { Router } from 'express'
import { listDoctors, getDoctor, createDoctor, updateDoctor, deleteDoctor } from '../controllers/doctors.controller.js'
import { authenticate, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { validObjectId } from '../middleware/objectId.js'
import { getBookedSlots } from '../controllers/appointments.controller.js'
import { slotsQuerySchema } from '../validators/appointments.js'
import { createDoctorSchema, updateDoctorSchema, listQuerySchema } from '../validators/doctors.js'

const router = Router()
const adminOnly = [authenticate, requireRole('admin')]

// Runs a list of middleware one after the other
const chain = (list) => (req, res, next) => {
  let i = 0
  const step = (err) => {
    if (err) return next(err)
    const fn = list[i++]
    return fn ? fn(req, res, step) : next()
  }
  step()
}

// ?all=true (every doctor, including pending ones) is for the admin only: others get 401 / 403, never the public list
const adminIfAll = (req, res, next) => (req.query.all === 'true' ? chain(adminOnly)(req, res, next) : next())

router.get('/', adminIfAll, validate(listQuerySchema, 'query'), listDoctors)
router.get('/:id', validObjectId(), getDoctor)
// Times already taken on a date, so the booking page can grey them out (public: it shows no personal data)
router.get('/:id/booked-slots', validObjectId(), validate(slotsQuerySchema, 'query'), getBookedSlots)

router.post('/', ...adminOnly, validate(createDoctorSchema), createDoctor)
router.put('/:id', validObjectId(), ...adminOnly, validate(updateDoctorSchema), updateDoctor)
router.delete('/:id', validObjectId(), ...adminOnly, deleteDoctor)

export default router