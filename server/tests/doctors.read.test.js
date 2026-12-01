/**
 * Stage 4A: public doctors listing + admin view (?all=true). Own throwaway database (see helpers.js).
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'

import { testDbUri } from './helpers.js'

const uri = testDbUri('doctors_read')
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

test('public list: active doctors only, public fields only', async () => {
  const r = await call('GET', '/doctors')
  assert.equal(r.status, 200)
  assert.equal(r.body.length, 2)
  assert.ok(r.body.every((d) => d.status === 'active'))
  assert.ok(r.body.every((d) => d.id && d.licenseNumber === undefined && d.userId === undefined))
  assert.ok(!r.body.some((d) => d.name === 'Dr Pending One'))
})

test('public list: filter by specialty and by name', async () => {
  const eyes = await call('GET', '/doctors?specialty=' + encodeURIComponent('عيون'))
  assert.deepEqual(eyes.body.map((d) => d.name), ['Dr Sara Active']) // the pending eye doctor stays hidden

  const byName = await call('GET', '/doctors?q=AHMED')
  assert.deepEqual(byName.body.map((d) => d.name), ['Dr Ahmed Ali'])
})

test('public list: bad filters are rejected, injection attempts do nothing', async () => {
  assert.equal((await call('GET', '/doctors?specialty=%D8%B3%D8%AD%D8%B1')).status, 400) // not a real specialty
  assert.equal((await call('GET', '/doctors?specialty[$ne]=x')).status, 400) // operator object
  assert.equal((await call('GET', '/doctors?q=' + 'a'.repeat(51))).status, 400)
  const regexBomb = await call('GET', '/doctors?q=' + encodeURIComponent('.*'))
  assert.equal(regexBomb.status, 200)
  assert.equal(regexBomb.body.length, 0) // ".*" is searched literally, it does not match everything
})

test('GET /doctors/:id: active ok; pending, missing and malformed ids are 404', async () => {
  const ok = await call('GET', '/doctors/' + activeId)
  assert.equal(ok.status, 200)
  assert.equal(ok.body.name, 'Dr Ahmed Ali')
  assert.equal(ok.body.licenseNumber, undefined)

  assert.equal((await call('GET', '/doctors/' + pendingId)).status, 404)
  assert.equal((await call('GET', '/doctors/507f1f77bcf86cd799439099')).status, 404)
  assert.equal((await call('GET', '/doctors/not-an-id')).status, 404)
})

test('?all=true: admin only (401 without token, 403 for a patient), admin sees everything', async () => {
  assert.equal((await call('GET', '/doctors?all=true')).status, 401)
  assert.equal((await call('GET', '/doctors?all=true', { token: patientToken })).status, 403)

  const r = await call('GET', '/doctors?all=true', { token: adminToken })
  assert.equal(r.status, 200)
  assert.equal(r.body.length, 3)
  assert.equal(r.body[0].status, 'pending') // pending first
  assert.equal(r.body[0].licenseNumber, 'SECRET-2')

  // all=false behaves like the public list, for anyone
  assert.equal((await call('GET', '/doctors?all=false')).body.length, 2)
})