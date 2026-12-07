import fs from 'node:fs/promises'
import path from 'node:path'
import { config } from '../config/env.js'

/**
 * Where the medical files live on disk:  <UPLOAD_DIR>/records/<recordId>/<fileId>.<ext>
 * The folder is outside anything the website serves, and the names are random ids that WE generate (never a name
 * that came from the user), so a client cannot choose or guess a path.
 */
const ROOT = () => path.join(config.uploadDir, 'records')
const ID = /^[a-f\d]{24}$/i
const EXT = /^(jpg|png|webp|pdf)$/

export const recordDir = (recordId) => {
  if (!ID.test(String(recordId))) throw new Error('Invalid record id')
  return path.join(ROOT(), String(recordId))
}

export const filePathOf = (recordId, fileId, ext) => {
  if (!ID.test(String(fileId)) || !EXT.test(ext)) throw new Error('Invalid file reference')
  const full = path.join(recordDir(recordId), `${fileId}.${ext}`)
  // defence in depth: whatever happened above, the result must stay inside the records folder
  if (!full.startsWith(ROOT() + path.sep)) throw new Error('Path escape')
  return full
}

export async function saveFile(recordId, fileId, ext, buffer) {
  await fs.mkdir(recordDir(recordId), { recursive: true, mode: 0o700 })
  await fs.writeFile(filePathOf(recordId, fileId, ext), buffer, { flag: 'wx', mode: 0o600 }) // wx: never overwrite
}

export const removeFile = (recordId, fileId, ext) => fs.rm(filePathOf(recordId, fileId, ext), { force: true })

export const removeRecordFolder = (recordId) => fs.rm(recordDir(recordId), { recursive: true, force: true })

export const statFile = (recordId, fileId, ext) => fs.stat(filePathOf(recordId, fileId, ext))