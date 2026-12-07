import { config } from '../config/env.js'

/**
 * The texts of the e-mails, in Arabic (right-to-left) and English. Everything that comes from a user (names, notes)
 * is HTML-escaped; links are built by us from CLIENT_URL.
 */
const SPECIALTY_EN = {
  'طب عام': 'General medicine', أطفال: 'Pediatrics', أسنان: 'Dentistry', جلدية: 'Dermatology',
  عيون: 'Ophthalmology', قلب: 'Cardiology', عظام: 'Orthopedics', 'نساء وولادة': 'Obstetrics & gynecology'
}

export const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const isAr = (locale) => locale !== 'en'
const brand = (locale) => (isAr(locale) ? 'عيادتي' : 'My Clinic')

/** The common frame of every message. `rows` = [[label, value], ...] shown as a small table. */
function layout({ locale, title, intro, rows = [], button, outro }) {
  const rtl = isAr(locale)
  const align = rtl ? 'right' : 'left'
  const rowsHtml = rows
    .map(([label, value]) => `<tr><td style="padding:6px 0;color:#667;width:38%">${escapeHtml(label)}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(value)}</td></tr>`)
    .join('')
  const buttonHtml = button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(button.url)}" style="background:#667eea;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;display:inline-block">${escapeHtml(button.label)}</a></p>
       <p style="font-size:12px;color:#889;word-break:break-all">${escapeHtml(button.fallback)}<br>${escapeHtml(button.url)}</p>`
    : ''
  const html = `<!doctype html>
