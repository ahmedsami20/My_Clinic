/**
 * Stage 5A: booking, "my appointments" and booked slots.
 * Own throwaway database (see helpers.js). Needs a real MongoDB.
 *
 * One test needs MongoDB's partial unique index ("a cancelled slot can be booked again"). If you test on a
 * database without partial indexes, run with NO_PARTIAL_INDEX=1 to skip it.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

const uri = testDbUri('appointments')
process.env.MONGODB_URI = uri
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User, Doctor, Appointment } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { hashPassword } = await import('../src/utils/password.js')
const { todayString, addDays } = await import('../src/utils/dates.js')

let server, base
const call = async (method, path, { body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, body: await res.json() }
}
const mkUser = async (role, email) =>
  User.create({ name: 'Test ' + role, email, phone: '01012345678', role, passwordHash: await hashPassword('Passw0rd#1') })
const login = async (email) => (await call('POST', '/auth/login', { body: { email, password: 'Passw0rd#1' } })).body.token

const TODAY = todayString()
const D1 = addDays(TODAY, 10)
const D2 = addDays(TODAY, 11)

let p1, p2, p3, doctorToken, adminToken
let t1, t2, t3
let doc, pendingDoc

const booking = (over = {}) => ({
  doctorId: String(doc._id), patientName: 'Ali Hassan', phone: '01012345678', email: 'ali@example.com',
  date: D1, time: '09:00', notes: 'first visit', locale: 'ar', ...over
})

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`

  p1 = await mkUser('patient', 'p1@example.com')
  p2 = await mkUser('patient', 'p2@example.com')
  p3 = await mkUser('patient', 'p3@example.com')
  await mkUser('doctor', 'doc@example.com')
  await mkUser('admin', 'admin@example.com')
  t1 = await login('p1@example.com')
  t2 = await login('p2@example.com')
  t3 = await login('p3@example.com')
  doctorToken = await login('doc@example.com')
  adminToken = await login('admin@example.com')

  doc = await Doctor.create({
    name: 'Dr Real Name', specialty: 'قلب', location: 'Nile Hospital', price: 300, status: 'active',
    availableSlots: ['09:00', '10:30', '12:00'], image: 'https://example.com/real.jpg'
  })
  pendingDoc = await Doctor.create({ name: 'Dr Pending', specialty: 'عيون', price: 100, status: 'pending' })
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

test('POST /appointments: needs a login, and only patients can book', async () => {
  assert.equal((await call('POST', '/appointments', { body: booking() })).status, 401)
  assert.equal((await call('POST', '/appointments', { body: booking(), token: doctorToken })).status, 403)
  assert.equal((await call('POST', '/appointments', { body: booking(), token: adminToken })).status, 403)
  assert.equal(await Appointment.countDocuments(), 0)
})

test('POST /appointments: success; patient from the token, doctor details from the database', async () => {
  const r = await call('POST', '/appointments', {
    token: t1,
    body: booking({
      // everything below is ignored: the server decides it
      patientId: String(p2._id), status: 'مكتمل', bookingId: 'HACKED', id: 'x',
      doctorName: 'FAKE NAME', doctorSpecialty: 'FAKE', doctorImage: 'https://evil.example/x.png', doctorLocation: 'FAKE'
    })
  })
  assert.equal(r.status, 201)
  assert.equal(r.body.patientId, String(p1._id))
  assert.equal(r.body.doctorId, String(doc._id))
  assert.equal(r.body.status, 'مؤكد')
  assert.notEqual(r.body.bookingId, 'HACKED')
  assert.match(r.body.bookingId, /^[A-F0-9]{10}$/)
  assert.equal(r.body.doctorName, 'Dr Real Name')
  assert.equal(r.body.doctorSpecialty, 'قلب')
  assert.equal(r.body.doctorLocation, 'Nile Hospital')
  assert.equal(r.body.doctorImage, 'https://example.com/real.jpg')
  assert.equal(r.body.date, D1)
  assert.equal(r.body.time, '09:00')
  assert.ok(r.body.id && r.body.createdAt)
})

test('POST /appointments: the same slot twice -> 409 SLOT_TAKEN; other time / other date are fine', async () => {
  const dup = await call('POST', '/appointments', { token: t2, body: booking({ email: 'p2@example.com' }) })
  assert.equal(dup.status, 409)
  assert.equal(dup.body.code, 'SLOT_TAKEN')

  assert.equal((await call('POST', '/appointments', { token: t2, body: booking({ time: '10:30' }) })).status, 201)
  assert.equal((await call('POST', '/appointments', { token: t2, body: booking({ date: D2 }) })).status, 201)
})

test('POST /appointments: invalid data -> 400 with details', async () => {
  const bad = await call('POST', '/appointments', {
    token: t3, body: { doctorId: 'nope', patientName: 'ab', phone: '123', email: 'x', date: '05/12/2026', time: '9am' }
  })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.code, 'VALIDATION_ERROR')
  for (const f of ['doctorId', 'patientName', 'phone', 'email', 'date', 'time']) assert.ok(bad.body.details[f], f)
})

test('POST /appointments: date rules (not today / past / 31 Feb / more than a year ahead)', async () => {
  for (const date of [TODAY, addDays(TODAY, -3), '2026-02-31', addDays(TODAY, 400)]) {
    const r = await call('POST', '/appointments', { token: t3, body: booking({ date }) })
    assert.equal(r.status, 400, date)
    assert.ok(r.body.details.date, date)
  }
  assert.equal((await call('POST', '/appointments', { token: t3, body: booking({ date: addDays(TODAY, 1), time: '12:00' }) })).status, 201) // tomorrow is the earliest
})

test('POST /appointments: a time the doctor does not offer -> 400 details.time', async () => {
  const r = await call('POST', '/appointments', { token: t3, body: booking({ time: '23:45' }) })
  assert.equal(r.status, 400)
  assert.ok(r.body.details.time)
})

test('POST /appointments: unknown, pending or removed doctor -> 404', async () => {
  const ghost = String(new mongoose.Types.ObjectId())
  assert.equal((await call('POST', '/appointments', { token: t3, body: booking({ doctorId: ghost }) })).status, 404)
  assert.equal((await call('POST', '/appointments', { token: t3, body: booking({ doctorId: String(pendingDoc._id) }) })).status, 404)
})

test('POST /appointments: 5 simultaneous requests for one slot -> exactly one wins', async () => {
  const results = await Promise.all(
    [1, 2, 3, 4, 5].map(() => call('POST', '/appointments', { token: t3, body: booking({ date: addDays(TODAY, 20), time: '12:00' }) }))
  )
  const statuses = results.map((r) => r.status).sort()
  assert.deepEqual(statuses, [201, 409, 409, 409, 409])
  assert.equal(await Appointment.countDocuments({ doctor: doc._id, date: addDays(TODAY, 20), time: '12:00' }), 1)
})

test('GET /appointments/mine: only my own appointments, newest date first', async () => {
  assert.equal((await call('GET', '/appointments/mine')).status, 401)
  assert.equal((await call('GET', '/appointments/mine', { token: doctorToken })).status, 403)

  const mine = await call('GET', '/appointments/mine', { token: t2 })
  assert.equal(mine.status, 200)
  assert.equal(mine.body.length, 2)
  assert.ok(mine.body.every((a) => a.patientId === String(p2._id)))
  assert.deepEqual(mine.body.map((a) => a.date), [D2, D1]) // newest first

  const first = await call('GET', '/appointments/mine', { token: t1 })
  assert.equal(first.body.length, 1)
  assert.equal(first.body[0].time, '09:00')
})

test('GET /doctors/:id/booked-slots: public, lists taken times of that date only', async () => {
  const r = await call('GET', `/doctors/${doc._id}/booked-slots?date=${D1}`)
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, ['09:00', '10:30'])
  assert.deepEqual((await call('GET', `/doctors/${doc._id}/booked-slots?date=${D2}`)).body, ['09:00'])
  assert.deepEqual((await call('GET', `/doctors/${doc._id}/booked-slots?date=${addDays(TODAY, 40)}`)).body, [])
  // no personal data in the answer
  assert.ok(r.body.every((x) => typeof x === 'string'))
})

test('GET /doctors/:id/booked-slots: bad date -> 400, pending / unknown / malformed doctor -> 404', async () => {
  assert.equal((await call('GET', `/doctors/${doc._id}/booked-slots`)).status, 400)
  assert.equal((await call('GET', `/doctors/${doc._id}/booked-slots?date=2026-02-31`)).status, 400)
  assert.equal((await call('GET', `/doctors/${pendingDoc._id}/booked-slots?date=${D1}`)).status, 404)
  assert.equal((await call('GET', `/doctors/${new mongoose.Types.ObjectId()}/booked-slots?date=${D1}`)).status, 404)
  assert.equal((await call('GET', `/doctors/zzz/booked-slots?date=${D1}`)).status, 404)
})

test('a cancelled appointment frees its slot (booked-slots + rebooking)', { skip: process.env.NO_PARTIAL_INDEX === '1' }, async () => {
  const date = addDays(TODAY, 30)
  const first = await call('POST', '/appointments', { token: t1, body: booking({ date, time: '09:00' }) })
  assert.equal(first.status, 201)
  await Appointment.updateOne({ _id: first.body.id }, { $set: { status: 'ملغي' } })

  assert.deepEqual((await call('GET', `/doctors/${doc._id}/booked-slots?date=${date}`)).body, [])
  assert.equal((await call('POST', '/appointments', { token: t2, body: booking({ date, time: '09:00' }) })).status, 201)
})

test('booking limiter: the 31st request in an hour by one patient -> 429', async () => {
  // p3 already made several requests above; hit the endpoint (invalid body, still counted) until blocked
  let blocked = null
  for (let i = 0; i < 40 && !blocked; i++) {
    const r = await call('POST', '/appointments', { token: t3, body: {} })
    if (r.status === 429) blocked = r
  }
  assert.ok(blocked, 'expected a 429 within 40 requests')
  assert.equal(blocked.body.code, 'RATE_LIMITED')
  // another patient is not affected
  assert.notEqual((await call('POST', '/appointments', { token: t1, body: {} })).status, 429)
})