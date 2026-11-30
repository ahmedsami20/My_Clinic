import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import Anthropic from '@anthropic-ai/sdk'
import { config } from './config/env.js'
import { buildSystemPrompt } from './prompt.js'
import { parseModelReply, sanitizeMessages, looksLikeEmergency } from './parse.js'
import { getActiveDoctors } from './doctors.js'

const router = Router()

// Created on first use, so the server can start before an API key is configured.
let client
const getClient = () => {
  if (!config.anthropicKey) throw new Error('ANTHROPIC_API_KEY is not set')
  return (client ??= new Anthropic({ apiKey: config.anthropicKey }))
}

// Cost / abuse protection: per IP. Tighten it (or require login) in production.
router.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ code: 'RATE_LIMITED' })
  })
)

const compactDoctor = (d) => ({
  id: String(d.id),
  name: String(d.name || '').slice(0, 100),
  nameEn: String(d.nameEn || '').slice(0, 100),
  specialty: String(d.specialty || '').slice(0, 50),
  location: String(d.location || '').slice(0, 100),
  locationEn: String(d.locationEn || '').slice(0, 100),
  price: Number(d.price) || 0
})

router.post('/', async (req, res) => {
  const messages = sanitizeMessages(req.body?.messages)
  const locale = req.body?.locale === 'en' ? 'en' : 'ar'
  if (!messages) return res.status(400).json({ code: 'BAD_REQUEST' })

  try {
    // Doctors: from the database. Dev-only escape hatch: the list sent by the browser.
    let doctors
    if (config.allowClientDoctors && Array.isArray(req.body.doctors)) {
      doctors = req.body.doctors.slice(0, 50).map(compactDoctor)
    } else {
      doctors = (await getActiveDoctors()).map(compactDoctor)
    }

    const response = await getClient().messages.create({
      model: config.chatModel,
      max_tokens: 500,
      system: buildSystemPrompt(doctors, locale),
      messages
    })

    const raw = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
    const { text, doctorIds, emergency } = parseModelReply(raw)

    // Only ids that really exist in our list can become cards (the model may hallucinate ids)
    const byId = new Map(doctors.map((d) => [d.id, d]))
    const suggested = [...new Set(doctorIds)].map((id) => byId.get(id)).filter(Boolean).slice(0, 3)

    const lastUser = messages[messages.length - 1].content
    res.json({
      reply: text || (locale === 'en' ? 'Sorry, I could not answer that.' : 'عذرًا، لم أستطع الرد على ذلك.'),
      doctors: emergency ? [] : suggested,
      emergency: emergency || looksLikeEmergency(lastUser)
    })
  } catch (error) {
    // Do not log message contents (health data); log only the error type.
    console.error('chat error:', error?.status || error?.name)
    res.status(503).json({ code: 'CHAT_UNAVAILABLE' })
  }
})

export default router