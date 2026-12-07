import { config } from '../config/env.js'

/** Today's date as 'YYYY-MM-DD' in the app timezone (Egypt), the same format the appointments use. */
export const todayString = (timeZone = config.timezone, now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

/** The current time in the app timezone as 'HH:mm' (e.g. '14:05'). */
export const nowTimeString = (timeZone = config.timezone, now = new Date()) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(now)

/** The hour (0-23) in the app timezone. */
export const hourInZone = (timeZone = config.timezone, now = new Date()) =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hour12: false }).format(now)) % 24

/** True only for a real calendar date written as YYYY-MM-DD (rejects 2026-02-31). */
export const isRealDate = (value) => {
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

/** 'YYYY-MM-DD' + n days -> 'YYYY-MM-DD'. */
export const addDays = (value, n) => {
  const d = new Date(`${value}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}