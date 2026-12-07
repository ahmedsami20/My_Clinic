/**
 * Doctors service (talks to the backend).
 *   getDoctors({ all })                     GET    /doctors[?all=true]   public => approved only; all=true => admin only
 *   getDoctor(id)                           GET    /doctors/:id          404 if missing or not approved
 *   createDoctor(data)                      POST   /doctors              admin
 *   updateDoctor(id, data)                  PUT    /doctors/:id          admin (any subset of fields)
 *   deleteDoctor(id, { cancelAppointments}) DELETE /doctors/:id          admin; 409 HAS_UPCOMING_APPOINTMENTS if needed
 *
 * `location` is the clinic / hospital (there is no city search).
 */
import { apiRequest } from './api'
import defaultDoctorImage from '@/assets/images/icons.webp'

export const DEFAULT_SLOTS = ['09:00', '10:30', '12:00', '02:00', '03:30']

const yearsText = (y, lang) => {
  if (lang === 'en') return `${y} ${y === 1 ? 'year' : 'years'} experience`
  if (y === 1) return 'سنة خبرة'
  if (y === 2) return 'سنتان خبرة'
  return `${y} ${y >= 3 && y <= 10 ? 'سنوات' : 'سنة'} خبرة`
}

/** Fills what the pages expect (English name, "9 years experience" text, default picture...). */
function normalize(d) {
  const years = d.yearsExperience ?? 0
  return {
    ...d,
    yearsExperience: years,
    nameEn: d.nameEn || d.name,
    locationEn: d.locationEn || d.location,
    experience: yearsText(years, 'ar'),
    experienceEn: yearsText(years, 'en'),
    rating: d.rating ?? 0, // computed by the server from the patients' ratings
    ratingCount: d.ratingCount ?? 0,
    availableSlots: d.availableSlots?.length ? d.availableSlots : DEFAULT_SLOTS,
    // doctors without an uploaded picture use the bundled ones
    image: d.image || defaultDoctorImage,
    status: d.status || 'active'
  }
}

/**
 * Only the fields present in `data` are sent (so { status: 'active' } approves a doctor and nothing else).
 * `image` is always sent when present: a blank or non-http(s) value becomes '' which REMOVES the picture.
 */
function clean(data) {
  const out = {}
  for (const key of ['name', 'nameEn', 'location', 'locationEn', 'phone', 'licenseNumber']) {
    if (data[key] !== undefined) out[key] = String(data[key]).trim()
  }
  if (data.email !== undefined) out.email = String(data.email).trim().toLowerCase()
  if (data.specialty !== undefined) out.specialty = data.specialty
  if (data.yearsExperience !== undefined) out.yearsExperience = Number(data.yearsExperience)
  if (data.price !== undefined) out.price = Number(data.price)
  if (data.availableSlots !== undefined) out.availableSlots = data.availableSlots
  if (data.status !== undefined) out.status = data.status
  
  if ('image' in data) {
    const image = String(data.image || '').trim()
    
    out.image =
    /^https?:\/\/\S+$/i.test(image) ||
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,[a-z0-9+/]+=*$/i.test(image)
    ? image
    : ''
  }
  return out
}

export async function getDoctors({ all = false } = {}) {
  const list = await apiRequest(`/doctors${all ? '?all=true' : ''}`)
  return list.map(normalize)
}

export async function getDoctor(id) {
  return normalize(await apiRequest(`/doctors/${encodeURIComponent(id)}`))
}

export async function getMyDoctorProfile() {
  return normalize(await apiRequest('/doctors/me'))
}

export async function createDoctor(data) {
  return normalize(await apiRequest('/doctors', { method: 'POST', body: clean(data) }))
}

export async function updateDoctor(id, data) {
  return normalize(await apiRequest(`/doctors/${encodeURIComponent(id)}`, { method: 'PUT', body: clean(data) }))
}

/** Resolves { deleted, cancelledAppointments, accountDeleted }. */
export function deleteDoctor(id, { cancelAppointments = false } = {}) {
  const query = cancelAppointments ? '?cancelAppointments=true' : ''
  return apiRequest(`/doctors/${encodeURIComponent(id)}${query}`, { method: 'DELETE' })
}
