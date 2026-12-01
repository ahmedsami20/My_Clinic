/**
 * Auth service (talks to the backend).
 *   register(payload)   POST /auth/register   -> { token, user }
 *   login(credentials)  POST /auth/login      -> { token, user }
 *   getCurrentUser()    GET  /auth/me         -> user   (refreshes the saved session)
 *   updateProfile(data) PUT  /users/me        -> user
 *
 * `user` = { id, name, email, phone, role: 'patient'|'doctor'|'admin', ...doctor fields (specialty, address, doctorId, doctorStatus...) }
 */
import { apiRequest } from './api'

// auth:false => no token is sent, and a 401 here just means "wrong email or password"
export const register = (payload) => apiRequest('/auth/register', { method: 'POST', body: payload, auth: false })

export const login = ({ email, password }) =>
  apiRequest('/auth/login', { method: 'POST', body: { email, password }, auth: false })

export const getCurrentUser = () => apiRequest('/auth/me')

export const updateProfile = (updates) => apiRequest('/users/me', { method: 'PUT', body: updates })