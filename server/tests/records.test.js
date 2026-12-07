/**
 * Medical records: who can create / read / change them, visits and follow-ups.
 * The rule under test: ONLY the patient and the treating doctor can open a record.
 * Own throwaway database (see helpers.js). Needs a real MongoDB.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

process.env.MONGODB_URI = testDbUri('records')
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User, Doctor, Appointment, MedicalRecord } = await import('../src/models/index.js')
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

let seq = 0
let p1, p2, docA, docB, docC, userC
let t1, t2, tA, tB, tAdmin
const mkAppt = (patient, doctor, status = 'مكتمل') =>
  Appointment.create({
    doctor: doctor._id, patient: patient._id, doctorName: doctor.name, doctorSpecialty: doctor.specialty,
    patientName: 'Patient ' + (patient === p1 ? 'One' : 'Two'), phone: '01012345678', email: 'x@example.com',
    date: addDays(todayString(), -10 - seq), time: '09:00', status, bookingId: 'M' + String(++seq).padStart(9, '0')
  })
const create = (appointment, token = tA, extra = {}) =>
  call('POST', '/records', { token, body: { appointmentId: appointment.id, diagnosis: 'Hypertension, stage 1', ...extra } })

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init(), MedicalRecord.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`

  p1 = await mkUser('patient', 'p1@example.com')
  p2 = await mkUser('patient', 'p2@example.com')
  const ua = await mkUser('doctor', 'docA@example.com')
  const ub = await mkUser('doctor', 'docB@example.com')
  userC = await mkUser('doctor', 'docC@example.com')
  await mkUser('admin', 'admin@example.com')
  ;[t1, t2, tA, tB, tAdmin] = await Promise.all(['p1@example.com', 'p2@example.com', 'docA@example.com', 'docB@example.com', 'admin@example.com'].map(login))

  docA = await Doctor.create({ user: ua._id, name: 'Dr Alpha', specialty: 'قلب', price: 300, status: 'active' })
  docB = await Doctor.create({ user: ub._id, name: 'Dr Beta', specialty: 'عيون', price: 200, status: 'active' })
  docC = await Doctor.create({ user: userC._id, name: 'Dr Gamma', specialty: 'عظام', price: 100, status: 'active' })
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

// ------------------------------------------------------------------ create
test('create: needs a login and a doctor (patients and the admin are refused)', async () => {
  const a = await mkAppt(p1, docA)
  const body = { appointmentId: a.id, diagnosis: 'Something' }
  assert.equal((await call('POST', '/records', { body })).status, 401)
  assert.equal((await call('POST', '/records', { body, token: t1 })).status, 403)
  assert.equal((await call('POST', '/records', { body, token: tAdmin })).status, 403)
  assert.equal(await MedicalRecord.countDocuments(), 0)
})

test('create: validation (diagnosis, blood type, chronic diseases, appointment id)', async () => {
  const a = await mkAppt(p1, docA)
  const r = await call('POST', '/records', {
    token: tA,
    body: { appointmentId: 'nope', diagnosis: 'ab', bloodType: 'C+', chronicDiseases: Array.from({ length: 21 }, (_, i) => 'd' + i) }
  })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'VALIDATION_ERROR')
  for (const f of ['appointmentId', 'diagnosis', 'bloodType', 'chronicDiseases']) assert.ok(r.body.details[f], f)
  assert.equal((await call('POST', '/records', { token: tA, body: { appointmentId: a.id, diagnosis: 'x'.repeat(1001) } })).status, 400)
})

test('create: only from MY appointment, and only once the visit is COMPLETED', async () => {
  const notMine = await mkAppt(p1, docB)
  const notDone = await mkAppt(p1, docA, 'مؤكد')
  assert.equal((await create(notMine)).status, 404) // an appointment of another doctor
  const early = await create(notDone)
  assert.equal(early.status, 409)
  assert.equal(early.body.code, 'NOT_COMPLETED')
  assert.equal((await call('POST', '/records', { token: tA, body: { appointmentId: String(new mongoose.Types.ObjectId()), diagnosis: 'abc' } })).status, 404)
  assert.equal(await MedicalRecord.countDocuments(), 0)
})

let rec, apptRec
test('create: success. Patient and doctor come from the appointment and the login, with date and time recorded', async () => {
  apptRec = await mkAppt(p1, docA)
  const r = await create(apptRec, tA, {
    bloodType: 'O+', chronicDiseases: ['Diabetes', ' Diabetes ', '', 'Asthma'], note: 'First visit notes',
    patientId: String(p2._id), doctorId: String(docB._id), doctorName: 'FAKE', files: [{ x: 1 }], entries: [{ note: 'evil' }]
  })
  assert.equal(r.status, 201)
  rec = r.body
  assert.equal(rec.patientId, String(p1._id))
  assert.equal(rec.doctorId, String(docA._id))
  assert.equal(rec.doctorName, 'Dr Alpha')
  assert.equal(rec.doctorSpecialty, 'قلب')
  assert.equal(rec.patientName, 'Patient One')
  assert.equal(rec.bloodType, 'O+')
  assert.deepEqual(rec.chronicDiseases, ['Diabetes', 'Asthma']) // blanks and repeats dropped
  assert.equal(rec.diagnosis, 'Hypertension, stage 1')
  assert.equal(rec.status, 'open')
  assert.ok(!Number.isNaN(Date.parse(rec.createdAt)), 'creation date and time')
  assert.equal(rec.files.length, 0)
  assert.equal(rec.entries.length, 1)
  assert.equal(rec.entries[0].appointmentId, apptRec.id)
  assert.equal(rec.entries[0].visitDate, apptRec.date)
  assert.equal(rec.entries[0].visitTime, '09:00')
  assert.equal(rec.entries[0].note, 'First visit notes')
  assert.ok(!Number.isNaN(Date.parse(rec.entries[0].createdAt)))
})

test('create: the same appointment twice -> 409 RECORD_EXISTS with the record id', async () => {
  const r = await create(apptRec)
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'RECORD_EXISTS')
  assert.equal(r.body.details.recordId, rec.id)
})

test('create: 3 simultaneous requests for one appointment -> exactly one record', async () => {
  const a = await mkAppt(p2, docA)
  const results = await Promise.all([create(a), create(a), create(a)])
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409])
  assert.equal(await MedicalRecord.countDocuments({ appointment: a._id }), 1)
})

// ------------------------------------------------------------------ privacy
test('PRIVACY: only the patient and the treating doctor can read a record', async () => {
  const read = (token) => call('GET', '/records/' + rec.id, { token })
  const doctorView = await read(tA)
  const patientView = await read(t1)
  assert.equal(doctorView.status, 200)
  assert.equal(patientView.status, 200)
  assert.equal(doctorView.body.diagnosis, patientView.body.diagnosis)

  assert.equal((await read(t2)).status, 404) // another patient: looks like it does not exist
  assert.equal((await read(tB)).status, 404) // another doctor
  assert.equal((await read(tAdmin)).status, 403) // the admin has no access to medical records
  assert.equal((await read(undefined)).status, 401)
  assert.equal((await call('GET', '/records/zzz', { token: tA })).status, 404)
  assert.equal((await call('GET', '/records/' + new mongoose.Types.ObjectId(), { token: tA })).status, 404)
})

test('PRIVACY: the lists show only your own records, and only the right role can ask', async () => {
  const mine = await call('GET', '/records/mine', { token: t1 })
  assert.equal(mine.status, 200)
  assert.ok(mine.body.some((x) => x.id === rec.id))
  assert.ok(mine.body.every((x) => x.patientId === String(p1._id)))
  const row = mine.body.find((x) => x.id === rec.id)
  assert.equal(row.entriesCount, 1)
  assert.equal(row.filesCount, 0)
  assert.equal(row.lastVisit, apptRec.date)
  assert.equal(row.entries, undefined) // a list line is a summary, not the whole record

  const otherPatient = await call('GET', '/records/mine', { token: t2 })
  assert.ok(!otherPatient.body.some((x) => x.id === rec.id))

  const forDoctor = await call('GET', '/records/doctor', { token: tA })
  assert.ok(forDoctor.body.some((x) => x.id === rec.id))
  assert.ok(forDoctor.body.every((x) => x.doctorId === String(docA._id)))
  assert.deepEqual((await call('GET', '/records/doctor', { token: tB })).body, [])
  const filtered = await call('GET', `/records/doctor?patientId=${p1._id}`, { token: tA })
  assert.ok(filtered.body.length >= 1 && filtered.body.every((x) => x.patientId === String(p1._id)))
  assert.equal((await call('GET', '/records/doctor?patientId=bad', { token: tA })).status, 400)

  assert.equal((await call('GET', '/records/doctor', { token: t1 })).status, 403)
  assert.equal((await call('GET', '/records/mine', { token: tA })).status, 403)
  assert.equal((await call('GET', '/records/mine')).status, 401)
})

// ------------------------------------------------------------------ edit the record
test('update: the treating doctor edits diagnosis, blood type, chronic diseases and status', async () => {
  const r = await call('PUT', '/records/' + rec.id, {
    token: tA,
    body: { diagnosis: 'Hypertension, controlled', bloodType: 'A-', chronicDiseases: ['Hypertension'], status: 'follow_up',
            patient: String(p2._id), doctor: String(docB._id), patientName: 'FAKE', entries: [], files: [] }
  })
  assert.equal(r.status, 200)
  assert.equal(r.body.diagnosis, 'Hypertension, controlled')
  assert.equal(r.body.bloodType, 'A-')
  assert.deepEqual(r.body.chronicDiseases, ['Hypertension'])
  assert.equal(r.body.status, 'follow_up')
  assert.equal(r.body.patientId, String(p1._id)) // ownership and names are not editable
  assert.equal(r.body.doctorId, String(docA._id))
  assert.equal(r.body.patientName, 'Patient One')
  assert.equal(r.body.entries.length, 1)
  assert.ok(Date.parse(r.body.updatedAt) >= Date.parse(r.body.createdAt))
})

test('update: the patient cannot change it (403), another doctor cannot even see it (404), bad values (400)', async () => {
  assert.equal((await call('PUT', '/records/' + rec.id, { token: t1, body: { diagnosis: 'I know better' } })).status, 403)
  assert.equal((await call('PUT', '/records/' + rec.id, { token: tB, body: { diagnosis: 'Not mine to edit' } })).status, 404)
  assert.equal((await call('PUT', '/records/' + rec.id, { token: tAdmin, body: { diagnosis: 'Admin edit' } })).status, 403)
  for (const body of [{ bloodType: 'Z+' }, { status: 'weird' }, { diagnosis: 'a' }, { chronicDiseases: 'not a list' }]) {
    assert.equal((await call('PUT', '/records/' + rec.id, { token: tA, body })).status, 400, JSON.stringify(body))
  }
  assert.equal((await MedicalRecord.findById(rec.id)).diagnosis, 'Hypertension, controlled')
})

// ------------------------------------------------------------------ visits / follow-ups
let follow, followEntryId
test('follow-up: add a visit linked to a completed appointment of the same patient', async () => {
  follow = await mkAppt(p1, docA)
  const r = await call('POST', `/records/${rec.id}/entries`, { token: tA, body: { note: 'BP is better', appointmentId: follow.id } })
  assert.equal(r.status, 201)
  assert.equal(r.body.entries.length, 2)
  const e = r.body.entries.find((x) => x.appointmentId === follow.id)
  followEntryId = e.id
  assert.equal(e.visitDate, follow.date)
  assert.equal(e.visitTime, '09:00')
  assert.equal(e.note, 'BP is better')
  assert.ok(!Number.isNaN(Date.parse(e.createdAt)))
})

test('follow-up: refused when the appointment is used, not completed, or not this patient\'s', async () => {
  const again = await call('POST', `/records/${rec.id}/entries`, { token: tA, body: { note: 'x', appointmentId: follow.id } })
  assert.equal(again.status, 409)
  assert.equal(again.body.code, 'RECORD_EXISTS')

  const notDone = await mkAppt(p1, docA, 'مؤكد')
  assert.equal((await call('POST', `/records/${rec.id}/entries`, { token: tA, body: { note: 'x', appointmentId: notDone.id } })).body.code, 'NOT_COMPLETED')

  const otherPatients = await mkAppt(p2, docA)
  assert.equal((await call('POST', `/records/${rec.id}/entries`, { token: tA, body: { note: 'x', appointmentId: otherPatients.id } })).status, 404)
})

let phoneEntryId
test('follow-up: a note without an appointment (e.g. a phone call) is stamped with today and the current time', async () => {
  const r = await call('POST', `/records/${rec.id}/entries`, { token: tA, body: { note: 'Phone call: feels fine' } })
  assert.equal(r.status, 201)
  const e = r.body.entries.find((x) => x.note === 'Phone call: feels fine')
  phoneEntryId = e.id
  assert.equal(e.visitDate, todayString())
  assert.match(e.visitTime, /^\d{2}:\d{2}$/)
  assert.equal(e.appointmentId, null)
  const past = await call('POST', `/records/${rec.id}/entries`, { token: tA, body: { note: 'Earlier call', visitDate: addDays(todayString(), -2) } })
  assert.equal(past.status, 201)
})

test('follow-up: validation and permissions', async () => {
  const url = `/records/${rec.id}/entries`
  assert.equal((await call('POST', url, { token: tA, body: { note: '' } })).status, 400)
  assert.equal((await call('POST', url, { token: tA, body: { note: 'x'.repeat(2001) } })).status, 400)
  const future = await call('POST', url, { token: tA, body: { note: 'x', visitDate: addDays(todayString(), 3) } })
  assert.equal(future.status, 400)
  assert.ok(future.body.details.visitDate)
  assert.equal((await call('POST', url, { token: t1, body: { note: 'x' } })).status, 403)
  assert.equal((await call('POST', url, { token: tB, body: { note: 'x' } })).status, 404)
  assert.equal((await call('POST', url, { body: { note: 'x' } })).status, 401)
})

test('edit a visit: the note always; the date only for a visit that has no appointment', async () => {
  const note = await call('PUT', `/records/${rec.id}/entries/${followEntryId}`, { token: tA, body: { note: 'BP much better' } })
  assert.equal(note.status, 200)
  const e = note.body.entries.find((x) => x.id === followEntryId)
  assert.equal(e.note, 'BP much better')
  assert.ok(Date.parse(e.updatedAt) >= Date.parse(e.createdAt))

  const linkedDate = await call('PUT', `/records/${rec.id}/entries/${followEntryId}`, { token: tA, body: { visitDate: todayString() } })
  assert.equal(linkedDate.status, 400)
  assert.ok(linkedDate.body.details.visitDate)

  const free = await call('PUT', `/records/${rec.id}/entries/${phoneEntryId}`, { token: tA, body: { visitDate: addDays(todayString(), -1) } })
  assert.equal(free.status, 200)
  assert.equal(free.body.entries.find((x) => x.id === phoneEntryId).visitDate, addDays(todayString(), -1))

  assert.equal((await call('PUT', `/records/${rec.id}/entries/${followEntryId}`, { token: t1, body: { note: 'patient edit' } })).status, 403)
  assert.equal((await call('PUT', `/records/${rec.id}/entries/${new mongoose.Types.ObjectId()}`, { token: tA, body: { note: 'x' } })).status, 404)
})

test('delete a visit: allowed for follow-ups, not for the first visit (delete the record instead)', async () => {
  const first = rec.entries[0].id
  const blocked = await call('DELETE', `/records/${rec.id}/entries/${first}`, { token: tA })
  assert.equal(blocked.status, 409)
  assert.equal(blocked.body.code, 'CANNOT_DELETE_FIRST_VISIT')

  assert.equal((await call('DELETE', `/records/${rec.id}/entries/${phoneEntryId}`, { token: t1 })).status, 403)
  const ok = await call('DELETE', `/records/${rec.id}/entries/${phoneEntryId}`, { token: tA })
  assert.equal(ok.status, 200)
  assert.ok(!ok.body.entries.some((x) => x.id === phoneEntryId))
  assert.equal((await call('DELETE', `/records/${rec.id}/entries/${phoneEntryId}`, { token: tA })).status, 404)
})

// ------------------------------------------------------------------ links from the appointment lists
test('appointment lists carry recordId (doctor and patient), including follow-up appointments', async () => {
  const without = await mkAppt(p1, docA)
  const doctorList = await call('GET', '/appointments/doctor', { token: tA })
  assert.equal(doctorList.status, 200)
  const byId = Object.fromEntries(doctorList.body.map((a) => [a.id, a]))
  assert.equal(byId[apptRec.id].recordId, rec.id)
  assert.equal(byId[follow.id].recordId, rec.id) // a follow-up appointment points to the same record
  assert.equal(byId[without.id].recordId, null)

  const mine = await call('GET', '/appointments/mine', { token: t1 })
  const mineById = Object.fromEntries(mine.body.map((a) => [a.id, a]))
  assert.equal(mineById[apptRec.id].recordId, rec.id)
  assert.equal(mineById[without.id].recordId, null)
  // another patient never gets a record id for someone else's appointment
  const other = await call('GET', '/appointments/mine', { token: t2 })
  assert.ok(other.body.every((a) => a.recordId === null || a.patientId === String(p2._id)))
})

// ------------------------------------------------------------------ delete the record
test('delete the record: the doctor only; afterwards the appointment can get a new record', async () => {
  const a = await mkAppt(p1, docA)
  const made = (await create(a)).body
  assert.equal((await call('DELETE', '/records/' + made.id, { token: t1 })).status, 403)
  assert.equal((await call('DELETE', '/records/' + made.id, { token: tB })).status, 404)
  assert.equal((await call('DELETE', '/records/' + made.id, { token: tAdmin })).status, 403)
  assert.ok(await MedicalRecord.exists({ _id: made.id }))

  assert.deepEqual((await call('DELETE', '/records/' + made.id, { token: tA })).body, { deleted: true })
  assert.equal(await MedicalRecord.exists({ _id: made.id }), null)
  assert.equal((await call('GET', '/records/' + made.id, { token: t1 })).status, 404)

  assert.equal((await create(a)).status, 201) // the appointment is free again
})

test('if the admin removes a doctor, the patient keeps reading the record (with the doctor\'s name); nobody else gains access', async () => {
  const a = await mkAppt(p1, docC)
  const made = (await create(a, await login('docC@example.com'))).body
  assert.equal(made.doctorName, 'Dr Gamma')

  const del = await call('DELETE', '/doctors/' + docC.id, { token: tAdmin })
  assert.equal(del.status, 200)

  const patientView = await call('GET', '/records/' + made.id, { token: t1 })
  assert.equal(patientView.status, 200)
  assert.equal(patientView.body.doctorName, 'Dr Gamma')
  assert.equal((await call('GET', '/records/' + made.id, { token: tB })).status, 404)
  assert.equal((await call('GET', '/records/' + made.id, { token: t2 })).status, 404)
  assert.equal((await call('PUT', '/records/' + made.id, { token: t1, body: { diagnosis: 'edit' } })).status, 403)
})