import multer from 'multer'
import { config } from '../config/env.js'
import { AppError } from '../utils/AppError.js'

// The file is kept in memory first (one file, size-limited), checked, and only then written to disk:
// a rejected file never touches the disk.
const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1, fields: 6, fieldSize: 2048, parts: 8 }
}).single('file') // the form field must be named "file"

export const uploadSingle = (req, res, next) =>
  parser(req, res, (error) => {
    if (!error) return next()
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError(413, 'FILE_TOO_LARGE', `The file is larger than ${config.maxUploadBytes / 1024 / 1024} MB`))
    }
    // Anything else that fails while READING the body is the client's fault (broken multipart data, missing boundary,
    // cut connection, unexpected field...), so it is a 400 and not a server error.
    next(new AppError(400, 'BAD_UPLOAD', 'The upload could not be read'))
  })