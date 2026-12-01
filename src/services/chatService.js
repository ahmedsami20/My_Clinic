/**
 * Chat bot service: POST /chat on the backend, which holds the AI key and the list of approved doctors.
 *
 * sendMessage({ messages, locale }) -> { reply, doctors: [{ id, name, nameEn, specialty, location, locationEn, price }], emergency }
 * Errors: RATE_LIMITED (429), CHAT_UNAVAILABLE (503), BAD_REQUEST (400), NETWORK_ERROR, TIMEOUT.
 */
import { apiRequest } from './api'

export async function sendMessage({ messages, locale }) {
  const data = await apiRequest('/chat', { method: 'POST', body: { messages, locale }, timeoutMs: 45000 })
  return { reply: data.reply, doctors: data.doctors || [], emergency: !!data.emergency }
}