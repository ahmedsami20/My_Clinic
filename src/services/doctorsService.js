/**
 * Doctors service.
 *
 * Contract (identical for mock and real backend):
 *   getDoctors({ all })      GET    /doctors[?all=true]   public => only status 'active'; all=true => admin only
 *   getDoctor(id)            GET    /doctors/:id          404 if missing or not active
 *   createDoctor(data)       POST   /doctors              admin only
 *   updateDoctor(id, data)   PUT    /doctors/:id          admin only
 *   deleteDoctor(id)         DELETE /doctors/:id          admin only
 *
 * Doctor = { id, name, nameEn, specialty, location, locationEn, yearsExperience,
 *            rating, price, availableSlots[], phone, email, image?, status: 'active'|'pending' }
 *
 * `location` is the clinic / hospital the doctor works in (there is no city search).
 * The backend must serialize Mongo `_id` as `id`, and enforce the admin-only routes.
 */
import { apiRequest, USE_MOCK } from './api'
import { doctors as seedDoctors } from '@/data/doctors.js'
import img1 from '@/assets/images/1.jpg'
import img2 from '@/assets/images/2.jpg'

const KEY = 'mock_doctors'
const delay = (ms) => new Promise((r) => setTimeout(r, ms))
const fail = (code) => Object.assign(new Error(code), { code })

export const DEFAULT_SLOTS = ['09:00', '10:30', '12:00', '02:00', '03:30']

// ---------- shared helpers ----------
const yearsText = (y, lang) => {
  if (lang === 'en') return `${y} ${y === 1 ? 'year' : 'years'} experience`
  if (y === 1) return 'سنة خبرة'
  if (y === 2) return 'سنتان خبرة'
  return `${y} ${y >= 3 && y <= 10 ? 'سنوات' : 'سنة'} خبرة`
}

/** Fills the fields the views expect, so every doctor looks the same to the UI. */
function normalize(d) {
  const years = d.yearsExperience ?? (parseInt(d.experience) || 0)
  return {
    ...d,
    yearsExperience: years,
    nameEn: d.nameEn || d.name,
    locationEn: d.locationEn || d.location,
    experience: d.experience || yearsText(years, 'ar'),
    experienceEn: d.experienceEn || yearsText(years, 'en'),
    rating: d.rating ?? 0,
    availableSlots: d.availableSlots?.length ? d.availableSlots : DEFAULT_SLOTS,
    // Uploaded images come from the backend later; seed doctors use the bundled pictures.
    image: d.image || (Number(d.id) % 2 === 0 ? img2 : img1),
    status: d.status || 'active'
  }
}

/** Data the admin form is allowed to write (whitelist). */
function clean(data) {
  const years = Number(data.yearsExperience) || 0
  return {
    name: data.name.trim(),
    nameEn: (data.nameEn || '').trim() || data.name.trim(),
    specialty: data.specialty,
    location: data.location.trim(),
    locationEn: (data.locationEn || '').trim() || data.location.trim(),
    yearsExperience: years,
    experience: yearsText(years, 'ar'),
    experienceEn: yearsText(years, 'en'),
    price: Number(data.price),
    availableSlots: data.availableSlots,
    phone: (data.phone || '').trim(),
    email: (data.email || '').trim().toLowerCase(),
    // only real http(s) URLs are stored; bundled seed pictures are resolved at read time
    image: /^https?:\/\//i.test((data.image || '').trim()) ? data.image.trim() : undefined,
    status: data.status === 'pending' ? 'pending' : 'active'
  }
}

// ---------- mock storage ----------
function readAll() {
  const raw = localStorage.getItem(KEY)
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      /* fall through and re-seed */
    }
  }
  // First run: seed from the old static file (images are resolved at read time)
  const seeded = seedDoctors.map(({ image, ...d }) => ({ ...d, status: 'active' }))
  writeAll(seeded)
  return seeded
}
const writeAll = (list) => localStorage.setItem(KEY, JSON.stringify(list))

// ---------- public API ----------
export async function getDoctors({ all = false } = {}) {
  if (!USE_MOCK) {
    const list = await apiRequest(`/doctors${all ? '?all=true' : ''}`)
    return list.map(normalize)
  }
  await delay(200)
  const list = readAll().map(normalize)
  return all ? list : list.filter((d) => d.status === 'active')
}

export async function getDoctor(id) {
  if (!USE_MOCK) return normalize(await apiRequest(`/doctors/${id}`))
  await delay(100)
  const found = readAll().find((d) => String(d.id) === String(id))
  if (!found || (found.status || 'active') !== 'active') throw fail('NOT_FOUND')
  return normalize(found)
}

export async function createDoctor(data) {
  if (!USE_MOCK) return normalize(await apiRequest('/doctors', { method: 'POST', body: clean(data) }))
  await delay(300)
  const list = readAll()
  const doctor = { id: Date.now(), rating: 0, ...clean(data) }
  list.push(doctor)
  writeAll(list)
  return normalize(doctor)
}

export async function updateDoctor(id, data) {
  if (!USE_MOCK) return normalize(await apiRequest(`/doctors/${id}`, { method: 'PUT', body: clean(data) }))
  await delay(300)
  const list = readAll()
  const i = list.findIndex((d) => String(d.id) === String(id))
  if (i === -1) throw fail('NOT_FOUND')
  list[i] = { ...list[i], ...clean(data) }
  writeAll(list)
  return normalize(list[i])
}

export async function deleteDoctor(id) {
  if (!USE_MOCK) return apiRequest(`/doctors/${id}`, { method: 'DELETE' })
  await delay(300)
  writeAll(readAll().filter((d) => String(d.id) !== String(id)))
  return { deleted: true }
}

// ---------- mock-only hooks used by authService (the real backend does this server-side) ----------

/** A doctor who registers gets a profile that stays 'pending' until the admin approves it. */
export function createFromRegistration(user) {
  const list = readAll()
  list.push({
    id: user.id,
    userId: user.id,
    name: user.name,
    specialty: user.specialty,
    location: '',
    yearsExperience: user.yearsExperience,
    price: user.price,
    rating: 0,
    availableSlots: DEFAULT_SLOTS,
    phone: user.phone,
    email: user.email,
    licenseNumber: user.licenseNumber,
    status: 'pending'
  })
  writeAll(list)
}

/** Keeps the public profile in sync when the doctor edits their own profile. */
export function syncFromProfile(userId, { name, specialty, phone, email, address }) {
  const list = readAll()
  const i = list.findIndex((d) => String(d.id) === String(userId))
  if (i === -1) return
  const d = list[i]
  const sameName = !d.nameEn || d.nameEn === d.name
  const sameLoc = !d.locationEn || d.locationEn === d.location
  list[i] = {
    ...d,
    name: name ?? d.name,
    nameEn: sameName ? (name ?? d.name) : d.nameEn,
    specialty: specialty ?? d.specialty,
    phone: phone ?? d.phone,
    email: email ?? d.email,
    location: address ?? d.location,
    locationEn: sameLoc ? (address ?? d.location) : d.locationEn
  }
  writeAll(list)
}