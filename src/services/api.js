/**
 * Single door to the backend (Express + MongoDB).
 *
 *  - Base URL: VITE_API_URL (see .env.development / .env.production). Default '/api' = same origin.
 *  - Sends the login token automatically (set by the auth store through setTokenProvider).
 *  - Every failure throws an Error with { code, status, details }:
 *      code    : what the server answered ({ code, message, details }) or NETWORK_ERROR / TIMEOUT / REQUEST_FAILED
 *      status  : HTTP status (0 when the server could not be reached)
 *      details : { field: message } for VALIDATION_ERROR
 *  - A 401 on a request that carried a token means the session expired or the account was removed:
 *    the handler registered in main.js signs the user out and sends them to the login page.
 */
export const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')

let tokenProvider = () => null
let unauthorizedHandler = () => {}

export const setTokenProvider = (fn) => {
  tokenProvider = fn
}
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn
}

const makeError = (code, message, status = 0, details) =>
  Object.assign(new Error(message || code), { code, status, details })

/**
 * @param {string} path           e.g. '/doctors'
 * @param {object} options
 * @param {string} [options.method]
 * @param {object} [options.body]
 * @param {boolean} [options.auth=true]  false for login / register: no token is sent and a 401 is just "wrong password"
 * @param {number} [options.timeoutMs=15000]
 * @param {'json'|'blob'} [options.responseType='json']  'blob' for downloading files
 * `body` may be a plain object (sent as JSON) or a FormData (file upload).
 */
export async function apiRequest(path, { method = 'GET', body, auth = true, timeoutMs = 15000, responseType = 'json' } = {}) {
  const token = auth ? tokenProvider() : null
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData // the browser sets the multipart header itself

  let res
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch (error) {
    // the server is down, the network is off, or the request took too long
    throw makeError(error?.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK_ERROR', 'Cannot reach the server')
  }

  if (res.ok && responseType === 'blob') return res.blob()

  const data = await res.json().catch(() => null) // an error page from a proxy is not JSON

  if (!res.ok) {
    const error = makeError(data?.code || 'REQUEST_FAILED', data?.message, res.status, data?.details)
    if (res.status === 401 && token) unauthorizedHandler(error)
    throw error
  }
  return data
}