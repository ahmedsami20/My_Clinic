/**
 * Global auth state (no extra dependency, just Vue's reactivity).
 * Usage in a component:   setup() { const auth = useAuth(); return { auth } }
 *
 * Session storage:
 *  - "remember me" ON  -> localStorage   (survives browser restart)
 *  - "remember me" OFF -> sessionStorage (cleared when the tab closes)
 *
 * NOTE for the backend phase: prefer an httpOnly cookie for the JWT instead of
 * keeping it in web storage; this store only needs `token` while using Bearer headers.
 */
import { reactive, computed } from 'vue'
import * as authService from '@/services/authService'
import { setTokenProvider } from '@/services/api'

const KEY = 'auth'

function loadSession() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const raw = storage.getItem(KEY)
      if (raw) return JSON.parse(raw)
    } catch {
      /* corrupted value, ignore */
    }
  }
  return null
}

const saved = loadSession()
const state = reactive({
  user: saved?.user ?? null,
  token: saved?.token ?? null,
  remember: saved?.remember ?? false
})

// Every API request automatically carries the logged-in user's token
setTokenProvider(() => state.token)

function persist() {
  const target = state.remember ? localStorage : sessionStorage
  const other = state.remember ? sessionStorage : localStorage
  other.removeItem(KEY)
  target.setItem(KEY, JSON.stringify({ user: state.user, token: state.token, remember: state.remember }))
}

function clearSession() {
  state.user = null
  state.token = null
  localStorage.removeItem(KEY)
  sessionStorage.removeItem(KEY)
}

async function applyAuth(result, remember) {
  state.user = result.user
  state.token = result.token
  state.remember = remember
  persist()
  return result.user
}

const HOME_BY_ROLE = {
  patient: '/doctors',
  doctor: '/doctor-dashboard',
  admin: '/admin' // added in step 2
}

export function useAuth() {
  return {
    state,
    isAuthenticated: computed(() => !!state.token && !!state.user),
    role: computed(() => state.user?.role ?? null),
    isPatient: computed(() => state.user?.role === 'patient'),
    isDoctor: computed(() => state.user?.role === 'doctor'),
    isAdmin: computed(() => state.user?.role === 'admin'),

    homePath: () => HOME_BY_ROLE[state.user?.role] || '/',

    async login({ email, password, remember = false }) {
      return applyAuth(await authService.login({ email, password }), remember)
    },
    async register(payload) {
      return applyAuth(await authService.register(payload), false)
    },
    async updateUser(updates) {
      state.user = await authService.updateProfile(updates)
      persist()
      return state.user
    },
    /** Re-reads the user from the server (role, doctor approval status...). A 401 signs out via main.js. */
    async refresh() {
      if (!state.token) return
      try {
        state.user = await authService.getCurrentUser()
        persist()
      } catch {
        /* network error: keep the saved session as it is */
      }
    },
    logout: clearSession
  }
}

// Used by the router guard (outside components)
export const authState = state
export const homePathFor = (role) => HOME_BY_ROLE[role] || '/'