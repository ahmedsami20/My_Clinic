/** Dates and times of the medical records are always shown in Egypt time, in the language of the page. */
const TZ = 'Africa/Cairo'
const tag = (locale) => (locale === 'ar' ? 'ar-EG' : 'en-GB')

/** "5 Dec 2026, 14:05": when something was written / uploaded (an ISO timestamp from the server). */
export const formatStamp = (iso, locale = 'ar') =>
  iso ? new Intl.DateTimeFormat(tag(locale), { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(iso)) : ''

/** "5 Dec 2026 · 09:00": the day (and slot) of a visit, from '2026-12-05' and '09:00'. */
export const formatVisit = (date, time, locale = 'ar') => {
  if (!date) return ''
  const day = new Intl.DateTimeFormat(tag(locale), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
  return time ? `${day} · ${time}` : day
}

/** Was it edited after it was written? (ignores the first couple of seconds) */
export const wasEdited = (createdAt, updatedAt) => new Date(updatedAt) - new Date(createdAt) > 2000

export const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`