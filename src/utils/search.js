/**
 * Doctor search used by the home page and the doctors page.
 * One text box finds a doctor by NAME (Arabic or English) or by SPECIALTY (Arabic name, English name,
 * or a common word such as "heart", "teeth", "skin", "اسنان", "القلب").
 *
 * What makes it forgiving:
 *  - Arabic spelling variants are treated alike: أ إ آ -> ا, ة -> ه, ى -> ي, diacritics ignored
 *  - the Arabic "ال" prefix is ignored (القلب = قلب)
 *  - titles and filler words (د., Dr, دكتور, طبيب, doctor) are ignored
 *  - every remaining word of the query must be found, in any order
 */
import i18n from '@/i18n'

export const normalizeText = (value) =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFKD') // splits hamza letters; the combining mark is removed below
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Arabic diacritics and tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ') // punctuation: "د. أحمد" -> "د احمد"
    .replace(/\s+/g, ' ')
    .trim()

// words that say "a doctor" but do not help to choose one
const FILLER = new Set(['د', 'دكتور', 'دكتوره', 'طبيب', 'طبيبه', 'اطباء', 'اخصائي', 'dr', 'doctor', 'doctors', 'specialist', 'clinic'])

// extra words people type for each specialty (Arabic and English)
const SPECIALTY_KEYWORDS = {
  'طب عام': ['عام', 'باطنة', 'general', 'family', 'internal', 'gp'],
  أطفال: ['طفل', 'اطفال', 'رضيع', 'pediatric', 'pediatrics', 'children', 'child', 'kids', 'baby'],
  أسنان: ['سنان', 'ضرس', 'dental', 'dentist', 'dentistry', 'teeth', 'tooth'],
  جلدية: ['جلد', 'بشرة', 'شعر', 'skin', 'dermatology', 'dermatologist', 'hair', 'acne'],
  عيون: ['عين', 'نظر', 'eye', 'eyes', 'ophthalmology', 'vision'],
  قلب: ['قلب', 'heart', 'cardiology', 'cardiac', 'cardiologist'],
  عظام: ['مفاصل', 'ظهر', 'bone', 'bones', 'orthopedic', 'orthopedics', 'joint', 'spine'],
  'نساء وولادة': ['نساء', 'ولادة', 'حمل', 'gynecology', 'obstetrics', 'pregnancy', 'women', 'ob', 'gyn']
}

const labels = (specialty) => [
  specialty,
  i18n.global.getLocaleMessage('ar')?.specialties?.[specialty],
  i18n.global.getLocaleMessage('en')?.specialties?.[specialty]
]

/** The words to look for: normalized, without "ال", fillers removed. */
export function queryTokens(query) {
  return normalizeText(query)
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.startsWith('ال') && w.length > 3 ? w.slice(2) : w))
    .filter((w) => !FILLER.has(w))
}

const specialtyText = (specialty) =>
  normalizeText([...labels(specialty), ...(SPECIALTY_KEYWORDS[specialty] || [])].join(' '))

const includesAll = (haystack, tokens) => tokens.every((t) => haystack.includes(t))

/** Does this doctor match what was typed? An empty query matches everybody. */
export function doctorMatches(doctor, query) {
  const tokens = queryTokens(query)
  if (!tokens.length) return true // nothing to look for (or only filler words): show everybody
  const haystack = `${normalizeText(doctor.name)} ${normalizeText(doctor.nameEn)} ${specialtyText(doctor.specialty)}`
  return includesAll(haystack, tokens)
}

/** Specialties the text points to (to offer "all cardiology doctors"). Empty if the text is not about a specialty. */
export function matchingSpecialties(query, allSpecialties) {
  const tokens = queryTokens(query)
  if (!tokens.length) return []
  return allSpecialties.filter((s) => s !== 'الكل' && includesAll(specialtyText(s), tokens))
}