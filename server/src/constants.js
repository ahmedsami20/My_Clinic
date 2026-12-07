/**
 * Values shared by the models, validators and controllers.
 * They are identical to the ones the Vue app already uses, so no front-end change is needed.
 */
export const ROLES = ['patient', 'doctor', 'admin']

export const DOCTOR_STATUS = { ACTIVE: 'active', PENDING: 'pending' }

// Same specialties as src/data/doctors.js (without the "all" filter entry)
export const SPECIALTIES = ['طب عام', 'أطفال', 'أسنان', 'جلدية', 'عيون', 'قلب', 'عظام', 'نساء وولادة']

// Arabic values on purpose: the Vue app stores, filters and translates them as they are.
export const APPOINTMENT_STATUS = {
  CONFIRMED: 'مؤكد',
  PENDING: 'في الانتظار',
  CANCELLED: 'ملغي',
  COMPLETED: 'مكتمل',
  NO_SHOW: 'لم يحضر'
}
// Statuses that occupy the doctor's time slot (everything except cancelled)
export const SLOT_HOLDING_STATUSES = Object.values(APPOINTMENT_STATUS).filter((s) => s !== APPOINTMENT_STATUS.CANCELLED)

export const SLOT_REGEX = /^([01]?\d|2[0-3]):[0-5]\d$/ // 09:00, 2:30, 14:00
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/ // YYYY-MM-DD (the format of <input type="date">)
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const EG_MOBILE_REGEX = /^01[0-9]{9}$/ // same rule as the registration form
export const CONTACT_PHONE_REGEX = /^\+?[0-9\s]{8,15}$/ // doctor's public phone (same rule as the admin form)

// ---- medical records ----
export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']
export const RECORD_STATUS = { OPEN: 'open', FOLLOW_UP: 'follow_up', CLOSED: 'closed' }
export const FILE_CATEGORIES = ['prescription', 'lab', 'radiology', 'other'] // روشتة / تحاليل / أشعة / أخرى

export const DEFAULT_SLOTS = ['09:00', '10:30', '12:00', '02:00', '03:30']