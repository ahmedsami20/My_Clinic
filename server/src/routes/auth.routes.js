import { Router } from 'express'
import { register, login, me } from '../controllers/auth.controller.js'
import { authenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { loginLimiter, registerLimiter } from '../middleware/rateLimiters.js'
import { registerSchema, loginSchema } from '../validators/auth.js'
import { AppError } from '../utils/AppError.js'

const router = Router()

// Only patients and doctors can sign up. Admin accounts are created with `npm run seed`.
const onlyPublicRoles = (req, res, next) =>
  ['patient', 'doctor'].includes(req.body?.role) ? next() : next(new AppError(400, 'INVALID_ROLE', 'Invalid account type'))

router.post('/register', registerLimiter, onlyPublicRoles, validate(registerSchema), register)
router.post('/login', loginLimiter, validate(loginSchema), login)
router.get('/me', authenticate, me)

export default router