/**
 * Medical records (talks to the backend). Only the patient and the treating doctor can open a record.
 *
 * Lists:    getMyRecords()                 GET /records/mine      (patient)
 *           getDoctorRecords({ patientId }) GET /records/doctor    (doctor)
 * Record:   getRecord(id)                  GET    /records/:id
 *           createRecord(data)             POST   /records                 (doctor, from a COMPLETED appointment)
 *           updateRecord(id, data)         PUT    /records/:id             (doctor)
 *           deleteRecord(id)               DELETE /records/:id             (doctor)
 * Visits:   addEntry / updateEntry / deleteEntry          /records/:id/entries[/:entryId]   (doctor)
 * Files:    uploadFile / updateFile / deleteFile          /records/:id/files[/:fileId]      (doctor)
 *           fetchFile(recordId, fileId)    GET .../files/:fileId  -> Blob  (patient or doctor)
 *
 * Every call that changes a record resolves the whole updated record (except uploadFile: the new file's data).
 */
import { apiRequest } from './api'

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']
export const FILE_CATEGORIES = ['prescription', 'lab', 'radiology', 'other']
export const RECORD_STATUSES = ['open', 'follow_up', 'closed']
export const MAX_FILE_MB = 10
export const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'
const ALLOWED = ACCEPT.split(',')

/** Quick check before uploading (the server checks again, from the file's content). Returns an error key or null. */
export function checkFile(file) {
  if (!file) return 'noFile'
  if (file.size === 0) return 'empty'
  if (file.size > MAX_FILE_MB * 1024 * 1024) return 'tooLarge'
  if (!ALLOWED.includes(file.type)) return 'badType'
  return null
}

const enc = encodeURIComponent

export const getMyRecords = () => apiRequest('/records/mine')
export const getDoctorRecords = ({ patientId } = {}) => apiRequest(`/records/doctor${patientId ? `?patientId=${enc(patientId)}` : ''}`)
export const getRecord = (id) => apiRequest(`/records/${enc(id)}`)

export const createRecord = (data) => {
  const { appointmentId, diagnosis, bloodType, chronicDiseases, note } = data
  return apiRequest('/records', { method: 'POST', body: { appointmentId, diagnosis, bloodType, chronicDiseases, note } })
}
export const updateRecord = (id, data) => {
  const { diagnosis, bloodType, chronicDiseases, status } = data
  return apiRequest(`/records/${enc(id)}`, { method: 'PUT', body: { diagnosis, bloodType, chronicDiseases, status } })
}
export const deleteRecord = (id) => apiRequest(`/records/${enc(id)}`, { method: 'DELETE' })

export const addEntry = (id, { note, appointmentId, visitDate }) =>
  apiRequest(`/records/${enc(id)}/entries`, { method: 'POST', body: { note, appointmentId, visitDate } })
export const updateEntry = (id, entryId, { note, visitDate }) =>
  apiRequest(`/records/${enc(id)}/entries/${enc(entryId)}`, { method: 'PUT', body: { note, visitDate } })
export const deleteEntry = (id, entryId) => apiRequest(`/records/${enc(id)}/entries/${enc(entryId)}`, { method: 'DELETE' })

export function uploadFile(id, { file, category, description, entryId }) {
  const form = new FormData()
  form.append('file', file, file.name) // the field must be called "file"
  form.append('category', category)
  if (description) form.append('description', description)
  if (entryId) form.append('entryId', entryId)
  return apiRequest(`/records/${enc(id)}/files`, { method: 'POST', body: form, timeoutMs: 60000 })
}
export const updateFile = (id, fileId, { category, description, entryId }) =>
  apiRequest(`/records/${enc(id)}/files/${enc(fileId)}`, { method: 'PUT', body: { category, description, entryId } })
export const deleteFile = (id, fileId) => apiRequest(`/records/${enc(id)}/files/${enc(fileId)}`, { method: 'DELETE' })

/** The file as a Blob. (<img src> cannot send the login token, so files are fetched with it and shown from memory.) */
export const fetchFile = (id, fileId, { download = false } = {}) =>
  apiRequest(`/records/${enc(id)}/files/${enc(fileId)}${download ? '?download=1' : ''}`, { responseType: 'blob', timeoutMs: 60000 })