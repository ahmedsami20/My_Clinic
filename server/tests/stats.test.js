/**
 * GET /api/stats: the live numbers of the home page.
 * Own throwaway database (see helpers.js). Needs a real MongoDB.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

process.env.MONGODB_URI = testDbUri('stats')
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'
process.env.STATS_CACHE_SECONDS = '0' // always fresh in the tests

const { default: app } = await import('../src/app.js')
const { User, Doctor, Appointment, Rating } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { hashPassword } = await import('../src/utils/password.js')

let server, base
const stats = async () => {
  const res = await fetch(base + '/stats')
  return { status: res.status, body: await res.json(), headers: res.headers }
}
const mkUser = (email) => User.create({ name: 'Test User', email, phone: '01012345678', passwordHash: 'x'.repeat(60) })

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init(), Rating.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
  void hashPassword
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

test('empty system: zeros everywhere, every specialty is listed', async () => {
  const r = await stats()
  assert.equal(r.status, 200)
  assert.equal(r.body.doctors, 0)
  assert.equal(r.body.appointments, 0)
  assert.equal(r.body.satisfiedPatients, 0)
  assert.equal(r.body.specialties, 0)
  assert.deepEqual(Object.keys(r.body.bySpecialty).sort(), ['أسنان', 'أطفال', 'جلدية', 'طب عام', 'عظام', 'عيون', 'قلب', 'نساء وولادة'].sort())
  assert.ok(Object.values(r.body.bySpecialty).every((n) => n === 0))
  assert.ok(!Number.isNaN(Date.parse(r.body.updatedAt)))
})

test('public: no login needed, short cache header, aggregates only', async () => {
  const r = await stats()
  assert.equal(r.status, 200)
  assert.match(r.headers.get('cache-control'), /public/)
  assert.deepEqual(Object.keys(r.body).sort(), ['appointments', 'bySpecialty', 'doctors', 'satisfiedPatients', 'specialties', 'updatedAt'])
})

let docA, docB
test('only APPROVED doctors are counted, per specialty', async () => {
  docA = await Doctor.create({ name: 'Dr One', specialty: 'قلب', price: 100, status: 'active' })
  await Doctor.create({ name: 'Dr Two', specialty: 'قلب', price: 100, status: 'active' })
  docB = await Doctor.create({ name: 'Dr Three', specialty: 'عيون', price: 100, status: 'active' })
  await Doctor.create({ name: 'Dr Pending', specialty: 'أسنان', price: 100, status: 'pending' }) // not counted

  const r = (await stats()).body
  assert.equal(r.doctors, 3)
  assert.equal(r.bySpecialty['قلب'], 2)
  assert.equal(r.bySpecialty['عيون'], 1)
  assert.equal(r.bySpecialty['أسنان'], 0)
  assert.equal(r.specialties, 2) // specialties that have at least one approved doctor
})

test('it is LIVE: approving, adding and deleting doctors changes the numbers immediately', async () => {
  await Doctor.updateOne({ name: 'Dr Pending' }, { $set: { status: 'active' } })
  let r = (await stats()).body
  assert.equal(r.doctors, 4)
  assert.equal(r.bySpecialty['أسنان'], 1)
  assert.equal(r.specialties, 3)

  await Doctor.deleteOne({ name: 'Dr Pending' })
  r = (await stats()).body
  assert.equal(r.doctors, 3)
  assert.equal(r.specialties, 2)
})

test('appointments: counts booked ones, not cancelled', async () => {
  const patient = await mkUser('p@example.com')
  const mk = (status, i) =>
    Appointment.create({
      doctor: docA._id, patient: patient._id, doctorName: 'Dr One', doctorSpecialty: 'قلب', patientName: 'Test Patient',
      phone: '01012345678', email: 'x@example.com', date: `2099-01-0${i}`, time: '09:00', status, bookingId: 'ST0000000' + i
    })
  await mk('مؤكد', 1)
  await mk('في الانتظار', 2)
  await mk('مكتمل', 3)
  await mk('لم يحضر', 4)
  await mk('ملغي', 5) // cancelled: not counted
  assert.equal((await stats()).body.appointments, 4)
})

test('satisfied patients = distinct patients with at least one 4-5 star rating', async () => {
  const p1 = await mkUser('s1@example.com')
  const p2 = await mkUser('s2@example.com')
  const p3 = await mkUser('s3@example.com')
  const appt = (patient, i) =>
    Appointment.create({
      doctor: docB._id, patient: patient._id, doctorName: 'Dr Three', doctorSpecialty: 'عيون', patientName: 'Test Patient',
      phone: '01012345678', email: 'x@example.com', date: `2000-02-0${i}`, time: '09:00', status: 'مكتمل', bookingId: 'SA0000000' + i
    })
  const [a1, a2, a3, a4] = [await appt(p1, 1), await appt(p1, 2), await appt(p2, 3), await appt(p3, 4)]
  const rate = (a, patient, rating) => Rating.create({ appointment: a._id, doctor: docB._id, patient: patient._id, rating })

  await rate(a1, p1, 5)
  await rate(a2, p1, 4) // same patient again: still counts once
  await rate(a3, p2, 4)
  await rate(a4, p3, 3) // 3 stars: not "satisfied"
  assert.equal((await stats()).body.satisfiedPatients, 2)

  await Rating.updateOne({ appointment: a4._id }, { $set: { rating: 5 } })
  assert.equal((await stats()).body.satisfiedPatients, 3)
})

test('with a cache time the numbers are reused, then refreshed', async () => {
  // re-import the controller with a 1 second cache (separate module instance via query string)
  process.env.STATS_CACHE_SECONDS = '1'
  const configModule = await import('../src/config/env.js')
  configModule.config.statsCacheSeconds = 1
  const before = (await stats()).body.doctors
  await Doctor.create({ name: 'Dr Late', specialty: 'عظام', price: 100, status: 'active' })
  assert.equal((await stats()).body.doctors, before) // still the cached value
  await new Promise((r) => setTimeout(r, 1100))
  assert.equal((await stats()).body.doctors, before + 1) // refreshed after the cache time
})