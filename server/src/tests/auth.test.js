/**
 * Integration tests for registration, login, /me, profile update and the auth middleware.
 * They need a REAL MongoDB and use a throwaway database that is DROPPED at the end:
 *
 *   set TEST_MONGODB_URI=mongodb://127.0.0.1:27017/clinic_test      (Windows cmd)
 *   npm test
 *
 * The database name must end with "_test" so this can never wipe your real data.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'

const uri = process.env.TEST_MONGODB_URI
if (!uri || !/_test(\?|$)/.test(uri.split('/').pop())) {
  console.error('Set TEST_MONGODB_URI to a database whose name ends with "_test" (e.g. mongodb://127.0.0.1:27017/clinic_test)')
  process.exit(1)
}
const JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.MONGODB_URI = uri
process.env.JWT_SECRET = JWT_SECRET
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User, Doctor } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { requireRole } = await import('../src/middleware/auth.js')
const { hashPassword } = await import('../src/utils/password.js')

let server
let base
const call = async (method, path, { body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, body: await res.json() }
}

const patient = { role: 'patient', name: 'Ali Hassan', email: 'Ali@Example.com', phone: '01012345678', password: 'Secret#123' }
const doctor = {
  role: 'doctor', name: 'Dr Sara Nabil', email: 'sara@example.com', phone: '01112345678', password: 'Secret#456',
  specialty: 'قلب', licenseNumber: 'LIC-777', yearsExperience: '9', price: '350'
}
let patientToken, doctorToken

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

test('register patient: 201, token, no secrets, email lowercased', async () => {
  const r = await call('POST', '/auth/register', { body: patient })
  assert.equal(r.status, 201)
  assert.ok(r.body.token)
  assert.equal(r.body.user.email, 'ali@example.com')
  assert.equal(r.body.user.role, 'patient')
  assert.ok(r.body.user.id)
  assert.equal(r.body.user.passwordHash, undefined)
  patientToken = r.body.token

  const stored = await User.findOne({ email: 'ali@example.com' }).select('+passwordHash')
  assert.ok(stored.passwordHash.startsWith('$2'), 'password must be stored as a bcrypt hash')
  assert.notEqual(stored.passwordHash, patient.password)
})

test('register: duplicate email (any case) -> 409 EMAIL_EXISTS', async () => {
  const r = await call('POST', '/auth/register', { body: { ...patient, email: 'ALI@example.COM' } })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'EMAIL_EXISTS')
})

test('register: admin / missing / unknown role -> 400 INVALID_ROLE', async () => {
  for (const role of ['admin', undefined, 'superuser']) {
    const r = await call('POST', '/auth/register', { body: { ...patient, email: 'x@example.com', role } })
    assert.equal(r.status, 400)
    assert.equal(r.body.code, 'INVALID_ROLE')
  }
  assert.equal(await User.countDocuments({ role: 'admin' }), 0)
})

test('register: invalid fields -> 400 VALIDATION_ERROR with details', async () => {
  const r = await call('POST', '/auth/register', {
    body: { role: 'patient', name: 'ab', email: 'nope', phone: '123', password: 'short' }
  })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'VALIDATION_ERROR')
  for (const field of ['name', 'email', 'phone', 'password']) assert.ok(r.body.details[field], `details.${field}`)
})

test('register: extra fields cannot escalate privileges', async () => {
  // would be a 409 if it reached the DB with the same email; use a new one
  const r = await call('POST', '/auth/register', {
    body: { ...patient, email: 'extra@example.com', isAdmin: true, status: 'active', _id: '507f1f77bcf86cd799439011' }
  })
  assert.equal(r.status, 201)
  const u = await User.findOne({ email: 'extra@example.com' })
  assert.equal(u.role, 'patient')
  assert.notEqual(String(u._id), '507f1f77bcf86cd799439011')
})

test('register: password longer than 72 bytes is refused', async () => {
  const r = await call('POST', '/auth/register', { body: { ...patient, email: 'long@example.com', password: 'a'.repeat(73) } })
  assert.equal(r.status, 400)
  assert.ok(r.body.details.password)
})

test('register doctor: creates a PENDING profile linked to the account', async () => {
  const r = await call('POST', '/auth/register', { body: doctor })
  assert.equal(r.status, 201)
  assert.equal(r.body.user.role, 'doctor')
  assert.equal(r.body.user.doctorStatus, 'pending')
  assert.equal(r.body.user.specialty, 'قلب')
  assert.equal(r.body.user.yearsExperience, 9)
  assert.equal(r.body.user.price, 350)
  assert.ok(r.body.user.doctorId)
  doctorToken = r.body.token

  const profile = await Doctor.findOne({ user: r.body.user.id })
  assert.equal(profile.status, 'pending')
  assert.equal(profile.licenseNumber, 'LIC-777')
})

test('register doctor: invalid specialty -> 400 and no account left behind', async () => {
  const r = await call('POST', '/auth/register', { body: { ...doctor, email: 'bad@example.com', specialty: 'سحر' } })
  assert.equal(r.status, 400)
  assert.ok(r.body.details.specialty)
  assert.equal(await User.countDocuments({ email: 'bad@example.com' }), 0)
})

test('register: 11th request in an hour -> 429 RATE_LIMITED', async () => {
  // 9 register calls were made above; the 10th is allowed, the 11th is blocked
  await call('POST', '/auth/register', { body: { ...patient, email: 'tenth@example.com' } })
  const r = await call('POST', '/auth/register', { body: { ...patient, email: 'eleventh@example.com' } })
  assert.equal(r.status, 429)
  assert.equal(r.body.code, 'RATE_LIMITED')
})

test('login: success (email case-insensitive) returns token + user', async () => {
  const r = await call('POST', '/auth/login', { body: { email: 'ALI@example.com', password: patient.password } })
  assert.equal(r.status, 200)
  assert.ok(r.body.token)
  assert.equal(r.body.user.role, 'patient')
  assert.equal(r.body.user.passwordHash, undefined)
  patientToken = r.body.token
})

test('login: wrong password and unknown email give the SAME 401', async () => {
  const wrong = await call('POST', '/auth/login', { body: { email: 'ali@example.com', password: 'WrongPass#1' } })
  const unknown = await call('POST', '/auth/login', { body: { email: 'ghost@example.com', password: 'WrongPass#1' } })
  assert.equal(wrong.status, 401)
  assert.equal(unknown.status, 401)
  assert.deepEqual(wrong.body, unknown.body)
  assert.equal(wrong.body.code, 'INVALID_CREDENTIALS')
})

test('login: NoSQL injection payload is rejected', async () => {
  const r = await call('POST', '/auth/login', { body: { email: { $ne: null }, password: { $ne: null } } })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'VALIDATION_ERROR')
})

test('login: an admin created by the seed can log in as admin', async () => {
  await User.create({
    name: 'Admin User', email: 'admin@example.com', phone: '01000000000', role: 'admin',
    passwordHash: await hashPassword('AdminPass#1')
  })
  const r = await call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'AdminPass#1' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.user.role, 'admin')
})

test('GET /auth/me: valid token works; missing / garbage / tampered / expired / alg:none are all 401', async () => {
  const ok = await call('GET', '/auth/me', { token: patientToken })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.email, 'ali@example.com')

  const userId = ok.body.id
  const bad = {
    none: undefined,
    garbage: 'not-a-token',
    wrongSecret: jwt.sign({ role: 'admin' }, 'another-secret-another-secret-123456', { subject: userId }),
    expired: jwt.sign({ role: 'patient' }, JWT_SECRET, { subject: userId, expiresIn: -10 }),
    algNone: jwt.sign({ role: 'admin' }, '', { algorithm: 'none', subject: userId }),
    badSubject: jwt.sign({ role: 'patient' }, JWT_SECRET, { subject: 'zzz' })
  }
  for (const [label, token] of Object.entries(bad)) {
    const r = await call('GET', '/auth/me', { token })
    assert.equal(r.status, 401, label)
    assert.equal(r.body.code, 'UNAUTHORIZED', label)
  }
})

test('token role claim is ignored: the role comes from the database', async () => {
  const userId = (await call('GET', '/auth/me', { token: patientToken })).body.id
  const forged = jwt.sign({ role: 'admin' }, JWT_SECRET, { subject: userId }) // validly signed, claims admin
  const r = await call('GET', '/auth/me', { token: forged })
  assert.equal(r.status, 200)
  assert.equal(r.body.role, 'patient')
})

test('token of a deleted account stops working', async () => {
  const reg = await User.create({ name: 'Temp User', email: 'temp@example.com', phone: '01234567890', passwordHash: await hashPassword('Temp#1234') })
  const login = await call('POST', '/auth/login', { body: { email: 'temp@example.com', password: 'Temp#1234' } })
  assert.equal((await call('GET', '/auth/me', { token: login.body.token })).status, 200)
  await User.deleteOne({ _id: reg._id })
  assert.equal((await call('GET', '/auth/me', { token: login.body.token })).status, 401)
})

test('requireRole: allows listed roles, otherwise 403 FORBIDDEN', async () => {
  const run = (role, ...allowed) => { let out = 'next-ok'; requireRole(...allowed)({ user: role && { role } }, {}, (e) => { if (e) out = e }); return out }
  assert.equal(run('admin', 'admin'), 'next-ok')
  assert.equal(run('doctor', 'patient', 'doctor'), 'next-ok')
  const denied = run('patient', 'admin')
  assert.equal(denied.status, 403)
  assert.equal(denied.code, 'FORBIDDEN')
  assert.equal(run(undefined, 'admin').status, 403)
})

test('PUT /users/me: needs a token', async () => {
  const r = await call('PUT', '/users/me', { body: { name: 'New Name' } })
  assert.equal(r.status, 401)
})

test('PUT /users/me (patient): updates allowed fields, ignores role/password', async () => {
  const r = await call('PUT', '/users/me', {
    token: patientToken,
    body: { name: 'Ali Updated', phone: '01099999999', role: 'admin', passwordHash: 'hacked', password: 'NewPass#1234' }
  })
  assert.equal(r.status, 200)
  assert.equal(r.body.name, 'Ali Updated')
  assert.equal(r.body.phone, '01099999999')
  assert.equal(r.body.role, 'patient')
  // the old password still works, the "new" one was ignored
  assert.equal((await call('POST', '/auth/login', { body: { email: 'ali@example.com', password: patient.password } })).status, 200)
})

test('PUT /users/me: email already used by someone else -> 409', async () => {
  const r = await call('PUT', '/users/me', { token: patientToken, body: { email: 'sara@example.com' } })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'EMAIL_EXISTS')
  const same = await call('PUT', '/users/me', { token: patientToken, body: { email: 'ali@example.com' } })
  assert.equal(same.status, 200) // keeping your own email is fine
})

test('PUT /users/me (doctor): changes are mirrored to the public profile', async () => {
  const r = await call('PUT', '/users/me', {
    token: doctorToken,
    body: { name: 'Dr Sara N. Nabil', specialty: 'عيون', address: 'Cairo - Nasr City Hospital', phone: '01188888888' }
  })
  assert.equal(r.status, 200)
  assert.equal(r.body.specialty, 'عيون')
  assert.equal(r.body.address, 'Cairo - Nasr City Hospital')

  const profile = await Doctor.findOne({ user: r.body.id })
  assert.equal(profile.name, 'Dr Sara N. Nabil')
  assert.equal(profile.specialty, 'عيون')
  assert.equal(profile.location, 'Cairo - Nasr City Hospital')
  assert.equal(profile.phone, '01188888888')
  assert.equal(profile.status, 'pending') // editing the profile never approves it
})

test('PUT /users/me (doctor): invalid value changes nothing', async () => {
  const before = await Doctor.findOne({ licenseNumber: 'LIC-777' })
  const r = await call('PUT', '/users/me', { token: doctorToken, body: { name: 'Renamed Doctor', specialty: 'سحر' } })
  assert.equal(r.status, 400)
  const after = await Doctor.findOne({ licenseNumber: 'LIC-777' })
  assert.equal(after.name, before.name)
  assert.equal((await User.findById(after.user)).name, before.name)
})

test('a patient cannot touch doctor-only fields', async () => {
  const r = await call('PUT', '/users/me', { token: patientToken, body: { specialty: 'قلب', address: 'Somewhere' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.specialty, undefined)
  assert.equal(r.body.address, undefined)
})