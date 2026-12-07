/**
 * Medical record attachments: upload, download, delete, and everything that must be refused.
 * Own throwaway database and a throwaway upload folder (see helpers.js). Needs a real MongoDB.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinic-records-test-'))
process.env.MONGODB_URI = testDbUri('record_files')
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'
process.env.UPLOAD_DIR = uploadDir
process.env.MAX_UPLOAD_MB = '1' // small limit so the "too big" test is quick
process.env.MAX_RECORD_FILES = '6'

const { default: app } = await import('../src/app.js')
const { User, Doctor, Appointment, MedicalRecord } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { hashPassword } = await import('../src/utils/password.js')
const { todayString, addDays } = await import('../src/utils/dates.js')

// ---- sample files (only the first bytes matter to the server) ----
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from('JFIF'), Buffer.alloc(200, 7)])
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBP'), Buffer.alloc(60, 3)])
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n')

let server, base
const json = async (method, p, { body, token } = {}) => {
  const res = await fetch(base + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, body: await res.json() }
}
const upload = async (recordId, { bytes, name = 'scan.png', type = 'image/png', fields = { category: 'radiology' }, field = 'file', token } = {}) => {
  const form = new FormData()
  if (bytes) form.append(field, new Blob([bytes], { type }), name)
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  const res = await fetch(`${base}/records/${recordId}/files`, { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form })
  return { status: res.status, body: await res.json() }
}
const download = async (recordId, fileId, { token, query = '' } = {}) => {
  const res = await fetch(`${base}/records/${recordId}/files/${fileId}${query}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  const ct = res.headers.get('content-type') || ''
  return { status: res.status, headers: res.headers, bytes: ct.includes('json') ? null : Buffer.from(await res.arrayBuffer()), body: ct.includes('json') ? await res.json() : null }
}
const mkUser = async (role, email) =>
  User.create({ name: 'Test ' + role, email, phone: '01012345678', role, passwordHash: await hashPassword('Passw0rd#1') })
const login = async (email) => (await json('POST', '/auth/login', { body: { email, password: 'Passw0rd#1' } })).body.token
const filesOnDisk = () => {
  const root = path.join(uploadDir, 'records')
  if (!fs.existsSync(root)) return []
  return fs.readdirSync(root).flatMap((dir) => fs.readdirSync(path.join(root, dir)).map((f) => path.join(root, dir, f)))
}
const diskPath = (recordId, f) => path.join(uploadDir, 'records', recordId, `${f.id}.${f.mimeType === 'application/pdf' ? 'pdf' : f.mimeType.split('/')[1].replace('jpeg', 'jpg')}`)

let p1, p2, docA, docB, t1, t2, tA, tB, tAdmin, rec, seq = 0
const mkAppt = (patient, doctor) =>
  Appointment.create({
    doctor: doctor._id, patient: patient._id, doctorName: doctor.name, doctorSpecialty: doctor.specialty, patientName: 'Test Patient',
    phone: '01012345678', email: 'x@example.com', date: addDays(todayString(), -5 - seq), time: '09:00', status: 'مكتمل', bookingId: 'F' + String(++seq).padStart(9, '0')
  })
const newRecord = async () => (await json('POST', '/records', { token: tA, body: { appointmentId: (await mkAppt(p1, docA)).id, diagnosis: 'Test diagnosis' } })).body

before(async () => {
  await connectDB()
  await Promise.all([User.init(), Doctor.init(), Appointment.init(), MedicalRecord.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
  p1 = await mkUser('patient', 'p1@example.com')
  p2 = await mkUser('patient', 'p2@example.com')
  const ua = await mkUser('doctor', 'docA@example.com')
  const ub = await mkUser('doctor', 'docB@example.com')
  await mkUser('admin', 'admin@example.com')
  ;[t1, t2, tA, tB, tAdmin] = await Promise.all(['p1@example.com', 'p2@example.com', 'docA@example.com', 'docB@example.com', 'admin@example.com'].map(login))
  docA = await Doctor.create({ user: ua._id, name: 'Dr Alpha', specialty: 'قلب', price: 300, status: 'active' })
  docB = await Doctor.create({ user: ub._id, name: 'Dr Beta', specialty: 'عيون', price: 200, status: 'active' })
  rec = await newRecord()
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
  fs.rmSync(uploadDir, { recursive: true, force: true })
})

// ------------------------------------------------------------------ upload: accepted
test('upload: PNG, JPEG, WebP and PDF are accepted; the type comes from the CONTENT; the file is on disk under a random name', async () => {
  const cases = [
    { bytes: PNG, name: 'xray.png', mime: 'image/png', category: 'radiology' },
    { bytes: JPG, name: 'prescription.jpg', mime: 'image/jpeg', category: 'prescription' },
    { bytes: WEBP, name: 'photo.webp', mime: 'image/webp', category: 'other' },
    { bytes: PDF, name: 'blood-test.pdf', mime: 'application/pdf', category: 'lab' }
  ]
  for (const c of cases) {
    const r = await upload(rec.id, { bytes: c.bytes, name: c.name, type: 'application/octet-stream', fields: { category: c.category, description: 'for ' + c.name }, token: tA })
    assert.equal(r.status, 201, c.name)
    assert.equal(r.body.mimeType, c.mime) // detected, although the client said octet-stream
    assert.equal(r.body.category, c.category)
    assert.equal(r.body.originalName, c.name)
    assert.equal(r.body.size, c.bytes.length)
    assert.equal(r.body.description, 'for ' + c.name)
    assert.ok(!Number.isNaN(Date.parse(r.body.createdAt)), 'upload date and time')
    for (const secret of ['path', 'storedName', 'uploadedBy', 'extension']) assert.equal(r.body[secret], undefined, secret)

    const onDisk = diskPath(rec.id, r.body)
    assert.ok(fs.existsSync(onDisk), 'file saved on disk')
    assert.deepEqual(fs.readFileSync(onDisk), c.bytes)
    assert.ok(!path.basename(onDisk).includes(c.name.split('.')[0]), 'the stored name is not the user\'s name')
  }
  assert.equal(filesOnDisk().length, 4)
})

// ------------------------------------------------------------------ upload: refused
test('upload: disguised or unsupported files are refused and nothing is written to disk', async () => {
  const before = filesOnDisk().length
  const attempts = [
    ['html renamed .png', Buffer.from('<html><script>alert(1)</script></html> padding padding'), 'evil.png', 'image/png'],
    ['plain text', Buffer.from('just some text, not an image at all'), 'notes.pdf', 'application/pdf'],
    ['Windows program', Buffer.concat([Buffer.from('MZ'), Buffer.alloc(100)]), 'report.pdf', 'application/pdf'],
    ['SVG (can contain scripts)', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image.svg', 'image/svg+xml'],
    ['GIF', Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(40)]), 'anim.gif', 'image/gif'],
    ['too short to be anything', Buffer.from('%PDF'), 'tiny.pdf', 'application/pdf']
  ]
  for (const [label, bytes, name, type] of attempts) {
    const r = await upload(rec.id, { bytes, name, type, token: tA })
    assert.equal(r.status, 400, label)
    assert.equal(r.body.code, 'UNSUPPORTED_FILE_TYPE', label)
  }
  assert.equal(filesOnDisk().length, before)
})

test('upload: a file over the size limit -> 413 FILE_TOO_LARGE and nothing is kept', async () => {
  const before = filesOnDisk().length
  const big = Buffer.concat([PNG, Buffer.alloc(1.2 * 1024 * 1024, 1)])
  const r = await upload(rec.id, { bytes: big, token: tA })
  assert.equal(r.status, 413)
  assert.equal(r.body.code, 'FILE_TOO_LARGE')
  assert.equal(filesOnDisk().length, before)
})

test('upload: bad or missing form fields', async () => {
  const noFile = await upload(rec.id, { token: tA })
  assert.equal(noFile.status, 400)
  assert.equal(noFile.body.code, 'FILE_REQUIRED')

  const wrongField = await upload(rec.id, { bytes: PNG, field: 'photo', token: tA })
  assert.equal(wrongField.status, 400)

  assert.equal((await upload(rec.id, { bytes: PNG, fields: {}, token: tA })).status, 400) // category is required
  assert.equal((await upload(rec.id, { bytes: PNG, fields: { category: 'selfie' }, token: tA })).status, 400)
  assert.equal((await upload(rec.id, { bytes: PNG, fields: { category: 'lab', description: 'x'.repeat(201) }, token: tA })).status, 400)
  const unknownVisit = await upload(rec.id, { bytes: PNG, fields: { category: 'lab', entryId: String(new mongoose.Types.ObjectId()) }, token: tA })
  assert.equal(unknownVisit.status, 400)
  assert.ok(unknownVisit.body.details.entryId)
  assert.equal(filesOnDisk().length, 4)
})

test('upload: only the TREATING DOCTOR (no login, patient, other doctor, admin are all refused)', async () => {
  const before = filesOnDisk().length
  assert.equal((await upload(rec.id, { bytes: PNG })).status, 401)
  assert.equal((await upload(rec.id, { bytes: PNG, token: t1 })).status, 403) // not even the record's own patient
  assert.equal((await upload(rec.id, { bytes: PNG, token: t2 })).status, 404)
  assert.equal((await upload(rec.id, { bytes: PNG, token: tB })).status, 404)
  assert.equal((await upload(rec.id, { bytes: PNG, token: tAdmin })).status, 403)
  assert.equal((await upload('zzz', { bytes: PNG, token: tA })).status, 404)
  assert.equal(filesOnDisk().length, before)
})

test('upload: names are cleaned (folders, control characters, length) and Arabic names survive', async () => {
  const names = [
    ['../../etc/passwd.png', 'passwd.png'],
    ['..\\..\\windows\\system.png', 'system.png'],
    ['روشتة الدكتور.png', 'روشتة الدكتور.png'],
    ['.hidden.png', 'hidden.png']
  ]
  for (const [sent, expected] of names) {
    const r = await upload(rec.id, { bytes: PNG, name: sent, token: tA, fields: { category: 'other' } })
    assert.equal(r.status, 201, sent)
    assert.equal(r.body.originalName, expected, sent)
    await json('DELETE', `/records/${rec.id}/files/${r.body.id}`, { token: tA })
  }
  const long = await upload(rec.id, { bytes: PNG, name: 'a'.repeat(300) + '.png', token: tA, fields: { category: 'other' } })
  assert.ok(long.body.originalName.length <= 100)
  assert.ok(long.body.originalName.endsWith('.png'))
  await json('DELETE', `/records/${rec.id}/files/${long.body.id}`, { token: tA })
  // nothing escaped the records folder
  assert.ok(filesOnDisk().every((f) => f.startsWith(path.join(uploadDir, 'records'))))
})

test('upload: broken multipart bodies are a 400 (not a 500) and the server keeps working', async () => {
  const http = await import('node:http')
  const port = server.address().port
  const raw = (body, contentType = 'multipart/form-data; boundary=XX') =>
    new Promise((resolve, reject) => {
      const req = http.request(
        { port, method: 'POST', path: `/api/records/${rec.id}/files`, headers: { 'Content-Type': contentType, 'Content-Length': Buffer.byteLength(body), Authorization: `Bearer ${tA}` } },
        (res) => { let data = ''; res.on('data', (c) => (data += c)); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) })) }
      )
      req.on('error', reject)
      req.end(body)
    })
  const part = (disposition) => `--XX\r\nContent-Disposition: ${disposition}\r\nContent-Type: image/png\r\n\r\nDATA\r\n--XX--\r\n`
  const bad = [
    part('form-data; name="file"; filename="a\u0000b.png"'), // NUL byte in a header
    '--XX\r\nthis is not a header\r\n\r\nDATA\r\n--XX--\r\n',
    '--XX\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\n\r\nDATA', // never closed
    'not multipart at all'
  ]
  for (const body of bad) {
    const r = await raw(body)
    assert.equal(r.status, 400, body.slice(0, 30))
    assert.equal(r.body.code, 'BAD_UPLOAD')
  }
  assert.equal((await raw(part('form-data; name="file"; filename="a.png"'), 'multipart/form-data')).status, 400) // no boundary
  assert.equal((await upload(rec.id, { bytes: PNG, token: tA, fields: { category: 'other' } })).status, 201) // still alive
  const list = (await json('GET', '/records/' + rec.id, { token: tA })).body.files
  await json('DELETE', `/records/${rec.id}/files/${list.at(-1).id}`, { token: tA })
})

// ------------------------------------------------------------------ download
let pngFile, pdfFile
test('download: the patient and the treating doctor get the exact bytes with safe headers', async () => {
  const full = (await json('GET', '/records/' + rec.id, { token: tA })).body
  pngFile = full.files.find((f) => f.mimeType === 'image/png')
  pdfFile = full.files.find((f) => f.mimeType === 'application/pdf')
  assert.equal(full.files.length, 4)
  assert.deepEqual((await json('GET', '/records/' + rec.id, { token: t1 })).body.files.map((f) => f.id).sort(), full.files.map((f) => f.id).sort())

  for (const token of [t1, tA]) {
    const img = await download(rec.id, pngFile.id, { token })
    assert.equal(img.status, 200)
    assert.deepEqual(img.bytes, PNG)
    assert.equal(img.headers.get('content-type'), 'image/png')
    assert.match(img.headers.get('content-disposition'), /^inline;/)
    assert.equal(img.headers.get('x-content-type-options'), 'nosniff')
    assert.match(img.headers.get('cache-control'), /no-store/)
    assert.match(img.headers.get('content-security-policy'), /sandbox/)

    const doc = await download(rec.id, pdfFile.id, { token })
    assert.deepEqual(doc.bytes, PDF)
    assert.match(doc.headers.get('content-disposition'), /^attachment;/) // PDFs download instead of opening in the page
  }
  const forced = await download(rec.id, pngFile.id, { token: t1, query: '?download=1' })
  assert.match(forced.headers.get('content-disposition'), /^attachment;/)
})

test('download: an Arabic file name is sent safely (ASCII fallback + UTF-8 name)', async () => {
  const r = await upload(rec.id, { bytes: PNG, name: 'أشعة الصدر.png', token: tA, fields: { category: 'radiology' } })
  const d = await download(rec.id, r.body.id, { token: t1 })
  const cd = d.headers.get('content-disposition')
  assert.match(cd, /filename="[\x20-\x7e]+"/)
  assert.ok(cd.includes(`filename*=UTF-8''${encodeURIComponent('أشعة الصدر.png')}`))
  await json('DELETE', `/records/${rec.id}/files/${r.body.id}`, { token: tA })
})

test('PRIVACY: nobody else can download (other patient, other doctor, admin, no login), and bad ids are 404', async () => {
  assert.equal((await download(rec.id, pngFile.id)).status, 401)
  assert.equal((await download(rec.id, pngFile.id, { token: t2 })).status, 404)
  assert.equal((await download(rec.id, pngFile.id, { token: tB })).status, 404)
  assert.equal((await download(rec.id, pngFile.id, { token: tAdmin })).status, 403)
  assert.equal((await download(rec.id, String(new mongoose.Types.ObjectId()), { token: t1 })).status, 404)
  for (const evil of ['..%2f..%2f..%2fetc%2fpasswd', 'not-an-id']) {
    const r = await download(rec.id, evil, { token: t1 })
    assert.equal(r.status, 404, evil)
  }

  // Raw requests: fetch() (like a browser) folds ".." away before sending, so send the path exactly as written.
  const http = await import('node:http')
  const rawStatus = (rawPath) =>
    new Promise((resolve, reject) => {
      const req = http.request({ port: server.address().port, method: 'GET', path: rawPath, headers: { Authorization: `Bearer ${t1}` } }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
      })
      req.on('error', reject)
      req.end()
    })
  for (const evil of [
    `/api/records/${rec.id}/files/../../../package.json`,
    `/api/records/${rec.id}/files/%2e%2e/%2e%2e/package.json`,
    `/api/records/${rec.id}/files/..%2f..%2fpackage.json`,
    `/api/records/${rec.id}/files/..%5c..%5cpackage.json`,
    `/api/records/..%2f${rec.id}/files/${pngFile.id}`
  ]) {
    assert.equal(await rawStatus(evil), 404, evil)
  }
})

test('download: a file that vanished from the disk -> 404 FILE_MISSING (not a crash)', async () => {
  const r = await upload(rec.id, { bytes: PNG, token: tA, fields: { category: 'other' } })
  fs.rmSync(diskPath(rec.id, r.body))
  const d = await download(rec.id, r.body.id, { token: t1 })
  assert.equal(d.status, 404)
  assert.equal(d.body.code, 'FILE_MISSING')
  await json('DELETE', `/records/${rec.id}/files/${r.body.id}`, { token: tA })
})

// ------------------------------------------------------------------ attach to a visit, edit, delete
test('attach a file to a visit and edit its category / description / visit', async () => {
  const visit = (await json('POST', `/records/${rec.id}/entries`, { token: tA, body: { note: 'Follow-up call' } })).body.entries.at(-1)
  const up = await upload(rec.id, { bytes: JPG, name: 'lab2.jpg', fields: { category: 'lab', entryId: visit.id }, token: tA })
  assert.equal(up.status, 201)
  assert.equal(up.body.entryId, visit.id)

  const edited = await json('PUT', `/records/${rec.id}/files/${up.body.id}`, { token: tA, body: { category: 'radiology', description: 'corrected', entryId: '' } })
  assert.equal(edited.status, 200)
  const f = edited.body.files.find((x) => x.id === up.body.id)
  assert.equal(f.category, 'radiology')
  assert.equal(f.description, 'corrected')
  assert.equal(f.entryId, null)

  assert.equal((await json('PUT', `/records/${rec.id}/files/${up.body.id}`, { token: t1, body: { category: 'lab' } })).status, 403)
  assert.equal((await json('PUT', `/records/${rec.id}/files/${up.body.id}`, { token: tB, body: { category: 'lab' } })).status, 404)
  assert.equal((await json('PUT', `/records/${rec.id}/files/${up.body.id}`, { token: tA, body: { category: 'selfie' } })).status, 400)
  assert.equal((await json('PUT', `/records/${rec.id}/files/${up.body.id}`, { token: tA, body: { entryId: String(new mongoose.Types.ObjectId()) } })).status, 400)
  await json('DELETE', `/records/${rec.id}/files/${up.body.id}`, { token: tA })
})

test('delete a file: the doctor only; it disappears from the record AND from the disk', async () => {
  const up = await upload(rec.id, { bytes: PDF, name: 'x.pdf', token: tA, fields: { category: 'lab' } })
  const onDisk = diskPath(rec.id, up.body)
  assert.ok(fs.existsSync(onDisk))

  assert.equal((await json('DELETE', `/records/${rec.id}/files/${up.body.id}`, { token: t1 })).status, 403)
  assert.equal((await json('DELETE', `/records/${rec.id}/files/${up.body.id}`, { token: tB })).status, 404)
  assert.equal((await json('DELETE', `/records/${rec.id}/files/${up.body.id}`, { token: tAdmin })).status, 403)
  assert.ok(fs.existsSync(onDisk))

  const del = await json('DELETE', `/records/${rec.id}/files/${up.body.id}`, { token: tA })
  assert.equal(del.status, 200)
  assert.ok(!del.body.files.some((f) => f.id === up.body.id))
  assert.ok(!fs.existsSync(onDisk))
  assert.equal((await json('DELETE', `/records/${rec.id}/files/${up.body.id}`, { token: tA })).status, 404)
  assert.equal((await download(rec.id, up.body.id, { token: t1 })).status, 404)
})

test('deleting a visit also deletes the files attached to it (disk included)', async () => {
  const fresh = await newRecord()
  const visit = (await json('POST', `/records/${fresh.id}/entries`, { token: tA, body: { note: 'Second visit' } })).body.entries.at(-1)
  const attached = await upload(fresh.id, { bytes: PNG, fields: { category: 'lab', entryId: visit.id }, token: tA })
  const loose = await upload(fresh.id, { bytes: PNG, fields: { category: 'other' }, token: tA })
  assert.ok(fs.existsSync(diskPath(fresh.id, attached.body)))

  const del = await json('DELETE', `/records/${fresh.id}/entries/${visit.id}`, { token: tA })
  assert.equal(del.status, 200)
  assert.ok(!del.body.files.some((f) => f.id === attached.body.id))
  assert.ok(del.body.files.some((f) => f.id === loose.body.id)) // a file of no particular visit stays
  assert.ok(!fs.existsSync(diskPath(fresh.id, attached.body)))
  assert.ok(fs.existsSync(diskPath(fresh.id, loose.body)))
})

test('deleting the record removes its whole folder from the disk', async () => {
  const fresh = await newRecord()
  await upload(fresh.id, { bytes: PNG, token: tA })
  await upload(fresh.id, { bytes: PDF, name: 'a.pdf', token: tA })
  const folder = path.join(uploadDir, 'records', fresh.id)
  assert.equal(fs.readdirSync(folder).length, 2)

  assert.equal((await json('DELETE', '/records/' + fresh.id, { token: t1 })).status, 403)
  assert.ok(fs.existsSync(folder))
  assert.equal((await json('DELETE', '/records/' + fresh.id, { token: tA })).status, 200)
  assert.ok(!fs.existsSync(folder))
})

test('a record holds at most MAX_RECORD_FILES files (409 TOO_MANY_FILES)', async () => {
  const fresh = await newRecord()
  for (let i = 0; i < 6; i++) assert.equal((await upload(fresh.id, { bytes: PNG, token: tA })).status, 201)
  const r = await upload(fresh.id, { bytes: PNG, token: tA })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'TOO_MANY_FILES')
  assert.equal(fs.readdirSync(path.join(uploadDir, 'records', fresh.id)).length, 6)
})

test('the stored folder is outside anything the web server serves, and /api never lists it', async () => {
  const res = await fetch(base.replace('/api', '') + '/storage/records')
  assert.equal(res.status, 404)
  const traverse = await fetch(`${base}/records/${rec.id}/files/..%2f..%2fpackage.json`, { headers: { Authorization: `Bearer ${t1}` } })
  assert.equal(traverse.status, 404)
})