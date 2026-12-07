/**
 * Booking e-mails: confirmation / change notice when booking, and the reminder job (the day before).
 * Fake mail transport: nothing is really sent. Own throwaway database (see helpers.js).
 */
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

process.env.MONGODB_URI = testDbUri('appointment_emails')
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User, Doctor, Appointment, EmailClaim } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { config } = await import('../src/config/env.js')
const { hashPassword } = await import('../src/utils/password.js')
const { todayString, addDays, hourInZone } = await import('../src/utils/dates.js')
const { runReminderJob } = await import('../src/jobs/reminders.js')
const mailer = await import('../src/services/mailer.js')

const outbox = []
let failing = false
const transport = {
  sendMail: async (message) => {
    if (failing) throw Object.assign(new Error('SMTP down'), { code: 'ECONNECTION' })
    outbox.push(message)
    return { messageId: 'm' + outbox.length }
  }
}

let server, base, token, patient, doctor
const call = async (method, path, { body, token: t } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, body: await res.json() }
}
const TODAY = todayString()
const booking = (over = {}) => ({
  doctorId: String(doctor._id), patientName: 'Ali Hassan', phone: '01012345678', email: 'contact@example.com',
  date: addDays(TODAY, 10), time: '09:00', locale: 'ar', ...over
})
/** A moment that is HH:00 in Egypt on today's Egypt date (works in winter and summer time). */
const cairoAt = (hour) => {
  const base = Date.parse(`${TODAY}T00:00:00Z`)
  for (let h = -3; h < 30; h++) {
    const d = new Date(base + h * 3600 * 1000)
    if (todayString(config.timezone, d) === TODAY && hourInZone(config.timezone, d) === hour) return d
  }
  throw new Error('no such moment')
}
const REF = cairoAt(10) // the "now" the reminder job is given in these tests; booking ages are measured from it
let seq = 0
/** An appointment made "long ago" (so the reminder job does not skip it as a fresh booking). */
async function mkAppt({ date, status = 'مؤكد', ageHours = 48, time = '09:00', email = 'patient@example.com', locale = 'ar' }) {
  const a = await Appointment.create({
    doctor: doctor._id, patient: patient._id, doctorName: doctor.name, doctorSpecialty: doctor.specialty, doctorLocation: 'Nile Hospital',
    patientName: 'Test Patient', phone: '01012345678', email, date, time, status, locale, bookingId: 'E' + String(++seq).padStart(9, '0')
  })
  // createdAt is immutable for Mongoose, so make the booking "old" through the raw collection
  await Appointment.collection.updateOne({ _id: a._id }, { $set: { createdAt: new Date(REF.getTime() - ageHours * 3600 * 1000) } })
  return Appointment.findById(a._id)
}

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init(), EmailClaim.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
  patient = await User.create({ name: 'Test Patient', email: 'patient@example.com', phone: '01012345678', role: 'patient', passwordHash: await hashPassword('Passw0rd#1') })
  token = (await call('POST', '/auth/login', { body: { email: 'patient@example.com', password: 'Passw0rd#1' } })).body.token
  doctor = await Doctor.create({
    name: 'د. أحمد علي', nameEn: 'Dr. Ahmed Ali', specialty: 'قلب', location: 'مستشفى النيل', locationEn: 'Nile Hospital',
    price: 300, status: 'active', availableSlots: ['09:00', '10:30', '12:00']
  })
})

