/**
 * Stage 4B: admin creates / edits / approves / deletes doctors, and the deletion rules.
 * Own throwaway database (see helpers.js).
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'

import { testDbUri } from './helpers.js'

const uri = testDbUri('doctors_write')
process.env.MONGODB_URI = uri
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User, Doctor, Appointment } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { hashPassword } = await import('../src/utils/password.js')

let server, base
const call = async (method, path, { body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, body: await res.json() }
}
const login = async (email, password) => (await call('POST', '/auth/login', { body: { email, password } })).body.token

const mkUser = async (role, email, name = 'Test Person') =>
  User.create({ name, email, phone: '01012345678', role, passwordHash: await hashPassword('Passw0rd#1') })

const validDoctor = {
  name: 'Dr New Doctor', nameEn: 'Dr New Doctor', specialty: 'جلدية', location: 'Cairo Hospital', locationEn: 'Cairo Hospital',
  yearsExperience: 7, price: 250, availableSlots: ['09:00', '10:30'], phone: '+20 123 456 7890', email: 'new.doc@example.com',
  image: '', status: 'active'
}

let adminToken, patientToken, activeId, pendingId, accountDoctor

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`

  await mkUser('admin', 'admin@example.com')
  await mkUser('patient', 'patient@example.com')
  adminToken = await login('admin@example.com', 'Passw0rd#1')
  patientToken = await login('patient@example.com', 'Passw0rd#1')

  const a = await Doctor.create({ name: 'Dr Ahmed Ali', nameEn: 'Dr Ahmed Ali', specialty: 'قلب', price: 300, status: 'active', licenseNumber: 'SECRET-1' })
  const b = await Doctor.create({ name: 'Dr Pending One', specialty: 'عيون', price: 200, status: 'pending', licenseNumber: 'SECRET-2' })
  await Doctor.create({ name: 'Dr Sara Active', nameEn: 'Dr Sara Active', specialty: 'عيون', price: 220, status: 'active' })
  activeId = String(a._id)
  pendingId = String(b._id)
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

test('POST /doctors: admin only; validates; ignores rating / user / id', async () => {
  assert.equal((await call('POST', '/doctors', { body: validDoctor })).status, 401)
  assert.equal((await call('POST', '/doctors', { body: validDoctor, token: patientToken })).status, 403)

  const bad = await call('POST', '/doctors', {
    token: adminToken,
    body: { name: 'ab', specialty: 'سحر', price: 0, availableSlots: ['25:00'], image: 'javascript:alert(1)', email: 'x', phone: 'abc' }
  })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.code, 'VALIDATION_ERROR')
  for (const f of ['name', 'specialty', 'price', 'availableSlots.0', 'image', 'email', 'phone']) assert.ok(bad.body.details[f], f)

  assert.equal((await call('POST', '/doctors', { token: adminToken, body: { name: 'Dr Only Name' } })).status, 400) // price + specialty required

  const fakeUser = String(new mongoose.Types.ObjectId())
  const r = await call('POST', '/doctors', {
    token: adminToken,
    body: { ...validDoctor, rating: 5, user: fakeUser, _id: '507f1f77bcf86cd799439011', id: 'x', yearsExperience: '7', price: '250' }
  })
  assert.equal(r.status, 201)
  assert.equal(r.body.rating, 0)
  assert.equal(r.body.userId, undefined)
  assert.notEqual(r.body.id, '507f1f77bcf86cd799439011')
  assert.equal(r.body.price, 250)
  assert.equal(r.body.status, 'active')

  // it shows up in the public list immediately
  const list = await call('GET', '/doctors')
  assert.ok(list.body.some((d) => d.name === 'Dr New Doctor'))
})

test('POST /doctors without status is created as pending (not public)', async () => {
  const { status, ...noStatus } = validDoctor
  const r = await call('POST', '/doctors', { token: adminToken, body: { ...noStatus, name: 'Dr No Status' } })
  assert.equal(r.status, 201)
  assert.equal(r.body.status, 'pending')
  assert.equal((await call('GET', '/doctors/' + r.body.id)).status, 404)
})

test('PUT /doctors/:id: admin only; edits, approves, clears the image, validates', async () => {
  assert.equal((await call('PUT', '/doctors/' + pendingId, { body: { status: 'active' } })).status, 401)
  assert.equal((await call('PUT', '/doctors/' + pendingId, { body: { status: 'active' }, token: patientToken })).status, 403)
  assert.equal((await call('PUT', '/doctors/507f1f77bcf86cd799439099', { body: { price: 10 }, token: adminToken })).status, 404)
  assert.equal((await call('PUT', '/doctors/' + pendingId, { body: { availableSlots: ['09:00', '09:00'] }, token: adminToken })).status, 400)

  // approve + edit in one request
  const r = await call('PUT', '/doctors/' + pendingId, {
    token: adminToken,
    body: { status: 'active', price: '260', location: 'Giza Clinic', image: 'https://example.com/a.jpg', rating: 5, licenseNumber: 'SECRET-2B' }
  })
  assert.equal(r.status, 200)
  assert.equal(r.body.status, 'active')
  assert.equal(r.body.price, 260)
  assert.equal(r.body.rating, 0) // not editable
  assert.ok((await call('GET', '/doctors/' + pendingId)).status === 200)

  // image: '' removes the picture
  const cleared = await call('PUT', '/doctors/' + pendingId, { token: adminToken, body: { image: '' } })
  assert.equal(cleared.body.image, '')

  // suspend again -> disappears from the public side
  await call('PUT', '/doctors/' + pendingId, { token: adminToken, body: { status: 'pending' } })
  assert.equal((await call('GET', '/doctors/' + pendingId)).status, 404)
})

test('PUT /doctors/:id: renaming a doctor with an account also renames the account', async () => {
  const user = await mkUser('doctor', 'withaccount@example.com', 'Old Name Doctor')
  const doc = await Doctor.create({ user: user._id, name: 'Old Name Doctor', specialty: 'قلب', price: 100, status: 'active' })
  await call('PUT', '/doctors/' + doc.id, { token: adminToken, body: { name: 'New Name Doctor' } })
  assert.equal((await User.findById(user._id)).name, 'New Name Doctor')
})

test('DELETE: admin only, 404 for unknown / malformed', async () => {
  assert.equal((await call('DELETE', '/doctors/' + activeId)).status, 401)
  assert.equal((await call('DELETE', '/doctors/' + activeId, { token: patientToken })).status, 403)
  assert.equal((await call('DELETE', '/doctors/507f1f77bcf86cd799439099', { token: adminToken })).status, 404)
  assert.equal((await call('DELETE', '/doctors/zzz', { token: adminToken })).status, 404)
})

test('DELETE: blocked while upcoming appointments exist; ?cancelAppointments=true cancels them; the account goes too', async () => {
  const patient = await User.findOne({ role: 'patient' })
  const docUser = await mkUser('doctor', 'todelete@example.com', 'Doctor To Delete')
  const doctor = await Doctor.create({ user: docUser._id, name: 'Doctor To Delete', specialty: 'عظام', price: 150, status: 'active' })
  const docToken = await login('todelete@example.com', 'Passw0rd#1')
  assert.equal((await call('GET', '/auth/me', { token: docToken })).status, 200)

  const mk = (date, time, status) =>
    Appointment.create({
      doctor: doctor._id, patient: patient._id, doctorName: doctor.name, doctorSpecialty: doctor.specialty,
      patientName: 'Test Patient', phone: '01012345678', email: 'patient@example.com',
      date, time, status, bookingId: Math.random().toString(36).slice(2, 10).toUpperCase()
    })
  const upcoming1 = await mk('2099-01-01', '09:00', 'مؤكد')
  const upcoming2 = await mk('2099-01-02', '09:00', 'في الانتظار')
  const past = await mk('2000-01-01', '09:00', 'مكتمل')
  const alreadyCancelled = await mk('2099-01-03', '09:00', 'ملغي')

  const blocked = await call('DELETE', '/doctors/' + doctor.id, { token: adminToken })
  assert.equal(blocked.status, 409)
  assert.equal(blocked.body.code, 'HAS_UPCOMING_APPOINTMENTS')
  assert.equal(blocked.body.details.count, 2)
  assert.ok(await Doctor.exists({ _id: doctor._id }), 'doctor must still exist')

  const done = await call('DELETE', '/doctors/' + doctor.id + '?cancelAppointments=true', { token: adminToken })
  assert.equal(done.status, 200)
  assert.deepEqual(done.body, { deleted: true, cancelledAppointments: 2, accountDeleted: true })

  assert.equal((await Appointment.findById(upcoming1._id)).status, 'ملغي')
  assert.equal((await Appointment.findById(upcoming2._id)).status, 'ملغي')
  assert.equal((await Appointment.findById(past._id)).status, 'مكتمل') // history untouched
  assert.equal((await Appointment.findById(alreadyCancelled._id)).status, 'ملغي')
  assert.equal(await Doctor.exists({ _id: doctor._id }), null)
  assert.equal(await User.exists({ _id: docUser._id }), null)
  assert.equal((await call('GET', '/auth/me', { token: docToken })).status, 401) // old token is dead

  assert.equal((await call('DELETE', '/doctors/' + doctor.id, { token: adminToken })).status, 404) // already gone
})

test('DELETE: doctor without appointments or account is simply removed', async () => {
  const doc = await Doctor.create({ name: 'Dr Lonely', specialty: 'أسنان', price: 90, status: 'active' })
  const r = await call('DELETE', '/doctors/' + doc.id, { token: adminToken })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { deleted: true, cancelledAppointments: 0, accountDeleted: false })
})