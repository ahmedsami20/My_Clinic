/**
 * Initial data. Safe to run more than once (it never duplicates or overwrites).
 *
 *   npm run seed                  creates the first admin account + builds the indexes
 *   npm run seed -- --demo        also adds the 12 sample doctors (active, profile only, no login)
 *
 * The admin comes from .env (ADMIN_EMAIL / ADMIN_PASSWORD): there is no built-in default password.
 */
import { readFile } from 'node:fs/promises'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { config } from '../src/config/env.js'
import { connectDB, disconnectDB } from '../src/config/db.js'
import { User, Doctor, Appointment } from '../src/models/index.js'
import { DOCTOR_STATUS } from '../src/constants.js'

const withDemo = process.argv.includes('--demo')

function readAdminEnv() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD || ''
  const name = (process.env.ADMIN_NAME || 'مسؤول النظام').trim()
  const phone = (process.env.ADMIN_PHONE || '01000000000').trim()

  const problems = []
  if (!email) problems.push('ADMIN_EMAIL is missing')
  if (password.length < 8) problems.push('ADMIN_PASSWORD is missing or shorter than 8 characters')
  if (problems.length) {
    console.error(`Cannot create the admin account:\n - ${problems.join('\n - ')}\nSet them in server/.env and run again.`)
    process.exit(1)
  }
  return { email, password, name, phone }
}

async function seedAdmin({ email, password, name, phone }) {
  const existing = await User.findOne({ email })
  if (existing) {
    if (existing.role !== 'admin') {
      console.error(`The email ${email} already belongs to a ${existing.role} account. Use another ADMIN_EMAIL.`)
      process.exit(1)
    }
    console.log(`Admin ${email} already exists (left unchanged).`)
    return
  }
  const passwordHash = await bcrypt.hash(password, 12)
  await User.create({ name, email, phone, passwordHash, role: 'admin' }) // validated by the schema
  console.log(`Admin account created: ${email}`)
}

async function seedDemoDoctors() {
  const file = new URL('./data/doctors.seed.json', import.meta.url)
  const doctors = JSON.parse(await readFile(file, 'utf-8'))
  let created = 0
  for (const d of doctors) {
    const exists = await Doctor.exists({ name: d.name, specialty: d.specialty })
    if (exists) continue
    // the sample file contains made-up ratings: ignore them, real ratings come from patients
    await Doctor.create({ ...d, rating: 0, ratingCount: 0, status: DOCTOR_STATUS.ACTIVE })
    created++
  }
  console.log(`Demo doctors: ${created} created, ${doctors.length - created} already existed.`)
}

async function main() {
  const admin = readAdminEnv() // validate before touching the database
  await connectDB()

  // Build the indexes now (unique email, one active booking per slot, ...) and report problems clearly.
  try {
    await Promise.all([User.init(), Doctor.init(), Appointment.init()])
    console.log('Indexes ready.')
  } catch (error) {
    console.error(`Could not create indexes: ${error.message}\n(The appointments index needs MongoDB 6.0 or newer.)`)
    process.exit(1)
  }

  await seedAdmin(admin)
  if (withDemo) await seedDemoDoctors()
}

main()
  .catch((error) => {
    console.error('Seed failed:', config.isProd ? error.name : error)
    process.exitCode = 1
  })
  .finally(() => disconnectDB().then(() => mongoose.connection.close().catch(() => {})))