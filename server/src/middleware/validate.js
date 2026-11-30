import { AppError } from '../utils/AppError.js'

/** validate(schema): checks req.body, replaces it with the cleaned data, or answers 400 VALIDATION_ERROR. */
export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {})
  if (!result.success) {
    const details = {}
    for (const issue of result.error.issues) {
      const field = issue.path.join('.') || 'body'
      details[field] ??= issue.message // first message per field
    }
    return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid data', details))
  }
  req.body = result.data
  next()
}