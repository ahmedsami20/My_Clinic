import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'

/** The token only carries who the user is (`sub`); the role is always re-read from the database. */
export const signToken = (user) =>
  jwt.sign({ role: user.role }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn
  })

/** Only HS256 is accepted (blocks the "alg: none" and algorithm-swap tricks). Throws if invalid or expired. */
export const verifyToken = (token) => jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })