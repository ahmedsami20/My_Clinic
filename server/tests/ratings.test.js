/**
 * Ratings: a patient rates a doctor after a COMPLETED appointment; the doctor's average is computed.
 * Own throwaway database (see helpers.js). Needs a real MongoDB.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

process.env.MONGODB_URI = testDbUri('ratings')
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User, Doctor, Appointment, Rating } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { hashPassword } = await import('../src/utils/password.js')
const { addDays, todayString } = await import('../src/utils/dates.js')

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

let seq = 0
let doctor, p1, p2, p3, t1, t2, t3
const mk = (patient, status = 'مكتمل', dayOffset = -seq - 1) =>
  Appointment.create({
    doctor: doctor._id, patient: patient._id, doctorName: doctor.name, doctorSpecialty: doctor.specialty,
    patientName: 'Test Patient', phone: '01012345678', email: 'x@example.com',
    date: addDays(todayString(), dayOffset - seq), time: '09:00', status, bookingId: 'R' + String(++seq).padStart(9, '0')
  })
const rate = (appointment, body, token) => call('PUT', `/appointments/${appointment.id}/rating`, { body, token })
const doctorNow = async () => (await call('GET', '/doctors/' + doctor.id)).body

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init(), Rating.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
  p1 = await mkUser('patient', 'p1@example.com')
  p2 = await mkUser('patient', 'p2@example.com')
  p3 = await mkUser('patient', 'p3@example.com')
  const du = await mkUser('doctor', 'doc@example.com')
  ;[t1, t2, t3] = await Promise.all(['p1@example.com', 'p2@example.com', 'p3@example.com'].map(login))
  void du
  doctor = await Doctor.create({ name: 'Dr Rated', specialty: 'قلب', price: 200, status: 'active', rating: 4.9, ratingCount: 99 }) // fake numbers on purpose
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

test('a doctor with no ratings: the public profile shows rating and count from the data (here the fake ones we inserted)', async () => {
  const d = await doctorNow()
  assert.equal(d.rating, 4.9)
  assert.equal(d.ratingCount, 99)
})

test('PUT rating: needs a login and a patient; not someone else\'s appointment; bad id', async () => {
  const a = await mk(p1)
  assert.equal((await rate(a, { rating: 5 })).status, 401)
  assert.equal((await rate(a, { rating: 5 }, t2)).status, 404) // p2 does not own it
  assert.equal((await call('PUT', '/appointments/zzz/rating', { body: { rating: 5 }, token: t1 })).status, 404)
  assert.equal(await Rating.countDocuments(), 0)
})

test('PUT rating: only a COMPLETED appointment can be rated', async () => {
  for (const status of ['مؤكد', 'في الانتظار', 'ملغي', 'لم يحضر']) {
    const a = await mk(p1, status)
    const r = await rate(a, { rating: 5 }, t1)
    assert.equal(r.status, 409, status)
    assert.equal(r.body.code, 'NOT_RATEABLE')
  }
  assert.equal(await Rating.countDocuments(), 0)
})

test('PUT rating: validation (1-5 whole numbers, comment up to 300 characters)', async () => {
  const a = await mk(p1)
  for (const body of [{ rating: 0 }, { rating: 6 }, { rating: 2.5 }, { rating: 'abc' }, {}, { rating: 5, comment: 'x'.repeat(301) }]) {
    const r = await rate(a, body, t1)
    assert.equal(r.status, 400, JSON.stringify(body).slice(0, 40))
    assert.equal(r.body.code, 'VALIDATION_ERROR')
  }
  assert.equal(await Rating.countDocuments(), 0)
})

test('the first rating replaces the placeholder numbers: average and count are computed from real ratings', async () => {
  const a = await mk(p1)
  const r = await rate(a, { rating: 5, comment: '  great doctor  ' }, t1)
  assert.equal(r.status, 200)
  assert.equal(r.body.rating, 5)
  assert.equal(r.body.comment, 'great doctor')
  assert.equal(r.body.patientId, String(p1._id))
  assert.deepEqual(r.body.doctorRating, { rating: 5, ratingCount: 1 })
  const d = await doctorNow()
  assert.equal(d.rating, 5)
  assert.equal(d.ratingCount, 1)
})

test('several patients: the average is rounded to one decimal', async () => {
  const a2 = await mk(p2)
  const a3 = await mk(p3)
  await rate(a2, { rating: 4 }, t2)
  const r = await rate(a3, { rating: 4 }, t3)
  assert.deepEqual(r.body.doctorRating, { rating: 4.3, ratingCount: 3 }) // (5 + 4 + 4) / 3 = 4.333...
  const d = await doctorNow()
  assert.equal(d.rating, 4.3)
  assert.equal(d.ratingCount, 3)
})

test('rating the same appointment again UPDATES it (still one rating per appointment)', async () => {
  const a = await mk(p1)
  await rate(a, { rating: 1 }, t1)
  const before = await doctorNow()
  const again = await rate(a, { rating: 5, comment: 'changed my mind' }, t1)
  assert.equal(again.status, 200)
  assert.equal(await Rating.countDocuments({ appointment: a._id }), 1)
  const after = await doctorNow()
  assert.equal(after.ratingCount, before.ratingCount) // same count
  assert.ok(after.rating > before.rating) // higher average
  assert.equal((await Rating.findOne({ appointment: a._id })).comment, 'changed my mind')
})

test('two simultaneous first ratings of one appointment end as ONE rating', async () => {
  const a = await mk(p2)
  const results = await Promise.all([rate(a, { rating: 3 }, t2), rate(a, { rating: 4 }, t2), rate(a, { rating: 5 }, t2)])
  assert.ok(results.every((r) => r.status === 200), results.map((r) => r.status).join())
  assert.equal(await Rating.countDocuments({ appointment: a._id }), 1)
  const total = await Rating.countDocuments()
  assert.equal((await doctorNow()).ratingCount, total)
})

test('GET /appointments/mine includes myRating (or null) for each appointment', async () => {
  const rated = await mk(p3)
  const notRated = await mk(p3)
  await rate(rated, { rating: 2, comment: 'meh' }, t3)
  const r = await call('GET', '/appointments/mine', { token: t3 })
  assert.equal(r.status, 200)
  const byId = Object.fromEntries(r.body.map((a) => [a.id, a]))
  assert.equal(byId[rated.id].myRating.rating, 2)
  assert.equal(byId[rated.id].myRating.comment, 'meh')
  assert.equal(byId[notRated.id].myRating, null)
  // another patient never sees my rating on their own list
  const other = await call('GET', '/appointments/mine', { token: t1 })
  assert.ok(!other.body.some((a) => a.id === rated.id))
})

test('DELETE rating: removes it and recalculates; 404 when there is none; other patients cannot', async () => {
  const a = await mk(p1)
  await rate(a, { rating: 1 }, t1)
  const before = await doctorNow()

  assert.equal((await call('DELETE', `/appointments/${a.id}/rating`)).status, 401)
  assert.equal((await call('DELETE', `/appointments/${a.id}/rating`, { token: t2 })).status, 404)

  const r = await call('DELETE', `/appointments/${a.id}/rating`, { token: t1 })
  assert.equal(r.status, 200)
  assert.equal(r.body.deleted, true)
  assert.equal(r.body.doctorRating.ratingCount, before.ratingCount - 1)
  assert.equal(await Rating.countDocuments({ appointment: a._id }), 0)
  assert.equal((await call('DELETE', `/appointments/${a.id}/rating`, { token: t1 })).status, 404)
})

test('deleting the LAST rating brings the doctor back to 0 / no ratings', async () => {
  const solo = await Doctor.create({ name: 'Dr Solo', specialty: 'عيون', price: 100, status: 'active' })
  const a = await Appointment.create({
    doctor: solo._id, patient: p1._id, doctorName: solo.name, doctorSpecialty: solo.specialty, patientName: 'Test Patient',
    phone: '01012345678', email: 'x@example.com', date: addDays(todayString(), -50), time: '09:00', status: 'مكتمل', bookingId: 'SOLO000001'
  })
  await call('PUT', `/appointments/${a.id}/rating`, { body: { rating: 4 }, token: t1 })
  assert.equal((await call('GET', '/doctors/' + solo.id)).body.rating, 4)
  await call('DELETE', `/appointments/${a.id}/rating`, { token: t1 })
  const d = (await call('GET', '/doctors/' + solo.id)).body
  assert.equal(d.rating, 0)
  assert.equal(d.ratingCount, 0)
})

test('a doctor that was removed cannot be rated any more', async () => {
  const gone = await Doctor.create({ name: 'Dr Gone', specialty: 'عظام', price: 100, status: 'active' })
  const a = await Appointment.create({
    doctor: gone._id, patient: p1._id, doctorName: gone.name, doctorSpecialty: gone.specialty, patientName: 'Test Patient',
    phone: '01012345678', email: 'x@example.com', date: addDays(todayString(), -60), time: '09:00', status: 'مكتمل', bookingId: 'GONE000001'
  })
  await Doctor.deleteOne({ _id: gone._id })
  const r = await call('PUT', `/appointments/${a.id}/rating`, { body: { rating: 5 }, token: t1 })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'NOT_RATEABLE')
})

test('admin can NOT set a doctor\'s rating by hand', async () => {
  await mkUser('admin', 'admin@example.com')
  const adminToken = await login('admin@example.com')
  const before = await doctorNow()
  const r = await call('PUT', '/doctors/' + doctor.id, { token: adminToken, body: { rating: 1, ratingCount: 1, price: 210 } })
  assert.equal(r.status, 200)
  assert.equal(r.body.price, 210)
  assert.equal(r.body.rating, before.rating)
  assert.equal(r.body.ratingCount, before.ratingCount)
})