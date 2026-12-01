import { AppError } from '../utils/AppError.js'

/**
 * validate(schema)           checks req.body  and replaces it with the cleaned data
 * validate(schema, 'query')  checks req.query and puts the cleaned data in req.validQuery
 * On failure it answers 400 VALIDATION_ERROR with { field: message } details.
 */
export const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    const result = schema.safeParse(source === 'query' ? req.query : (req.body ?? {}))
    if (!result.success) {
      const details = {}
      for (const issue of result.error.issues) {
        const field = issue.path.join('.') || source
        details[field] ??= issue.message // first message per field
      }
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid data', details))
    }
    if (source === 'query') req.validQuery = result.data
    else req.body = result.data
    next()
  }