<html lang="${rtl ? 'ar' : 'en'}" dir="${rtl ? 'rtl' : 'ltr'}"><body style="margin:0;background:#f3f4fb;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:linear-gradient(135deg,#667eea,#764ba2);background-color:#667eea;color:#fff;padding:18px 24px;font-size:20px;text-align:${align}">${escapeHtml(brand(locale))}</td></tr>
<tr><td style="padding:24px;text-align:${align};color:#2c3e50;line-height:1.7">
<h2 style="margin:0 0 12px;font-size:18px">${escapeHtml(title)}</h2>
<p style="margin:0 0 12px">${escapeHtml(intro)}</p>
${rowsHtml ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0">${rowsHtml}</table>` : ''}
${buttonHtml}
${outro ? `<p style="margin:12px 0 0;color:#667;font-size:13px">${escapeHtml(outro)}</p>` : ''}
</td></tr></table></td></tr></table></body></html>`

  const text = [
    title, '', intro, '',
    ...rows.map(([l, v]) => `${l}: ${v}`),
    ...(button ? ['', `${button.label}: ${button.url}`] : []),
    ...(outro ? ['', outro] : [])
  ].join('\n')
  return { html, text }
}

// ------------------------------------------------------------------ password
export function resetPasswordEmail({ name, link, minutes, locale }) {
  const ar = isAr(locale)
  const { html, text } = layout({
    locale,
    title: ar ? 'استعادة كلمة المرور' : 'Reset your password',
    intro: ar
      ? `مرحبًا ${name}، وصلنا طلب لتغيير كلمة مرور حسابك. اضغط الزر لاختيار كلمة مرور جديدة. الرابط صالح لمدة ${minutes} دقيقة ويُستخدم مرة واحدة.`
      : `Hello ${name}, we received a request to change your account password. Press the button to choose a new one. The link works for ${minutes} minutes and can be used once.`,
    button: { label: ar ? 'اختيار كلمة مرور جديدة' : 'Choose a new password', url: link, fallback: ar ? 'إن لم يعمل الزر انسخ هذا الرابط في المتصفح:' : 'If the button does not work, copy this link into your browser:' },
    outro: ar ? 'إن لم تطلب أنت ذلك فتجاهل هذه الرسالة، ولن يتغير شيء في حسابك.' : 'If you did not ask for this, ignore this message: nothing changes in your account.'
  })
  return { subject: ar ? 'استعادة كلمة المرور - عيادتي' : 'Reset your password - My Clinic', text, html }
}

export function passwordChangedEmail({ name, locale }) {
  const ar = isAr(locale)
  const { html, text } = layout({
    locale,
    title: ar ? 'تم تغيير كلمة المرور' : 'Your password was changed',
    intro: ar
      ? `مرحبًا ${name}، تم تغيير كلمة مرور حسابك الآن، وتم تسجيل خروجك من الأجهزة الأخرى.`
      : `Hello ${name}, your account password was just changed, and you were signed out of your other devices.`,
    outro: ar ? 'إن لم تكن أنت من فعل ذلك فاطلب استعادة كلمة المرور فورًا وتواصل معنا.' : 'If this was not you, reset your password again right away and contact us.'
  })
  return { subject: ar ? 'تم تغيير كلمة مرورك - عيادتي' : 'Your password was changed - My Clinic', text, html }
}

// ------------------------------------------------------------------ appointments
const KINDS = {
  confirmed: { ar: ['تم تأكيد حجزك', 'تم حجز موعدك بنجاح. هذه تفاصيله:'], en: ['Your booking is confirmed', 'Your appointment was booked. Here are the details:'] },
  updated: { ar: ['تم تعديل موعدك', 'تم تعديل موعدك. هذه التفاصيل الجديدة:'], en: ['Your appointment was updated', 'Your appointment was changed. Here are the new details:'] },
  'reminder-tomorrow': { ar: ['تذكير بموعدك غدًا', 'نذكّرك بموعدك غدًا:'], en: ['Reminder: your appointment is tomorrow', 'A reminder of your appointment tomorrow:'] },
  'reminder-today': { ar: ['تذكير بموعدك اليوم', 'نذكّرك بموعدك اليوم:'], en: ['Reminder: your appointment is today', 'A reminder of your appointment today:'] }
}

const longDate = (date, locale) =>
  new Intl.DateTimeFormat(isAr(locale) ? 'ar-EG' : 'en-GB', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

/** kind: 'confirmed' | 'updated' | 'reminder-tomorrow' | 'reminder-today'. `doctor` (may be null) gives the English name and place. */
export function appointmentEmail({ kind, appointment, doctor, locale }) {
  const ar = isAr(locale)
  const [title, intro] = KINDS[kind][ar ? 'ar' : 'en']
  const doctorName = ar ? appointment.doctorName : doctor?.nameEn || appointment.doctorName
  const place = ar ? appointment.doctorLocation || doctor?.location : doctor?.locationEn || appointment.doctorLocation || doctor?.location
  const specialty = ar ? appointment.doctorSpecialty : SPECIALTY_EN[appointment.doctorSpecialty] || appointment.doctorSpecialty

  const rows = [
    [ar ? 'الطبيب' : 'Doctor', doctorName],
    [ar ? 'التخصص' : 'Specialty', specialty],
    ...(place ? [[ar ? 'العيادة / المستشفى' : 'Clinic / hospital', place]] : []),
    [ar ? 'التاريخ' : 'Date', longDate(appointment.date, locale)],
    [ar ? 'الوقت' : 'Time', appointment.time],
    [ar ? 'اسم المريض' : 'Patient', appointment.patientName],
    [ar ? 'رقم الحجز' : 'Booking number', appointment.bookingId]
  ]
  const { html, text } = layout({
    locale,
    title,
    intro,
    rows,
    button: { label: ar ? 'عرض مواعيدي' : 'View my appointments', url: `${config.clientUrl}/my-appointments`, fallback: ar ? 'أو انسخ هذا الرابط:' : 'Or copy this link:' },
    outro: ar ? 'يمكنك تعديل الموعد أو حذفه من صفحة «مواعيدي» قبل موعده بأكثر من 24 ساعة.' : 'You can edit or delete the appointment from "My appointments" more than 24 hours before it.'
  })
  return { subject: `${title} - ${brand(locale)}`, text, html }
}