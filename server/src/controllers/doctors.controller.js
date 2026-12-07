import mongoose from 'mongoose'
import { Doctor, User, Appointment, PUBLIC_DOCTOR_FIELDS } from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { todayString } from '../utils/dates.js'
import { APPOINTMENT_STATUS, DOCTOR_STATUS } from '../constants.js'

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const notFound = () => new AppError(404, 'NOT_FOUND', 'Doctor not found')

/**
 * GET /api/doctors            public: ACTIVE doctors only, public fields only
 * GET /api/doctors?all=true   admin only (the route checks): every doctor, including pending ones and the license number
 * Optional filters: ?specialty=قلب  and  ?q=text (searches the doctor's name only, there is no city search)
 */
export const listDoctors = asyncHandler(async (req, res) => {
  const { specialty, q } = req.validQuery
  const adminView = req.query.all === 'true'

  const filter = adminView ? {} : { status: DOCTOR_STATUS.ACTIVE }
  if (specialty) filter.specialty = specialty
  if (q) {
    // escaped and passed as a RegExp object, so user text can never act as a query operator or a regex
    const rx = new RegExp(escapeRegex(q), 'i')
    filter.$or = [{ name: rx }, { nameEn: rx }]
  }

  let query = Doctor.find(filter)
  if (!adminView) query = query.select(PUBLIC_DOCTOR_FIELDS)
  // public: keep the creation order (stable list). admin: pending first (they need action), then newest.
  query = query.sort(adminView ? { status: -1, createdAt: -1 } : { createdAt: 1, _id: 1 }).limit(200)

  res.json(await query)
})

/** GET /api/doctors/:id  public, active doctors only (a pending doctor looks like a missing one) */
export const getDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ _id: req.params.id, status: DOCTOR_STATUS.ACTIVE }).select(PUBLIC_DOCTOR_FIELDS)
  if (!doctor) throw notFound()
  res.json(doctor)
})

/** POST /api/doctors  admin: adds a doctor (a profile without a login account) */
export const createDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.create(req.body)
  res.status(201).json(doctor)
})

/** PUT /api/doctors/:id  admin: edit, approve (status: 'active') or suspend (status: 'pending') */
export const updateDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id)
  if (!doctor) throw notFound()

  doctor.set(req.body) // body only holds whitelisted, validated fields
  await doctor.save()

  // keep the doctor's login name in step with the profile name (the header shows it)
  if (req.body.name && doctor.user) await User.updateOne({ _id: doctor.user }, { name: doctor.name })

  res.json(doctor)
})

/**
 * DELETE /api/doctors/:id  admin
 * - If the doctor still has UPCOMING active appointments -> 409 HAS_UPCOMING_APPOINTMENTS { count }.
 *   Repeat with ?cancelAppointments=true to cancel those appointments and delete anyway.
 * - Past appointments are kept (they contain a snapshot of the doctor's name).
 * - The doctor's login account is deleted too (an account without a profile is useless, and the
 *   email becomes free again). Its tokens stop working immediately.
 */
export const deleteDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id)
  if (!doctor) throw notFound()

  // `trusted`: these operators are written by us, not by the client (see sanitizeFilter in db.js)
  const upcoming = {
    doctor: doctor._id,
    status: mongoose.trusted({ $in: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.PENDING] }),
    date: mongoose.trusted({ $gte: todayString() })
  }
  const count = await Appointment.countDocuments(upcoming)

  let cancelled = 0
  if (count > 0) {
    if (req.query.cancelAppointments !== 'true') {
      throw new AppError(409, 'HAS_UPCOMING_APPOINTMENTS', 'This doctor has upcoming appointments', { count })
    }
    const result = await Appointment.updateMany(upcoming, { $set: { status: APPOINTMENT_STATUS.CANCELLED } })
    cancelled = result.modifiedCount
  }

  await Doctor.deleteOne({ _id: doctor._id })

  let accountDeleted = false
  if (doctor.user) accountDeleted = (await User.deleteOne({ _id: doctor.user })).deletedCount > 0

  res.json({ deleted: true, cancelledAppointments: cancelled, accountDeleted })
})


export const getMyDoctorProfile = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ user: req.user._id })
    .select('name nameEn specialty location locationEn yearsExperience price rating ratingCount availableSlots phone email image status')

  if (!doctor) throw notFound()

  res.json(doctor)
})