beforeEach(async () => {
  outbox.length = 0
  failing = false
  config.bookingEmails = true
  config.remindersEnabled = true
  mailer.setTransport(transport)
  await Appointment.deleteMany({})
  await EmailClaim.deleteMany({})
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

// ------------------------------------------------------------------ confirmation
test('booking sends a confirmation to the e-mail written on the booking, with all the details', async () => {
  const r = await call('POST', '/appointments', { token, body: booking() })
  assert.equal(r.status, 201)
  await mailer.idle()
  assert.equal(outbox.length, 1)
  const mail = outbox[0]
  assert.equal(mail.to, 'contact@example.com') // the contact e-mail of the booking, not the account's
  assert.match(mail.subject, /تم تأكيد حجزك/)
  for (const part of ['د. أحمد علي', 'قلب', '09:00', r.body.bookingId, 'مستشفى النيل']) assert.ok(mail.text.includes(part), part)
  assert.ok(mail.text.includes(`${config.clientUrl}/my-appointments`))
  assert.match(mail.html, /dir="rtl"/)
})

test('an English booking gets an English e-mail with the English doctor name and specialty', async () => {
  const r = await call('POST', '/appointments', { token, body: booking({ locale: 'en', date: addDays(TODAY, 11) }) })
  await mailer.idle()
  const mail = outbox[0]
  assert.match(mail.subject, /Your booking is confirmed/)
  assert.ok(mail.text.includes('Dr. Ahmed Ali'))
  assert.ok(mail.text.includes('Cardiology'))
  assert.ok(mail.text.includes('Nile Hospital'))
  assert.ok(mail.text.includes(r.body.bookingId))
  assert.match(mail.html, /dir="ltr"/)
})

test('text typed by the patient is escaped in the HTML of the e-mail', async () => {
  await call('POST', '/appointments', { token, body: booking({ patientName: 'Evil <script>alert(1)</script> Name', date: addDays(TODAY, 12) }) })
  await mailer.idle()
  assert.ok(!outbox[0].html.includes('<script>'))
  assert.ok(outbox[0].html.includes('&lt;script&gt;'))
})

test('the booking works even if the mail server is down, or e-mail is not configured, or switched off', async () => {
  const realError = console.error
  console.error = () => {}
  failing = true
  const down = await call('POST', '/appointments', { token, body: booking({ date: addDays(TODAY, 13) }) })
  await mailer.idle()
  console.error = realError
  assert.equal(down.status, 201)
  assert.equal(await Appointment.countDocuments({ _id: down.body.id }), 1)

  failing = false
  mailer.setTransport(null)
  const realLog = console.log
  console.log = () => {}
  const unconfigured = await call('POST', '/appointments', { token, body: booking({ date: addDays(TODAY, 14) }) })
  await mailer.idle()
  console.log = realLog
  assert.equal(unconfigured.status, 201)

  mailer.setTransport(transport)
  config.bookingEmails = false
  const off = await call('POST', '/appointments', { token, body: booking({ date: addDays(TODAY, 15) }) })
  await mailer.idle()
  assert.equal(off.status, 201)
  assert.equal(outbox.length, 0) // nothing was sent in any of the three cases
})

// ------------------------------------------------------------------ change notice
test('moving the appointment sends an "updated" notice; changing only the notes does not', async () => {
  const made = (await call('POST', '/appointments', { token, body: booking({ date: addDays(TODAY, 20) }) })).body
  await mailer.idle()
  outbox.length = 0

  assert.equal((await call('PUT', `/appointments/${made.id}`, { token, body: { notes: 'only a note' } })).status, 200)
  await mailer.idle()
  assert.equal(outbox.length, 0)

  assert.equal((await call('PUT', `/appointments/${made.id}`, { token, body: { time: '10:30' } })).status, 200)
  await mailer.idle()
  assert.equal(outbox.length, 1)
  assert.match(outbox[0].subject, /تم تعديل موعدك/)
  assert.ok(outbox[0].text.includes('10:30'))
})

// ------------------------------------------------------------------ reminder job
test('REMINDER: tomorrow\'s and today\'s confirmed appointments get ONE reminder each; nothing else does', async () => {
  const tomorrow = await mkAppt({ date: addDays(TODAY, 1), email: 'tomorrow@example.com' })
  const today = await mkAppt({ date: TODAY, email: 'today@example.com', time: '10:30' })
  await mkAppt({ date: addDays(TODAY, 1), status: 'ملغي', email: 'cancelled@example.com', time: '12:00' })
  await mkAppt({ date: addDays(TODAY, 1), status: 'مكتمل', email: 'done@example.com', time: '02:00' })
  await mkAppt({ date: addDays(TODAY, 2), email: 'later@example.com' })
  await mkAppt({ date: addDays(TODAY, 1), ageHours: 1, email: 'fresh@example.com', time: '03:30' }) // booked an hour ago

  const run1 = await runReminderJob({ now: cairoAt(10) })
  assert.equal(run1.sent, 2)
  await mailer.idle()
  assert.deepEqual(outbox.map((m) => m.to).sort(), ['today@example.com', 'tomorrow@example.com'])
  assert.match(outbox.find((m) => m.to === 'tomorrow@example.com').subject, /غدًا/)
  assert.match(outbox.find((m) => m.to === 'today@example.com').subject, /اليوم/)
  assert.ok((await Appointment.findById(tomorrow._id)).reminderSentAt)
  assert.ok((await Appointment.findById(today._id)).reminderSentAt)

  const run2 = await runReminderJob({ now: cairoAt(11) })
  assert.equal(run2.sent, 0) // never twice
  assert.equal(outbox.length, 2)
})

test('REMINDER: only between 9 and 21 Egypt time', async () => {
  await mkAppt({ date: addDays(TODAY, 1) })
  for (const hour of [3, 8, 21, 23]) {
    const r = await runReminderJob({ now: cairoAt(hour) })
    assert.equal(r.skipped, 'outside-hours', `hour ${hour}`)
  }
  assert.equal(outbox.length, 0)
  assert.equal((await runReminderJob({ now: cairoAt(9) })).sent, 1) // the first allowed hour
})

test('REMINDER: a booking made less than 12 hours ago waits (the patient just got the confirmation)', async () => {
  await mkAppt({ date: addDays(TODAY, 1), ageHours: 5 })
  assert.equal((await runReminderJob({ now: REF })).sent, 0)
  await Appointment.collection.updateMany({}, { $set: { createdAt: new Date(REF.getTime() - 13 * 3600 * 1000) } })
  assert.equal((await runReminderJob({ now: cairoAt(10) })).sent, 1)
})

test('REMINDER: two runs at the SAME moment (two servers) still send one e-mail per appointment', async () => {
  for (let i = 0; i < 4; i++) await mkAppt({ date: addDays(TODAY, 1), email: `p${i}@example.com`, time: ['09:00', '10:30', '12:00', '02:00'][i] })
  const runs = await Promise.all([runReminderJob({ now: cairoAt(10) }), runReminderJob({ now: cairoAt(10) }), runReminderJob({ now: cairoAt(10) })])
  await mailer.idle()
  assert.equal(runs.reduce((n, r) => n + r.sent, 0), 4)
  assert.equal(outbox.length, 4)
  assert.equal(new Set(outbox.map((m) => m.to)).size, 4)
})

test('REMINDER: a failed send is retried at the next run, but only 3 times', async () => {
  const a = await mkAppt({ date: addDays(TODAY, 1) })
  const realError = console.error
  console.error = () => {}
  failing = true
  for (let i = 1; i <= 5; i++) {
    const r = await runReminderJob({ now: cairoAt(10) })
    assert.equal(r.failed, i <= 3 ? 1 : 0, `run ${i}`) // runs 4 and 5 do not even try
  }
  console.error = realError
  assert.equal((await Appointment.findById(a._id)).reminderAttempts, 3)
  assert.equal(await EmailClaim.countDocuments(), 0) // every failed claim was released
  assert.equal(outbox.length, 0)

  // a different appointment: fails once, then succeeds on the next run
  await Appointment.deleteMany({})
  await mkAppt({ date: addDays(TODAY, 1), email: 'retry@example.com' })
  console.error = () => {}
  failing = true
  assert.equal((await runReminderJob({ now: cairoAt(10) })).failed, 1)
  failing = false
  console.error = realError
  assert.equal((await runReminderJob({ now: cairoAt(10) })).sent, 1)
  assert.equal(outbox.at(-1).to, 'retry@example.com')
})

test('REMINDER: an appointment that is MOVED gets a new reminder for its new day', async () => {
  const a = await mkAppt({ date: addDays(TODAY, 1), time: '09:00' })
  assert.equal((await runReminderJob({ now: cairoAt(10) })).sent, 1)
  // the patient moves it (simulating the edit endpoint's reset) to a time that is again tomorrow
  await Appointment.updateOne({ _id: a._id }, { $set: { time: '10:30', reminderAttempts: 0 }, $unset: { reminderSentAt: 1 } })
  assert.equal((await runReminderJob({ now: cairoAt(10) })).sent, 1) // different key (new time): allowed
  assert.equal((await runReminderJob({ now: cairoAt(10) })).sent, 0)
})

test('REMINDER: respects the switches (e-mail off / reminders off / e-mail not configured)', async () => {
  await mkAppt({ date: addDays(TODAY, 1) })
  config.remindersEnabled = false
  assert.equal((await runReminderJob({ now: cairoAt(10) })).skipped, 'disabled')
  config.remindersEnabled = true
  config.bookingEmails = false
  assert.equal((await runReminderJob({ now: cairoAt(10) })).skipped, 'disabled')
  config.bookingEmails = true
  mailer.setTransport(null)
  assert.equal((await runReminderJob({ now: cairoAt(10) })).skipped, 'email-not-configured')
  assert.equal(outbox.length, 0)
  assert.equal(await Appointment.countDocuments({ reminderSentAt: mongoose.trusted({ $ne: null }) }), 0) // nothing was marked as sent
})

test('the reminder e-mail itself: details, English version, link, and no private fields in the API', async () => {
  const en = await mkAppt({ date: addDays(TODAY, 1), locale: 'en', email: 'en@example.com' })
  await runReminderJob({ now: cairoAt(10) })
  await mailer.idle()
  const mail = outbox[0]
  assert.match(mail.subject, /Reminder: your appointment is tomorrow/)
  assert.ok(mail.text.includes('Dr. Ahmed Ali') && mail.text.includes('09:00') && mail.text.includes(en.bookingId))
  assert.ok(mail.text.includes(`${config.clientUrl}/my-appointments`))
  // the reminder bookkeeping never leaks through the API
  const mine = await call('GET', '/appointments/mine', { token })
  assert.ok(mine.body.every((a) => a.reminderSentAt === undefined && a.reminderAttempts === undefined))
})