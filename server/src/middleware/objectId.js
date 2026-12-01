import { AppError } from '../utils/AppError.js'

/** A malformed id can never exist, so answer 404 (same as a missing record) instead of a database error. */
export const validObjectId =
  (param = 'id') =>
  (req, res, next) =>
    /^[a-f\d]{24}$/i.test(req.params[param]) ? next() : next(new AppError(404, 'NOT_FOUND', 'Not found'))