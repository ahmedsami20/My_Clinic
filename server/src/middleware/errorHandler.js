import { AppError } from '../utils/AppError.js'
import { config } from '../config/env.js'

export const notFound = (req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: 'Route not found' })
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)

  let status = 500
  let code = 'INTERNAL_ERROR'
  let message = 'Something went wrong'
  let details

  if (err instanceof AppError) {
    ;({ status, code, message, details } = err)
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    code = 'BAD_REQUEST'
    message = 'Invalid JSON body'
  } else if (err.type === 'entity.too.large') {
    status = 413
    code = 'PAYLOAD_TOO_LARGE'
    message = 'Request body is too large'
  } else if (err.name === 'ValidationError' && err.errors) {
    // Mongoose schema validation
    status = 400
    code = 'VALIDATION_ERROR'
    message = 'Invalid data'
    details = Object.fromEntries(Object.entries(err.errors).map(([field, e]) => [field, e.message]))
  } else if (err.name === 'CastError') {
    status = 400
    code = 'INVALID_ID'
    message = 'Invalid identifier'
  } else if (err.code === 11000) {
    // MongoDB unique index violation
    status = 409
    code = 'DUPLICATE'
    message = 'Duplicate value'
    details = { fields: Object.keys(err.keyValue || {}) }
  }

  if (status >= 500) {
    // Log the error type only in production (messages may contain user data)
    console.error('Unhandled error:', config.isProd ? err.name : err)
  }

  res.status(status).json({ code, message, ...(details ? { details } : {}) })
}