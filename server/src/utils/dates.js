import { config } from '../config/env.js'

/** Today's date as 'YYYY-MM-DD' in the app timezone (Egypt), the same format the appointments use. */
export const todayString = (timeZone = config.timezone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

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