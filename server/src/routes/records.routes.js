import { Router } from 'express'
import { authenticate, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { validObjectId } from '../middleware/objectId.js'
import { uploadLimiter } from '../middleware/rateLimiters.js'
import { uploadSingle } from '../middleware/upload.js'
import { loadRecord, treatingDoctorOnly } from '../services/recordAccess.js'
import {
  listMine,
  listForDoctor,
  getRecord,
  createRecord,
  updateRecord,
  deleteRecord,
  addEntry,
  updateEntry,
  deleteEntry
} from '../controllers/records.controller.js'
import { uploadFile, downloadFile, updateFile, deleteFile } from '../controllers/recordFiles.controller.js'
import {
  createRecordSchema,
  updateRecordSchema,
  createEntrySchema,
  updateEntrySchema,
  recordListQuerySchema,
  uploadFieldsSchema,
  updateFileSchema
} from '../validators/records.js'

const router = Router()
const patientOnly = [authenticate, requireRole('patient')]
const doctorOnly = [authenticate, requireRole('doctor')]
const patientOrDoctor = [authenticate, requireRole('patient', 'doctor')] // the admin is NOT here on purpose

// lists (before /:id)
router.get('/mine', ...patientOnly, listMine)
router.get('/doctor', ...doctorOnly, validate(recordListQuerySchema, 'query'), listForDoctor)

// create (doctor, from a completed appointment of theirs)
router.post('/', ...doctorOnly, validate(createRecordSchema), createRecord)

// one record: loadRecord enforces "patient or treating doctor, nobody else" for everything below
router.get('/:id', validObjectId(), ...patientOrDoctor, loadRecord, getRecord)
router.put('/:id', validObjectId(), ...patientOrDoctor, loadRecord, treatingDoctorOnly, validate(updateRecordSchema), updateRecord)
router.delete('/:id', validObjectId(), ...patientOrDoctor, loadRecord, treatingDoctorOnly, deleteRecord)

// visits / follow-ups
router.post('/:id/entries', validObjectId(), ...patientOrDoctor, loadRecord, treatingDoctorOnly, validate(createEntrySchema), addEntry)
router.put(
  '/:id/entries/:entryId',
  validObjectId(),
  validObjectId('entryId'),
  ...patientOrDoctor,
  loadRecord,
  treatingDoctorOnly,
  validate(updateEntrySchema),
  updateEntry
)
router.delete('/:id/entries/:entryId', validObjectId(), validObjectId('entryId'), ...patientOrDoctor, loadRecord, treatingDoctorOnly, deleteEntry)

// files. Upload: the doctor is checked BEFORE the body is read, so nobody else can make the server receive a big file.
router.post(
  '/:id/files',
  validObjectId(),
  ...patientOrDoctor,
  loadRecord,
  treatingDoctorOnly,
  uploadLimiter,
  uploadSingle,
  validate(uploadFieldsSchema),
  uploadFile
)
router.get('/:id/files/:fileId', validObjectId(), validObjectId('fileId'), ...patientOrDoctor, loadRecord, downloadFile)
router.put(
  '/:id/files/:fileId',
  validObjectId(),
  validObjectId('fileId'),
  ...patientOrDoctor,
  loadRecord,
  treatingDoctorOnly,
  validate(updateFileSchema),
  updateFile
)
router.delete('/:id/files/:fileId', validObjectId(), validObjectId('fileId'), ...patientOrDoctor, loadRecord, treatingDoctorOnly, deleteFile)

export default router