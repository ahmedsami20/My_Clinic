/** Helpers kept separate so they can be unit-tested without the API. */

const EMERGENCY_MARKER = /\[\[\s*emergency\s*\]\]/i
const DOCTORS_MARKER = /\[\[\s*doctors\s*:\s*([^\]]*)\]\]/i

// Safety net in case the model forgets the marker. Intentionally small and conservative.
const EMERGENCY_WORDS = [
  /chest pain/i, /can'?t breathe|cannot breathe|difficulty breathing/i, /stroke/i, /unconscious|fainted/i,
  /seizure/i, /heavy bleeding/i, /overdose|poison/i, /suicid|kill myself|end my life/i,
  /ألم (في )?الصدر|وجع (في )?الصدر/, /صعوبة (في )?التنفس|مش قادر أتنفس|ضيق نفس شديد/,
  /جلطة|سكتة/, /فقدان الوعي|أغمي|اغمي/, /تشنج|نوبة صرع/, /نزيف شديد/, /تسمم|جرعة زائدة/,
  /انتحار|أنتحر|انتحر|أقتل نفسي|اقتل نفسي|أنهي حياتي/
]

export const looksLikeEmergency = (text) => EMERGENCY_WORDS.some((re) => re.test(text))

/** Removes the markers from the model text and returns { text, doctorIds, emergency }. */
export function parseModelReply(raw) {
  const emergency = EMERGENCY_MARKER.test(raw)
  const match = raw.match(DOCTORS_MARKER)
  const doctorIds = match
    ? match[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : []

  const text = raw
    .replace(new RegExp(EMERGENCY_MARKER.source, 'gi'), '')
    .replace(new RegExp(DOCTORS_MARKER.source, 'gi'), '')
    .trim()

  return { text, doctorIds, emergency }
}

/**
 * Validates and normalizes the history coming from the browser:
 * only user/assistant roles, bounded size, starts with a user turn, roles alternate.
 */
export function sanitizeMessages(input, { maxMessages = 10, maxChars = 1000 } = {}) {
  if (!Array.isArray(input)) return null
  const cleaned = []
  for (const m of input.slice(-maxMessages)) {
    if (!m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string') return null
    const content = m.content.trim().slice(0, maxChars)
    if (!content) continue
    const last = cleaned[cleaned.length - 1]
    if (last && last.role === m.role) last.content += '\n' + content // merge consecutive turns
    else cleaned.push({ role: m.role, content })
  }
  while (cleaned.length && cleaned[0].role !== 'user') cleaned.shift()
  if (!cleaned.length || cleaned[cleaned.length - 1].role !== 'user') return null
  return cleaned
}