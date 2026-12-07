import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { config } from './config/env.js'
import { buildSystemPrompt } from './prompt.js'
import { parseModelReply, sanitizeMessages, looksLikeEmergency } from './parse.js'
import { getActiveDoctors } from './doctors.js'

const router = Router()

/* const getGeminiReply = async (messages, doctors, locale) => {
  if (!config.geminiKey) {
    throw new Error('GEMINI_API_KEY is not set')
  }

  const model = encodeURIComponent(config.chatModel)

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.geminiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemPrompt(doctors, locale) }]
        },
        contents: messages.map((message) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: message.content }]
        })),
        generationConfig: {
          maxOutputTokens: 500
        }
      }),
      signal: AbortSignal.timeout(10000)
    }
  )

  if (!response.ok) {
    let message = 'Unknown Gemini API error'

    try {
      const errorData = await response.json()
      message = errorData.error?.message || message
    } catch {
      // Keep the fallback message if the response is not JSON.
    }

    const error = new Error(
      `Gemini API ${response.status}: ${message.slice(0, 300)}`
    )

    error.status = response.status
    throw error
  }

  const data = await response.json()

  return (data.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || '')
    .join('\n')
}*/



const getGeminiReply = async (messages, doctors, locale) => {
  if (!config.geminiKey) {
    throw new Error('GEMINI_API_KEY is not set')
  }

  const models = [
    config.chatModel,
    config.chatFallbackModel
  ].filter((model, index, list) =>
    model && list.indexOf(model) === index
  )

  let lastError

  for (const modelName of models) {
    const model = encodeURIComponent(modelName)

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.geminiKey
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: buildSystemPrompt(doctors, locale) }]
            },
            contents: messages.map((message) => ({
              role: message.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: message.content }]
            })),
            generationConfig: {
              maxOutputTokens: 300
            }
          }),
          signal: AbortSignal.timeout(10000)
        }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const error = new Error(
          errorData.error?.message || `Gemini API ${response.status}`
        )
        error.status = response.status
        throw error
      }

      const data = await response.json()

      return (data.candidates?.[0]?.content?.parts || [])
        .map((part) => part.text || '')
        .join('\n')
    } catch (error) {
      lastError = error

      console.warn(
        `Gemini model failed: ${modelName} (${error.status || error.name})`
      )
    }
  }

  throw lastError || new Error('All Gemini models failed')
}


const compactDoctor = (d) => ({
  id: String(d.id),
  name: String(d.name || '').slice(0, 100),
  nameEn: String(d.nameEn || '').slice(0, 100),
  specialty: String(d.specialty || '').slice(0, 50),
  location: String(d.location || '').slice(0, 100),
  locationEn: String(d.locationEn || '').slice(0, 100),
  price: Number(d.price) || 0
})

// Cost / abuse protection: per IP.
router.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ code: 'RATE_LIMITED' })
  })
)

router.post('/', async (req, res) => {
  const messages = sanitizeMessages(req.body?.messages)
  const locale = req.body?.locale === 'en' ? 'en' : 'ar'

  if (!messages) {
    return res.status(400).json({ code: 'BAD_REQUEST' })
  }

  try {
    let doctors

    if (config.allowClientDoctors && Array.isArray(req.body.doctors)) {
      doctors = req.body.doctors.slice(0, 50).map(compactDoctor)
    } else {
      doctors = (await getActiveDoctors()).map(compactDoctor)
    }

    const raw = await getGeminiReply(messages, doctors, locale)
    const { text, doctorIds, emergency } = parseModelReply(raw)

    // Only ids that really exist in our list can become cards.
    const byId = new Map(doctors.map((doctor) => [doctor.id, doctor]))

    const suggested = [...new Set(doctorIds)]
      .map((id) => byId.get(id))
      .filter(Boolean)
      .slice(0, 3)

    const lastUser = messages[messages.length - 1].content

    res.json({
      reply:
        text ||
        (locale === 'en'
          ? 'Sorry, I could not answer that.'
          : 'عذرًا، لم أستطع الرد على ذلك.'),
      doctors: emergency ? [] : suggested,
      emergency: emergency || looksLikeEmergency(lastUser)
    })
    
  } catch (error) {
    // Do not log chat messages or API keys.
    console.error(
      'chat error:',
      error?.status || error?.name,
      String(error?.message || '').slice(0, 300)
    )

    res.status(503).json({ code: 'CHAT_UNAVAILABLE' })
  }
})

export default router