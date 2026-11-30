import { Router } from 'express'
import { updateMe } from '../controllers/users.controller.js'
import { authenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { updateMeSchema } from '../validators/auth.js'

const router = Router()

router.put('/me', authenticate, validate(updateMeSchema), updateMe)

export default router