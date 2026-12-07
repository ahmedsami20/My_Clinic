/**
 * Live numbers of the home page.  GET /stats (public)
 * -> { doctors, appointments, satisfiedPatients, specialties, bySpecialty: { 'قلب': 3, ... }, updatedAt }
 */
import { apiRequest } from './api'

export const getStats = () => apiRequest('/stats', { auth: false })