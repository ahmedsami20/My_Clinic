/**
 * Stage 5B: a patient edits / deletes an appointment; a doctor sees theirs and records the outcome.
 * Own throwaway database (see helpers.js). Needs a real MongoDB.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

const uri = testDbUri('appointments_manage')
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
const day = (n) => addDays(TODAY, n)

let p1, p2, t1, t2, docAToken, docBToken, noProfileToken
let docA, docB
let seq = 0
// creates an appointment directly (so tests can use dates the booking API would refuse, like today)
const mk = (patient, doctor, date, time, status = 'مؤكد') =>
  Appointment.create({
    doctor: doctor._id, patient: patient._id, doctorName: doctor.name, doctorSpecialty: doctor.specialty,
    patientName: 'Ali Hassan', phone: '01012345678', email: 'ali@example.com', notes: 'original note',
    date, time, status, bookingId: 'T' + String(++seq).padStart(9, '0')
  })
const slots = async (doctor, date) => (await call('GET', `/doctors/${doctor._id}/booked-slots?date=${date}`)).body

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`

  p1 = await mkUser('patient', 'p1@example.com')
  p2 = await mkUser('patient', 'p2@example.com')
  const ua = await mkUser('doctor', 'docA@example.com')
  const ub = await mkUser('doctor', 'docB@example.com')
  await mkUser('doctor', 'noprofile@example.com')
  ;[t1, t2, docAToken, docBToken, noProfileToken] = await Promise.all(
    ['p1@example.com', 'p2@example.com', 'docA@example.com', 'docB@example.com', 'noprofile@example.com'].map(login)
  )

  docA = await Doctor.create({ user: ua._id, name: 'Dr Alpha', specialty: 'قلب', price: 300, status: 'active', availableSlots: ['09:00', '10:30', '12:00'] })
  docB = await Doctor.create({ user: ub._id, name: 'Dr Beta', specialty: 'عيون', price: 200, status: 'active', availableSlots: ['09:00', '10:30'] })
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

// ------------------------------------------------------------------ PUT /appointments/:id
test('PUT: needs a login; only patients; not someone else\'s; bad / unknown ids -> 404', async () => {
  const a = await mk(p1, docA, day(10), '09:00')
  const url = '/appointments/' + a.id
  assert.equal((await call('PUT', url, { body: { notes: 'x' } })).status, 401)
  assert.equal((await call('PUT', url, { body: { notes: 'x' }, token: docAToken })).status, 403)
  assert.equal((await call('PUT', url, { body: { notes: 'x' }, token: t2 })).status, 404) // p2 does not own it
  assert.equal((await call('PUT', '/appointments/zzz', { body: { notes: 'x' }, token: t1 })).status, 404)
  assert.equal((await call('PUT', '/appointments/' + new mongoose.Types.ObjectId(), { body: { notes: 'x' }, token: t1 })).status, 404)
  assert.equal((await Appointment.findById(a._id)).notes, 'original note') // nothing changed
})

test('PUT: edits contact details and notes; ignores status / doctor / patient / bookingId', async () => {
  const a = await mk(p1, docA, day(10), '10:30')
  const r = await call('PUT', '/appointments/' + a.id, {
    token: t1,
    body: {
      patientName: 'Ali Updated', phone: '01099999999', email: 'NEW@Example.com', notes: 'new note',
      status: 'مكتمل', bookingId: 'HACKED', doctorId: String(docB._id), patientId: String(p2._id), doctorName: 'FAKE'
    }
  })
  assert.equal(r.status, 200)
  assert.equal(r.body.patientName, 'Ali Updated')
  assert.equal(r.body.phone, '01099999999')
  assert.equal(r.body.email, 'new@example.com')
  assert.equal(r.body.notes, 'new note')
  assert.equal(r.body.status, 'مؤكد')
  assert.equal(r.body.doctorId, String(docA._id))
  assert.equal(r.body.patientId, String(p1._id))
  assert.equal(r.body.doctorName, 'Dr Alpha')
  assert.notEqual(r.body.bookingId, 'HACKED')
})

test('PUT: keeping the same slot (only notes, or the same date/time sent again) is not a clash with itself', async () => {
  const a = await mk(p1, docA, day(11), '09:00')
  assert.equal((await call('PUT', '/appointments/' + a.id, { token: t1, body: { notes: 'only notes' } })).status, 200)
  assert.equal((await call('PUT', '/appointments/' + a.id, { token: t1, body: { date: day(11), time: '09:00', notes: 'same slot' } })).status, 200)
})

test('PUT: moving to a free slot works, the old slot is freed and the new one is taken', async () => {
  const a = await mk(p1, docA, day(12), '09:00')
  assert.deepEqual(await slots(docA, day(12)), ['09:00'])
  const r = await call('PUT', '/appointments/' + a.id, { token: t1, body: { date: day(13), time: '12:00' } })
  assert.equal(r.status, 200)
  assert.equal(r.body.date, day(13))
  assert.deepEqual(await slots(docA, day(12)), [])
  assert.deepEqual(await slots(docA, day(13)), ['12:00'])
})

test('PUT: moving into a taken slot -> 409 SLOT_TAKEN and nothing changes', async () => {
  await mk(p2, docA, day(14), '10:30')
  const mine = await mk(p1, docA, day(14), '09:00')
  const r = await call('PUT', '/appointments/' + mine.id, { token: t1, body: { time: '10:30' } })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'SLOT_TAKEN')
  assert.equal((await Appointment.findById(mine._id)).time, '09:00')
})

test('PUT: invalid values -> 400 (time not offered, past / today date, bad phone)', async () => {
  const a = await mk(p1, docA, day(15), '09:00')
  const put = (body) => call('PUT', '/appointments/' + a.id, { token: t1, body })
  const badTime = await put({ time: '23:45' })
  assert.equal(badTime.status, 400)
  assert.ok(badTime.body.details.time)
  assert.ok((await put({ date: TODAY })).body.details.date)
  assert.ok((await put({ date: day(-5) })).body.details.date)
  assert.ok((await put({ phone: '123' })).body.details.phone)
  assert.equal((await Appointment.findById(a._id)).time, '09:00')
})

test('PUT: not editable when too close, or not confirmed (cancelled / completed / pending) -> 409 NOT_EDITABLE', async () => {
  const soon = await mk(p1, docA, day(1), '09:00') // starts in less than 24 hours
  const cancelled = await mk(p1, docA, day(20), '09:00', 'ملغي')
  const completed = await mk(p1, docA, day(-30), '09:00', 'مكتمل')
  const pending = await mk(p1, docA, day(21), '09:00', 'في الانتظار')
  for (const a of [soon, cancelled, completed, pending]) {
    const r = await call('PUT', '/appointments/' + a.id, { token: t1, body: { notes: 'late edit' } })
    assert.equal(r.status, 409, a.status + ' ' + a.date)
    assert.equal(r.body.code, 'NOT_EDITABLE')
    assert.equal((await Appointment.findById(a._id)).notes, 'original note')
  }
})

test('PUT: if the doctor was suspended, contact details can change but the slot cannot', async () => {
  const hidden = await Doctor.create({ name: 'Dr Hidden', specialty: 'جلدية', price: 100, status: 'active', availableSlots: ['09:00', '10:30'] })
  const a = await mk(p1, hidden, day(16), '09:00')
  await Doctor.updateOne({ _id: hidden._id }, { $set: { status: 'pending' } })
  assert.equal((await call('PUT', '/appointments/' + a.id, { token: t1, body: { notes: 'still ok' } })).status, 200)
  const moved = await call('PUT', '/appointments/' + a.id, { token: t1, body: { time: '10:30' } })
  assert.equal(moved.status, 409)
  assert.equal(moved.body.code, 'NOT_EDITABLE')
})

// ------------------------------------------------------------------ DELETE /appointments/:id
test('DELETE: needs a login, only patients, only your own', async () => {
  const a = await mk(p1, docA, day(17), '09:00')
  assert.equal((await call('DELETE', '/appointments/' + a.id)).status, 401)
  assert.equal((await call('DELETE', '/appointments/' + a.id, { token: docAToken })).status, 403)
  assert.equal((await call('DELETE', '/appointments/' + a.id, { token: t2 })).status, 404)
  assert.equal((await call('DELETE', '/appointments/zzz', { token: t1 })).status, 404)
  assert.ok(await Appointment.exists({ _id: a._id }))
})

test('DELETE: a confirmed appointment more than 24h away is removed and its slot is free again', async () => {
  const a = await mk(p1, docA, day(18), '10:30')
  assert.deepEqual(await slots(docA, day(18)), ['10:30'])
  const r = await call('DELETE', '/appointments/' + a.id, { token: t1 })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { deleted: true })
  assert.equal(await Appointment.exists({ _id: a._id }), null)
  assert.deepEqual(await slots(docA, day(18)), [])
  assert.equal((await call('DELETE', '/appointments/' + a.id, { token: t1 })).status, 404) // already gone
})

test('DELETE: too close, completed or no-show -> 409 NOT_DELETABLE; cancelled ones can be cleaned up', async () => {
  const soon = await mk(p1, docB, day(1), '09:00')
  const completed = await mk(p1, docB, day(-20), '09:00', 'مكتمل')
  const noShow = await mk(p1, docB, day(-21), '09:00', 'لم يحضر')
  for (const a of [soon, completed, noShow]) {
    const r = await call('DELETE', '/appointments/' + a.id, { token: t1 })
    assert.equal(r.status, 409, a.status)
    assert.equal(r.body.code, 'NOT_DELETABLE')
    assert.ok(await Appointment.exists({ _id: a._id }))
  }
  const cancelled = await mk(p1, docB, day(22), '09:00', 'ملغي')
  assert.equal((await call('DELETE', '/appointments/' + cancelled.id, { token: t1 })).status, 200)
})

// ------------------------------------------------------------------ doctor side
test('GET /appointments/doctor: doctors only; each doctor sees only their own appointments (with patient contact)', async () => {
  const forB = await mk(p2, docB, day(25), '10:30')
  assert.equal((await call('GET', '/appointments/doctor')).status, 401)
  assert.equal((await call('GET', '/appointments/doctor', { token: t1 })).status, 403)

  const a = await call('GET', '/appointments/doctor', { token: docAToken })
  assert.equal(a.status, 200)
  assert.ok(a.body.length > 3)
  assert.ok(a.body.every((x) => x.doctorId === String(docA._id)))
  assert.ok(a.body.every((x) => x.phone && x.email && x.patientName))
  const dates = a.body.map((x) => x.date)
  assert.deepEqual(dates, [...dates].sort().reverse()) // newest first

  const b = await call('GET', '/appointments/doctor', { token: docBToken })
  assert.ok(b.body.some((x) => x.id === forB.id))
  assert.ok(b.body.every((x) => x.doctorId === String(docB._id)))
  assert.ok(!b.body.some((x) => x.doctorId === String(docA._id)))
})

test('GET /appointments/doctor: a doctor account without a profile gets an empty list', async () => {
  const r = await call('GET', '/appointments/doctor', { token: noProfileToken })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, [])
})

test('PATCH /appointments/:id/status: completed / no-show, once, by the right doctor, not before the day', async () => {
  const todayA = await mk(p1, docA, TODAY, '09:00')
  const todayB = await mk(p1, docA, TODAY, '10:30')
  const future = await mk(p1, docA, day(30), '09:00')
  const cancelled = await mk(p1, docA, day(31), '09:00', 'ملغي')
  const patch = (id, status, token) => call('PATCH', `/appointments/${id}/status`, { token, body: { status } })

  assert.equal((await patch(todayA.id, 'مكتمل')).status, 401)
  assert.equal((await patch(todayA.id, 'مكتمل', t1)).status, 403) // a patient cannot
  assert.equal((await patch(todayA.id, 'مكتمل', docBToken)).status, 404) // another doctor's appointment
  assert.equal((await patch('zzz', 'مكتمل', docAToken)).status, 404)

  const bad = await patch(todayA.id, 'ملغي', docAToken) // only completed / no-show are allowed here
  assert.equal(bad.status, 400)
  assert.ok(bad.body.details.status)

  const done = await patch(todayA.id, 'مكتمل', docAToken)
  assert.equal(done.status, 200)
  assert.equal(done.body.status, 'مكتمل')
  const noShow = await patch(todayB.id, 'لم يحضر', docAToken)
  assert.equal(noShow.body.status, 'لم يحضر')

  const again = await patch(todayA.id, 'لم يحضر', docAToken) // already recorded
  assert.equal(again.status, 409)
  assert.equal(again.body.code, 'INVALID_TRANSITION')
  assert.equal((await patch(cancelled.id, 'مكتمل', docAToken)).body.code, 'INVALID_TRANSITION')

  const early = await patch(future.id, 'مكتمل', docAToken)
  assert.equal(early.status, 409)
  assert.equal(early.body.code, 'TOO_EARLY')
  assert.equal((await Appointment.findById(future._id)).status, 'مؤكد')
})

test('a completed appointment can no longer be edited or deleted by the patient', async () => {
  const a = await mk(p1, docB, day(2), '10:30') // a real future one
  await Appointment.updateOne({ _id: a._id }, { $set: { status: 'مكتمل' } })
  assert.equal((await call('PUT', '/appointments/' + a.id, { token: t1, body: { notes: 'x' } })).body.code, 'NOT_EDITABLE')
  assert.equal((await call('DELETE', '/appointments/' + a.id, { token: t1 })).body.code, 'NOT_DELETABLE')
})