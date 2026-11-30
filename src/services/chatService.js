/**
 * Chat bot service.
 *
 * sendMessage({ messages, locale }) -> { reply, doctors, emergency }   (or { replyKey, params, doctors } in demo mode)
 *
 * Modes (picked automatically):
 *  1. VITE_API_URL set  -> POST {VITE_API_URL}/chat   (real backend; it loads doctors from MongoDB)
 *  2. VITE_CHAT_URL set -> POST {VITE_CHAT_URL}       (the standalone dev server in /server, no database yet;
 *                          the browser then also sends the active doctors list, and the server only
 *                          accepts it when ALLOW_CLIENT_DOCTORS=true)
 *  3. neither           -> local demo bot: no AI, only helps pick a specialty and a doctor
 *
 * The AI key NEVER lives in the front-end: the browser only talks to your server.
 *
 * Request  : { messages: [{ role: 'user'|'assistant', content }], locale: 'ar'|'en', doctors? }
 * Response : { reply, doctors: [{ id, name, nameEn, specialty, location, locationEn, price }], emergency }
 * Errors   : { code: 'RATE_LIMITED' | 'CHAT_UNAVAILABLE' | 'BAD_REQUEST' } with HTTP 429 / 503 / 400
 */
import { API_URL, USE_MOCK } from './api'
import { authState } from '@/stores/auth'
import { getDoctors } from './doctorsService'

const CHAT_URL = import.meta.env.VITE_CHAT_URL || (API_URL ? `${API_URL}/chat` : '')

export const isDemoMode = !CHAT_URL

const compact = (d) => ({
  id: d.id,
  name: d.name,
  nameEn: d.nameEn,
  specialty: d.specialty,
  location: d.location,
  locationEn: d.locationEn,
  price: d.price
})

// ---------- demo bot (no AI) ----------
const SPECIALTY_KEYWORDS = {
  قلب: ['قلب', 'خفقان', 'ضغط', 'heart', 'palpit', 'blood pressure'],
  عظام: ['عظام', 'مفصل', 'ركبة', 'ظهر', 'كسر', 'bone', 'joint', 'knee', 'back pain', 'fracture'],
  جلدية: ['جلد', 'حساسية', 'حبوب', 'طفح', 'شعر', 'skin', 'rash', 'acne', 'hair', 'allergy'],
  عيون: ['عين', 'عيون', 'نظر', 'eye', 'vision'],
  أسنان: ['أسنان', 'ضرس', 'تسوس', 'tooth', 'teeth', 'dental'],
  أطفال: ['طفل', 'أطفال', 'رضيع', 'child', 'baby', 'kid', 'pediatric'],
  'نساء وولادة': ['حمل', 'ولادة', 'نساء', 'دورة', 'pregnan', 'gyne', 'period'],
  'طب عام': ['صداع', 'حرارة', 'برد', 'كحة', 'سعال', 'زكام', 'معدة', 'headache', 'fever', 'cold', 'cough', 'stomach', 'flu']
}
const BOOK_WORDS = ['حجز', 'احجز', 'موعد', 'book', 'appointment', 'doctor', 'دكتور', 'طبيب']

async function demoReply(text) {
  const t = text.toLowerCase()
  const specialty = Object.keys(SPECIALTY_KEYWORDS).find((s) => SPECIALTY_KEYWORDS[s].some((k) => t.includes(k)))

  if (specialty) {
    const doctors = (await getDoctors()).filter((d) => d.specialty === specialty).slice(0, 3)
    return {
      replyKey: doctors.length ? 'chat.local.suggest' : 'chat.local.noDoctors',
      params: { specialty },
      doctors: doctors.map(compact),
      emergency: false
    }
  }
  if (BOOK_WORDS.some((k) => t.includes(k))) {
    return { replyKey: 'chat.local.askSpecialty', params: {}, doctors: [], emergency: false }
  }
  return { replyKey: 'chat.local.demo', params: {}, doctors: [], emergency: false }
}

// ---------- public API ----------
export async function sendMessage({ messages, locale }) {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 500))
    return demoReply(messages[messages.length - 1].content)
  }

  const body = { messages, locale }
  if (!API_URL && USE_MOCK) body.doctors = (await getDoctors()).map(compact) // dev server without a database

  const res = await fetch(CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authState.token ? { Authorization: `Bearer ${authState.token}` } : {})
    },
    body: JSON.stringify(body)
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw Object.assign(new Error(data?.code || 'CHAT_UNAVAILABLE'), { code: data?.code || 'CHAT_UNAVAILABLE', status: res.status })
  }
  return { reply: data.reply, doctors: data.doctors || [], emergency: !!data.emergency }
}