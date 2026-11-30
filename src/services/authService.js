/**
 * Auth service.
 *
 * Contract (identical for mock and real backend):
 *   register(payload) -> { token, user }      POST /auth/register
 *   login(credentials) -> { token, user }     POST /auth/login
 *   updateProfile(id, updates) -> user        PUT  /users/me
 *
 * `user` = { id, name, email, phone, role: 'patient'|'doctor'|'admin', ...doctorFields }
 *
 * The mock below stores users in localStorage ONLY so the front-end can be
 * developed before the backend exists. It is deleted when VITE_API_URL is set.
 */
import { apiRequest, USE_MOCK } from './api'
import { createFromRegistration, syncFromProfile } from './doctorsService'

const USERS_KEY = 'mock_users'
const delay = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- mock helpers ----------
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const readUsers = () => {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || '[]')
  } catch {
    return []
  }
}
const writeUsers = (users) => localStorage.setItem(USERS_KEY, JSON.stringify(users))

const publicUser = ({ passwordHash, ...user }) => user // never expose the hash

const fail = (code) => Object.assign(new Error(code), { code })

async function ensureSeed() {
  const users = readUsers()
  const demo = [
    { id: 1, role: 'doctor', name: 'د. أحمد محمد علي', email: 'doctor@eyadaty.com', phone: '01000000001', specialty: 'طب عام', password: 'doctor123' },
    { id: 2, role: 'patient', name: 'مريض تجريبي', email: 'patient@eyadaty.com', phone: '01000000002', password: 'patient123' },
    { id: 3, role: 'admin', name: 'مسؤول النظام', email: 'admin@eyadaty.com', phone: '01000000003', password: 'admin123' }
  ]
  let changed = false
  for (const { password, ...account } of demo) {
    if (users.some((u) => u.email === account.email)) continue
    users.push({ ...account, passwordHash: await sha256(password), createdAt: new Date().toISOString() })
    changed = true
  }
  if (changed) writeUsers(users)
}

const mockToken = () => crypto.randomUUID()

// ---------- public API ----------
export async function register(payload) {
  if (!USE_MOCK) return apiRequest('/auth/register', { method: 'POST', body: payload })

  await delay(600)
  await ensureSeed()

  // Admin accounts can never be self-registered.
  if (!['patient', 'doctor'].includes(payload.role)) throw fail('INVALID_ROLE')

  const users = readUsers()
  const email = payload.email.trim().toLowerCase()
  if (users.some((u) => u.email === email)) throw fail('EMAIL_EXISTS')

  const user = {
    id: Date.now(),
    role: payload.role,
    name: payload.name.trim(),
    email,
    phone: payload.phone.trim(),
    passwordHash: await sha256(payload.password),
    createdAt: new Date().toISOString()
  }

  if (payload.role === 'doctor') {
    user.specialty = payload.specialty
    user.licenseNumber = payload.licenseNumber.trim()
    user.yearsExperience = Number(payload.yearsExperience)
    user.price = Number(payload.price)
  }

  users.push(user)
  writeUsers(users)
  // Backend equivalent: create the Doctor document (status 'pending') in the same request
  if (user.role === 'doctor') createFromRegistration(user)
  return { token: mockToken(), user: publicUser(user) }
}

export async function login({ email, password }) {
  if (!USE_MOCK) return apiRequest('/auth/login', { method: 'POST', body: { email, password } })

  await delay(600)
  await ensureSeed()

  const user = readUsers().find((u) => u.email === email.trim().toLowerCase())
  if (!user || user.passwordHash !== (await sha256(password))) throw fail('INVALID_CREDENTIALS')

  return { token: mockToken(), user: publicUser(user) }
}

export async function updateProfile(id, updates) {
  if (!USE_MOCK) return apiRequest('/users/me', { method: 'PUT', body: updates })

  const users = readUsers()
  const i = users.findIndex((u) => u.id === id)
  if (i === -1) throw fail('USER_NOT_FOUND')

  // role / password / id can never be changed from the profile form
  const { role, passwordHash, id: _id, ...safe } = updates
  users[i] = { ...users[i], ...safe }
  writeUsers(users)
  if (users[i].role === 'doctor') syncFromProfile(id, safe)
  return publicUser(users[i])
}