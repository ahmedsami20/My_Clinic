/**
 * Thin fetch wrapper used by every service.
 * When the Node/Express backend is ready, set in .env:
 *   VITE_API_URL=http://localhost:5000/api
 * Every failed request throws an Error with `.code` and `.status`
 * (the backend should answer errors as { code: 'EMAIL_EXISTS', message: '...' }).
 */
export const API_URL = import.meta.env.VITE_API_URL || ''

// No backend URL configured => services fall back to the localStorage mock.
export const USE_MOCK = !API_URL

// The auth store registers a function that returns the current JWT.
let tokenProvider = () => null
export const setTokenProvider = (fn) => {
  tokenProvider = fn
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const token = tokenProvider()
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })

  const data = await res.json().catch(() => null)

  if (!res.ok) {
    const err = new Error(data?.message || 'REQUEST_FAILED')
    err.code = data?.code || 'REQUEST_FAILED'
    err.status = res.status
    throw err
  }
  return data
}