import nodemailer from 'nodemailer'
import { config } from '../config/env.js'

/**
 * Sends e-mail through Brevo SMTP (smtp-relay.brevo.com, port 587 with STARTTLS).
 *
 *  - Needs SMTP_USER (the "SMTP login" from Brevo), SMTP_PASS (an SMTP key) and EMAIL_FROM (a sender verified in Brevo).
 *    Without them nothing is sent: in development the e-mail is printed in the terminal (handy: you can click the
 *    reset link), in production a warning is printed at start-up and the features that need e-mail stay quiet.
 *  - E-mail NEVER blocks or breaks what the user is doing: it is sent in the background and a failure is only logged
 *    (the error type, never the recipient, the text or the SMTP password).
 */
let transport = null
const pending = new Set()

export const isConfigured = () => Boolean(config.smtp.user && config.smtp.pass && config.emailFrom)

/** True when a message can really leave (configured, or a transport was injected by a test). */
export const canSend = () => Boolean(transport) || isConfigured()

const isLocalHost = (host) => ['localhost', '127.0.0.1', '::1'].includes(host)

/** The nodemailer settings for a server. For Brevo: smtp-relay.brevo.com, port 587, STARTTLS required. */
export function smtpOptions({ host, port, user, pass } = config.smtp) {
  return {
    host,
    port,
    secure: port === 465, // 465 = SSL from the start; 587 / 2525 upgrade with STARTTLS
    requireTLS: port !== 465 && !isLocalHost(host), // never send the password or a message in clear text to a remote server
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000
  }
}

function getTransport() {
  if (transport) return transport
  if (!isConfigured()) return null
  transport = nodemailer.createTransport(smtpOptions())
  return transport
}

/** For the tests: replace the transport (or pass null to go back to the real one). */
export const setTransport = (t) => {
  transport = t
}

const oneLine = (text) => String(text).replace(/[\r\n]+/g, ' ').trim() // a subject can never contain a header break

/** Sends one message. Resolves { sent: true } or { sent: false } when e-mail is not configured. Rejects if SMTP fails. */
export async function sendMail({ to, subject, text, html }) {
  const t = getTransport()
  if (!t) {
    if (!config.isProd) {
      console.log(`\n--- e-mail (not sent: SMTP is not configured) ---\nTo: ${to}\nSubject: ${oneLine(subject)}\n\n${text}\n--- end ---\n`)
    }
    return { sent: false }
  }
  const info = await t.sendMail({ from: config.emailFrom, to, subject: oneLine(subject), text, html })
  return { sent: true, id: info.messageId }
}

/** Runs a promise in the background: its failure is logged, never thrown. Tracked so tests and shutdown can wait. */
export function background(promise) {
  const tracked = Promise.resolve(promise).catch((error) => {
    console.error('background e-mail task failed:', error?.code || error?.responseCode || error?.name || 'error')
  })
  pending.add(tracked)
  tracked.finally(() => pending.delete(tracked))
  return tracked
}

/** Resolves when every background e-mail task has finished. */
export const idle = () => Promise.allSettled([...pending])