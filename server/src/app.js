import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import { config } from './config/env.js'
import { dbState } from './config/db.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'
import chatRouter from './chat.js'
import authRouter from './routes/auth.routes.js'
import usersRouter from './routes/users.routes.js'
import doctorsRouter from './routes/doctors.routes.js'
import appointmentsRouter from './routes/appointments.routes.js'
import statsRouter from './routes/stats.routes.js'
import recordsRouter from './routes/records.routes.js'

const app = express()

app.disable('x-powered-by')
// Behind a reverse proxy (Nginx, Render, Railway...) the real client IP is needed for rate limiting.
if (config.isProd) app.set('trust proxy', 1)

app.use(helmet())
app.use(cors({ origin: config.clientOrigins }))
app.use(morgan(config.isProd ? 'tiny' : 'dev')) // method + URL + status only, never bodies
app.use(express.json({ limit: '6mb' }))

// Generous global limit; sensitive routes (login, chat) get stricter ones of their own.
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }))

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', db: dbState(), uptime: Math.round(process.uptime()) })
})

// ---- routers (added part by part) ----
app.use('/api/chat', chatRouter) // step 5
app.use('/api/auth', authRouter) // part 3
app.use('/api/users', usersRouter) // part 3
app.use('/api/doctors', doctorsRouter) // part 4
app.use('/api/appointments', appointmentsRouter) // part 5
app.use('/api/stats', statsRouter) // live numbers of the home page
app.use('/api/records', recordsRouter) // medical records (patient + treating doctor only)

app.use(notFound)
app.use(errorHandler)

export default app