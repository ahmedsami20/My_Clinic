/**
 * The mail settings and the guarantees of the mailer. No database needed.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/not_used_test'
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123456'
process.env.NODE_ENV = 'test'
delete process.env.SMTP_USER
delete process.env.SMTP_PASS
delete process.env.EMAIL_FROM

const { config } = await import('../src/config/env.js')
const mailer = await import('../src/services/mailer.js')
const { escapeHtml, resetPasswordEmail, appointmentEmail } = await import('../src/services/emailTemplates.js')

test('Brevo settings: smtp-relay.brevo.com, port 587, STARTTLS required, login + key', () => {
  assert.equal(config.smtp.host, 'smtp-relay.brevo.com')
  assert.equal(config.smtp.port, 587)
  const o = mailer.smtpOptions({ host: 'smtp-relay.brevo.com', port: 587, user: 'u@smtp-brevo.com', pass: 'key' })
  assert.equal(o.host, 'smtp-relay.brevo.com')
  assert.equal(o.port, 587)
  assert.equal(o.secure, false) // upgraded with STARTTLS
  assert.equal(o.requireTLS, true) // refuses to continue in clear text
  assert.deepEqual(o.auth, { user: 'u@smtp-brevo.com', pass: 'key' })
  assert.ok(o.connectionTimeout > 0 && o.socketTimeout > 0) // never hangs forever
})

test('port 465 is SSL from the start; a local test server (Mailpit...) does not need TLS; a remote one always does', () => {
  assert.equal(mailer.smtpOptions({ host: 'smtp-relay.brevo.com', port: 465, user: 'u', pass: 'p' }).secure, true)
  assert.equal(mailer.smtpOptions({ host: 'smtp-relay.brevo.com', port: 2525, user: 'u', pass: 'p' }).requireTLS, true)
  for (const host of ['localhost', '127.0.0.1']) assert.equal(mailer.smtpOptions({ host, port: 1025, user: 'u', pass: 'p' }).requireTLS, false)
  assert.equal(mailer.smtpOptions({ host: 'mail.example.com', port: 587, user: 'u', pass: 'p' }).requireTLS, true)
})

test('e-mail counts as configured only with login, key AND a sender', () => {
  const saved = { ...config.smtp, from: config.emailFrom }
  for (const [user, pass, from, expected] of [
    ['', '', '', false], ['u', '', '', false], ['u', 'p', '', false], ['', 'p', 'a@b.co', false], ['u', 'p', 'a@b.co', true]
  ]) {
    config.smtp = { ...saved, user, pass }
    config.emailFrom = from
    assert.equal(mailer.isConfigured(), expected, `${user}/${pass}/${from}`)
  }
  config.smtp = { host: saved.host, port: saved.port, user: saved.user, pass: saved.pass }
  config.emailFrom = saved.from
})

test('canSend: false with nothing configured, true once a transport is injected', () => {
  mailer.setTransport(null)
  assert.equal(mailer.canSend(), false)
  mailer.setTransport({ sendMail: async () => ({ messageId: 'x' }) })
  assert.equal(mailer.canSend(), true)
  mailer.setTransport(null)
})

test('a subject never contains a line break (no header injection)', async () => {
  const seen = []
  mailer.setTransport({ sendMail: async (m) => (seen.push(m), { messageId: 'x' }) })
  await mailer.sendMail({ to: 'a@b.co', subject: 'Hi\r\nBcc: evil@evil.example\nX: y', text: 't' })
  assert.ok(!/[\r\n]/.test(seen[0].subject))
  mailer.setTransport(null)
})

test('a failing background task is logged by error CODE only: no address, no text, no password', async () => {
  const logged = []
  const real = console.error
  console.error = (...a) => logged.push(a.join(' '))
  await mailer.background(Promise.reject(Object.assign(new Error('535 5.7.8 Authentication failed for secret-user@x.com with key xsmtpsib-SECRET'), { code: 'EAUTH' })))
  console.error = real
  assert.equal(logged.length, 1)
  assert.ok(logged[0].includes('EAUTH'))
  for (const secret of ['secret-user', 'xsmtpsib', 'Authentication failed']) assert.ok(!logged[0].includes(secret), secret)
})

test('idle() waits for background tasks', async () => {
  let done = false
  mailer.background(new Promise((r) => setTimeout(() => ((done = true), r()), 30)))
  await mailer.idle()
  assert.equal(done, true)
})

test('templates: HTML escaping and complete bilingual content', () => {
  assert.equal(escapeHtml(`<a href="x">'&</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&lt;/a&gt;')
  const link = 'http://localhost:5173/reset-password?token=abc'
  const ar = resetPasswordEmail({ name: 'علي', link, minutes: 30, locale: 'ar' })
  const en = resetPasswordEmail({ name: 'Ali', link, minutes: 30, locale: 'en' })
  for (const mail of [ar, en]) {
    assert.ok(mail.text.includes(link) && mail.html.includes(link) && mail.text.includes('30'))
    assert.ok(mail.subject && mail.html && mail.text)
  }
  assert.match(ar.html, /dir="rtl"/)
  assert.match(en.html, /dir="ltr"/)

  const base = { doctorName: 'د. أحمد', doctorSpecialty: 'قلب', patientName: 'Ali', date: '2026-12-20', time: '09:00', bookingId: 'ABC1234567' }
  for (const kind of ['confirmed', 'updated', 'reminder-tomorrow', 'reminder-today']) {
    for (const locale of ['ar', 'en']) {
      const mail = appointmentEmail({ kind, appointment: { ...base, locale }, doctor: null, locale })
      assert.ok(mail.subject.length > 5 && mail.text.includes('09:00') && mail.text.includes('ABC1234567'), `${kind}/${locale}`)
    }
  }
  const en2 = appointmentEmail({ kind: 'confirmed', appointment: { ...base, locale: 'en' }, doctor: null, locale: 'en' })
  assert.ok(en2.text.includes('Cardiology')) // the English specialty name
})