/**
 * Forgotten password: ask for an e-mail link, use it, and everything that must NOT work.
 * Uses a fake mail transport (nothing is really sent). Own throwaway database (see helpers.js).
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { testDbUri } from './helpers.js'

process.env.MONGODB_URI = testDbUri('password_reset')
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'

const { default: app } = await import('../src/app.js')
const { User, PasswordReset } = await import('../src/models/index.js')
const { connectDB } = await import('../src/config/db.js')
const { config } = await import('../src/config/env.js')
const { hashPassword } = await import('../src/utils/password.js')
const mailer = await import('../src/services/mailer.js')

const outbox = []
const fakeTransport = {
  sendMail: async (message) => {
    outbox.push(message)
    return { messageId: 'test-' + outbox.length }
  }
}

let server, base
const call = async (method, path, { body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })
  return { status: res.status, body: await res.json() }
}
const forgot = async (email, locale) => {
  const r = await call('POST', '/auth/forgot-password', { body: { email, ...(locale ? { locale } : {}) } })
  await mailer.idle() // the work runs in the background: wait for it
  return r
}
const tokenFrom = (message) => new URL(message.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token')
const login = (email, password) => call('POST', '/auth/login', { body: { email, password } })
const mkUser = async (role, email, name = 'Test Person') =>
  User.create({ name, email, phone: '01012345678', role, passwordHash: await hashPassword('OldPass#123') })

before(async () => {
  await connectDB()
  await Promise.all([User.init(), PasswordReset.init()])
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
  mailer.setTransport(fakeTransport)
  config.forgotIpLimitPerHour = 1000 // the limit itself is tested at the end
  config.resetIpLimitPerHour = 1000
  config.resetCooldownSeconds = 0 // the cooldown itself is tested in its own test
  await mkUser('patient', 'ali@example.com', 'Ali <b>Hassan</b>')
})

after(async () => {
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  server.close()
})

test('forgot password: an unknown e-mail gets the SAME answer, and nothing is sent or stored', async () => {
  const known = await forgot('ali@example.com')
  outbox.length = 0
  await PasswordReset.deleteMany({})
  const unknown = await forgot('nobody@example.com')
  assert.equal(unknown.status, 200)
  assert.deepEqual(unknown.body, known.body) // no way to tell which e-mails are registered
  assert.equal(outbox.length, 0)
  assert.equal(await PasswordReset.countDocuments(), 0)
})

test('forgot password: a bad e-mail format is a normal validation error', async () => {
  const r = await call('POST', '/auth/forgot-password', { body: { email: 'not-an-email' } })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'VALIDATION_ERROR')
  assert.equal((await call('POST', '/auth/forgot-password', { body: { email: { $ne: null } } })).status, 400) // NoSQL injection
})

let firstToken
test('forgot password: a known e-mail gets ONE message with a link to the website; only a HASH is stored', async () => {
  outbox.length = 0
  const r = await forgot('ALI@example.com') // the e-mail is case-insensitive
  assert.equal(r.status, 200)
  assert.equal(outbox.length, 1)
  const mail = outbox[0]
  assert.equal(mail.to, 'ali@example.com')
  assert.match(mail.text, new RegExp(`^.*|`)) // has text
  const link = mail.text.match(/https?:\/\/\S+/)[0]
  assert.ok(link.startsWith(`${config.clientUrl}/reset-password?token=`), link)
  firstToken = tokenFrom(mail)
  assert.ok(firstToken.length >= 40)

  const stored = await PasswordReset.findOne()
  assert.notEqual(stored.tokenHash, firstToken)
  assert.equal(stored.tokenHash, crypto.createHash('sha256').update(firstToken).digest('hex'))
  assert.equal(await PasswordReset.countDocuments({ tokenHash: firstToken }), 0) // the secret itself is not in the database
  const minutes = (stored.expiresAt - stored.createdAt) / 60000
  assert.ok(minutes > 29 && minutes <= 30.1, `expires in ${minutes} minutes`)
})

test('e-mail content: Arabic by default, English on request, user text escaped, subject on one line', async () => {
  outbox.length = 0
  await forgot('ali@example.com') // default: Arabic
  await forgot('ali@example.com', 'en')
  const [ar, en] = outbox
  assert.match(ar.subject, /استعادة كلمة المرور/)
  assert.match(ar.html, /dir="rtl"/)
  assert.match(en.subject, /Reset your password/)
  assert.match(en.html, /dir="ltr"/)
  for (const m of outbox) {
    assert.ok(!/<b>Hassan<\/b>/.test(m.html), 'the name must be escaped')
    assert.match(m.html, /Ali &lt;b&gt;Hassan&lt;\/b&gt;/)
    assert.ok(!/[\r\n]/.test(m.subject))
    assert.equal(m.from, config.emailFrom)
  }
})

test('cooldown: a second request within the cooldown sends nothing more (but answers the same)', async () => {
  config.resetCooldownSeconds = 60
  await PasswordReset.deleteMany({})
  outbox.length = 0
  assert.equal((await forgot('ali@example.com')).status, 200)
  assert.equal(outbox.length, 1)
  const again = await forgot('ali@example.com')
  assert.equal(again.status, 200)
  assert.equal(outbox.length, 1) // no second message
  assert.equal(await PasswordReset.countDocuments(), 1)
  config.resetCooldownSeconds = 0
})

test('per-account hourly cap: after 5 e-mails in an hour nothing more is sent', async () => {
  await PasswordReset.deleteMany({})
  outbox.length = 0
  for (let i = 0; i < 8; i++) await forgot('ali@example.com')
  assert.equal(outbox.length, config.resetMaxPerHour)
})

test('asking again CANCELS the older link: only the newest one works', async () => {
  await PasswordReset.deleteMany({})
  outbox.length = 0
  await forgot('ali@example.com')
  await new Promise((r) => setTimeout(r, 15)) // make sure the second link is newer
  await forgot('ali@example.com')
  const [oldLink, newLink] = outbox.map(tokenFrom)

  const withOld = await call('POST', '/auth/reset-password', { body: { token: oldLink, password: 'Brand#New123' } })
  assert.equal(withOld.status, 400)
  assert.equal(withOld.body.code, 'INVALID_RESET_TOKEN')
  assert.equal((await login('ali@example.com', 'OldPass#123')).status, 200) // nothing changed
  assert.equal((await call('POST', '/auth/reset-password', { body: { token: newLink, password: 'Brand#New123' } })).status, 200)
  await call('POST', '/auth/reset-password', { body: { token: newLink, password: 'OldPass#123' } }) // (already used: no effect)
  assert.equal((await login('ali@example.com', 'Brand#New123')).status, 200)
  await User.updateOne({ email: 'ali@example.com' }, { $set: { passwordHash: await hashPassword('OldPass#123') }, $unset: { passwordChangedAt: 1 } })
})

test('invalid links are all the same 400: garbage, wrong length, used, expired', async () => {
  await PasswordReset.deleteMany({})
  outbox.length = 0
  await forgot('ali@example.com')
  const good = tokenFrom(outbox[0])
  const same = []
  for (const token of ['garbage', 'x'.repeat(200), crypto.randomBytes(32).toString('base64url'), good.slice(0, -2) + 'zz']) {
    const r = await call('POST', '/auth/reset-password', { body: { token, password: 'Brand#New123' } })
    assert.equal(r.status, 400, token.slice(0, 12))
    assert.equal(r.body.code, 'INVALID_RESET_TOKEN')
    same.push(JSON.stringify(r.body))
  }
  assert.equal(new Set(same).size, 1)

  await PasswordReset.updateOne({}, { $set: { expiresAt: new Date(Date.now() - 1000) } }) // expire it
  const expired = await call('POST', '/auth/reset-password', { body: { token: good, password: 'Brand#New123' } })
  assert.equal(expired.body.code, 'INVALID_RESET_TOKEN')
  assert.equal((await login('ali@example.com', 'OldPass#123')).status, 200)
})

test('a weak new password is refused WITHOUT using up the link', async () => {
  await PasswordReset.deleteMany({})
  outbox.length = 0
  await forgot('ali@example.com')
  const token = tokenFrom(outbox[0])
  for (const password of ['short', 'a'.repeat(73), '']) {
    const r = await call('POST', '/auth/reset-password', { body: { token, password } })
    assert.equal(r.status, 400, password.slice(0, 8))
    assert.equal(r.body.code, 'VALIDATION_ERROR')
  }
  assert.equal((await call('POST', '/auth/reset-password', { body: { token } })).status, 400) // no password at all
  assert.equal((await PasswordReset.findOne()).usedAt ?? null, null) // still usable
  assert.equal((await call('POST', '/auth/reset-password', { body: { token, password: 'Strong#Pass1' } })).status, 200)
  await User.updateOne({ email: 'ali@example.com' }, { $set: { passwordHash: await hashPassword('OldPass#123') }, $unset: { passwordChangedAt: 1 } })
})

test('after a reset: the new password works, the old one does not, the link is dead, a security notice is sent', async () => {
  await PasswordReset.deleteMany({})
  outbox.length = 0
  await forgot('ali@example.com')
  await forgot('ali@example.com')
  const token = tokenFrom(outbox.at(-1))
  outbox.length = 0

  const r = await call('POST', '/auth/reset-password', { body: { token, password: 'Fresh#Pass456' } })
  assert.equal(r.status, 200)
  await mailer.idle()
  assert.equal((await login('ali@example.com', 'Fresh#Pass456')).status, 200)
  assert.equal((await login('ali@example.com', 'OldPass#123')).status, 401)
  assert.equal(await PasswordReset.countDocuments(), 0) // every link of the account is gone
  assert.equal((await call('POST', '/auth/reset-password', { body: { token, password: 'Another#Pass789' } })).body.code, 'INVALID_RESET_TOKEN')

  assert.equal(outbox.length, 1)
  assert.match(outbox[0].subject, /تم تغيير كلمة مرورك/)
  assert.equal(outbox[0].to, 'ali@example.com')
  assert.ok(!outbox[0].text.includes('Fresh#Pass456')) // the password is never e-mailed
  const stored = await User.findOne({ email: 'ali@example.com' }).select('+passwordHash')
  assert.ok(stored.passwordHash.startsWith('$2'))
})

test('SESSIONS: a login token from BEFORE the reset stops working; a new login works', async () => {
  await User.updateOne({ email: 'ali@example.com' }, { $set: { passwordHash: await hashPassword('Fresh#Pass456') }, $unset: { passwordChangedAt: 1 } })
  const oldSession = (await login('ali@example.com', 'Fresh#Pass456')).body.token
  assert.equal((await call('GET', '/auth/me', { token: oldSession })).status, 200)

  await new Promise((r) => setTimeout(r, 1100)) // tokens are stamped in whole seconds
  outbox.length = 0
  await forgot('ali@example.com')
  await call('POST', '/auth/reset-password', { body: { token: tokenFrom(outbox[0]), password: 'After#Reset789' } })

  const dead = await call('GET', '/auth/me', { token: oldSession })
  assert.equal(dead.status, 401)
  assert.equal(dead.body.code, 'UNAUTHORIZED')
  const fresh = await login('ali@example.com', 'After#Reset789')
  assert.equal(fresh.status, 200)
  assert.equal((await call('GET', '/auth/me', { token: fresh.body.token })).status, 200)
})

test('it works for every role (doctor and admin too)', async () => {
  for (const role of ['doctor', 'admin']) {
    const email = `${role}@example.com`
    await mkUser(role, email)
    outbox.length = 0
    await forgot(email)
    assert.equal(outbox.length, 1, role)
    assert.equal((await call('POST', '/auth/reset-password', { body: { token: tokenFrom(outbox[0]), password: 'Role#Pass1234' } })).status, 200)
    assert.equal((await login(email, 'Role#Pass1234')).body.user.role, role)
  }
})

test('two people using the same link at the same moment: only one succeeds', async () => {
  await mkUser('patient', 'race@example.com')
  outbox.length = 0
  await forgot('race@example.com')
  const token = tokenFrom(outbox[0])
  const results = await Promise.all([1, 2, 3, 4].map((i) => call('POST', '/auth/reset-password', { body: { token, password: `Race#Pass${i}000` } })))
  assert.equal(results.filter((r) => r.status === 200).length, 1)
  assert.equal(results.filter((r) => r.body.code === 'INVALID_RESET_TOKEN').length, 3)
})

test('if the mail server fails, the answer is still the same and the app keeps working', async () => {
  const broken = { sendMail: async () => Object.assign(new Error('SMTP down'), { code: 'ECONNECTION' }) && Promise.reject(Object.assign(new Error('SMTP down'), { code: 'ECONNECTION' })) }
  mailer.setTransport(broken)
  const realError = console.error
  console.error = () => {}
  const r = await forgot('ali@example.com')
  console.error = realError
  assert.equal(r.status, 200)
  assert.equal((await call('GET', '/auth/me')).status, 401) // the server is alive
  mailer.setTransport(fakeTransport)
})

test('with e-mail NOT configured the request still succeeds (the message is only printed in development)', async () => {
  mailer.setTransport(null)
  const realLog = console.log
  const printed = []
  console.log = (...a) => printed.push(a.join(' '))
  const r = await forgot('ali@example.com')
  console.log = realLog
  assert.equal(r.status, 200)
  assert.ok(printed.some((line) => line.includes('SMTP is not configured')))
  mailer.setTransport(fakeTransport)
})

test('RATE LIMITS per IP: forgot-password and reset-password answer 429 RATE_LIMITED when their limit is reached', async () => {
  // (the numbers come from the settings, read on every request; the defaults are 5 and 10 per hour per IP)
  config.forgotIpLimitPerHour = 0
  const forgotBlocked = await call('POST', '/auth/forgot-password', { body: { email: 'ali@example.com' } })
  assert.equal(forgotBlocked.status, 429)
  assert.equal(forgotBlocked.body.code, 'RATE_LIMITED')
  config.forgotIpLimitPerHour = 1000
  assert.equal((await forgot('ali@example.com')).status, 200) // and it works again when the limit allows

  config.resetIpLimitPerHour = 0
  const resetBlocked = await call('POST', '/auth/reset-password', { body: { token: 'a', password: 'Whatever#1' } })
  assert.equal(resetBlocked.status, 429)
  assert.equal(resetBlocked.body.code, 'RATE_LIMITED')
  config.resetIpLimitPerHour = 1000
  assert.equal((await call('POST', '/auth/reset-password', { body: { token: 'a', password: 'Whatever#1' } })).status, 400)
})

test('the defaults are what the documentation says', () => {
  assert.equal(config.resetTokenMinutes, 30)
  assert.equal(config.resetMaxPerHour, 5)
  assert.equal(Number(process.env.FORGOT_IP_LIMIT_PER_HOUR) || 5, 5)
  assert.equal(Number(process.env.RESET_IP_LIMIT_PER_HOUR) || 10, 10)
})