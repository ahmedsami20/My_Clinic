import { Appointment, EmailClaim } from '../models/index.js'
import mongoose from 'mongoose'
import { config } from '../config/env.js'
import { todayString, addDays, hourInZone } from '../utils/dates.js'
import { canSend } from '../services/mailer.js'
import { sendAppointmentEmail } from '../services/appointmentEmails.js'
import { APPOINTMENT_STATUS } from '../constants.js'

const MAX_ATTEMPTS = 3
const NOT_RIGHT_AFTER_BOOKING_HOURS = 12

/**
 * E-mail reminder for confirmed appointments that are TOMORROW (or today, if tomorrow's reminder never went out).
 *  - only between REMINDER_FROM_HOUR and REMINDER_TO_HOUR Egypt time (nobody gets a mail at 3 am)
 *  - not for a booking made in the last 12 hours (they just received the confirmation)
 *  - one e-mail per appointment and visit time: a unique key is INSERTED before sending (see models/EmailClaim.js), so two
 *    servers running this job (or two overlapping runs) can never send it twice; a failed send releases the key, at most
 *    3 tries
 * `now` can be given to test it.
 */
export async function runReminderJob({ now = new Date() } = {}) {
  const result = { sent: 0, failed: 0, skipped: '' }
  if (!config.bookingEmails || !config.remindersEnabled) return { ...result, skipped: 'disabled' }
  if (!canSend()) return { ...result, skipped: 'email-not-configured' }

  const hour = hourInZone(config.timezone, now)
  if (hour < config.reminderFromHour || hour >= config.reminderToHour) return { ...result, skipped: 'outside-hours' }

  const today = todayString(config.timezone, now)
  const tomorrow = addDays(today, 1)

  const candidates = await Appointment.find({
    status: APPOINTMENT_STATUS.CONFIRMED,
    date: mongoose.trusted({ $in: [today, tomorrow] }),
    reminderSentAt: null, // null matches "never sent" (also for appointments created before this feature)
    createdAt: mongoose.trusted({ $lte: new Date(now.getTime() - NOT_RIGHT_AFTER_BOOKING_HOURS * 3600 * 1000) })
  }).limit(200)

  for (const candidate of candidates) {
    if ((candidate.reminderAttempts || 0) >= MAX_ATTEMPTS) continue

    // claim it: the unique key is accepted for only one of any number of simultaneous attempts
    const key = `${candidate.id}:reminder:${candidate.date}:${candidate.time}`
    try {
      await EmailClaim.create({ key })
    } catch (error) {
      if (error.code === 11000) continue // someone else is sending (or sent) this one
      throw error
    }

    try {
      await sendAppointmentEmail(candidate, candidate.date === today ? 'reminder-today' : 'reminder-tomorrow')
      await Appointment.updateOne({ _id: candidate._id }, { $set: { reminderSentAt: now }, $inc: { reminderAttempts: 1 } })
      result.sent++
    } catch (error) {
      await EmailClaim.deleteOne({ key }) // release it: the next run tries again (up to 3 times)
      await Appointment.updateOne({ _id: candidate._id }, { $inc: { reminderAttempts: 1 } })
      result.failed++
      console.error('reminder e-mail failed:', error?.code || error?.responseCode || error?.name || 'error')
    }
  }
  // keep the table small: claims older than 60 days are of no use any more
  await EmailClaim.deleteMany({ createdAt: mongoose.trusted({ $lt: new Date(now.getTime() - 60 * 24 * 3600 * 1000) }) })
  return result
}

let timer = null

export function startReminderJob() {
  if (timer || !config.bookingEmails || !config.remindersEnabled) return
  timer = setInterval(() => runReminderJob().catch((e) => console.error('reminder job failed:', e?.name || 'error')), config.reminderIntervalMinutes * 60 * 1000)
  timer.unref() // never keeps the process alive on its own
  console.log(`Reminder e-mails: checking every ${config.reminderIntervalMinutes} min (${config.reminderFromHour}:00-${config.reminderToHour}:00 Egypt time)`)
}

export function stopReminderJob() {
  clearInterval(timer)
  timer = null
}