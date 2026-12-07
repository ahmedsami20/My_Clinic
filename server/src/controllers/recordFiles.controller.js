import fs from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { config } from '../config/env.js'
import { AppError } from '../utils/AppError.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { detectFileType } from '../utils/fileType.js'
import { safeDisplayName, contentDisposition } from '../utils/safeName.js'
import { fieldError } from '../services/appointmentRules.js'
import { saveFile, removeFile, filePathOf, statFile } from '../services/recordFiles.js'
import { serializeFile, serializeRecord } from '../services/recordViews.js'

const notFound = (what = 'File') => new AppError(404, 'NOT_FOUND', `${what} not found`)

/**
 * POST /api/records/:id/files  (treating doctor)  multipart/form-data: file + category [+ description] [+ entryId]
 * By the time this runs the doctor was already checked (before the upload was even read).
 * The type comes from the file's content; the stored name is a random id; the file is written to disk first and
 * removed again if saving its metadata fails.
 */
export const uploadFile = asyncHandler(async (req, res) => {
  const record = req.record
  if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'No file was sent (field name: file)')
  if (record.files.length >= config.maxRecordFiles) {
    throw new AppError(409, 'TOO_MANY_FILES', `A record can hold at most ${config.maxRecordFiles} files`)
  }

  const type = detectFileType(req.file.buffer)
  if (!type) throw new AppError(400, 'UNSUPPORTED_FILE_TYPE', 'Only JPEG, PNG, WebP images and PDF files are allowed')

  const { category, description, entryId } = req.body
  if (entryId && !record.entries.id(entryId)) throw fieldError('entryId', 'Unknown visit')

  const file = record.files.create({
    entry: entryId || undefined,
    category,
    originalName: safeDisplayName(req.file.originalname, type.ext),
    mimeType: type.mime,
    extension: type.ext,
    size: req.file.size,
    description: description ?? '',
    uploadedBy: req.user._id
  })

  await saveFile(record.id, file.id, type.ext, req.file.buffer)
  try {
    record.files.push(file)
    await record.save()
  } catch (error) {
    await removeFile(record.id, file.id, type.ext).catch(() => {})
    throw error
  }
  res.status(201).json(serializeFile(file))
})

/**
 * GET /api/records/:id/files/:fileId[?download=1]  (patient or treating doctor)
 * Images open inline, PDFs download; ?download=1 always downloads. Never cached by shared caches.
 */
export const downloadFile = asyncHandler(async (req, res) => {
  const file = req.record.files.id(req.params.fileId)
  if (!file) throw notFound()

  let stat
  try {
    stat = await statFile(req.record.id, file.id, file.extension)
  } catch {
    throw new AppError(404, 'FILE_MISSING', 'The file is no longer on the server')
  }

  const inline = file.mimeType.startsWith('image/') && req.query.download !== '1'
  res.set({
    'Content-Type': file.mimeType,
    'Content-Length': String(stat.size),
    'Content-Disposition': contentDisposition(inline ? 'inline' : 'attachment', file.originalName),
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; sandbox", // if a browser ever tried to render it as a page
    'X-Content-Type-Options': 'nosniff'
  })
  await pipeline(fs.createReadStream(filePathOf(req.record.id, file.id, file.extension)), res)
})

/** PUT /api/records/:id/files/:fileId  (treating doctor): category, description, which visit it belongs to */
export const updateFile = asyncHandler(async (req, res) => {
  const file = req.record.files.id(req.params.fileId)
  if (!file) throw notFound()

  const { category, description, entryId } = req.body
  if (entryId && !req.record.entries.id(entryId)) throw fieldError('entryId', 'Unknown visit')
  if (category !== undefined) file.category = category
  if (description !== undefined) file.description = description
  if (entryId !== undefined) file.entry = entryId || undefined

  await req.record.save()
  res.json(serializeRecord(req.record))
})

/** DELETE /api/records/:id/files/:fileId  (treating doctor) */
export const deleteFile = asyncHandler(async (req, res) => {
  const record = req.record
  const file = record.files.id(req.params.fileId)
  if (!file) throw notFound()

  const { id, extension, _id } = file
  record.files = record.files.filter((f) => !f._id.equals(_id))
  await record.save()
  await removeFile(record.id, id, extension).catch(() => {})
  res.json(serializeRecord(record))
})