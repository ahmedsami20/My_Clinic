import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import { useAuth } from './stores/auth'
import { setUnauthorizedHandler } from './services/api'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import './assets/styles.css'

const auth = useAuth()

// The server rejected our token (expired, or the account was removed): sign out and ask for a new login.
setUnauthorizedHandler(() => {
  if (!auth.isAuthenticated.value) return // already signed out (several requests can fail together)
  const wasAdmin = auth.isAdmin.value
  auth.logout()
  router.push({
    name: wasAdmin ? 'AdminLogin' : 'Login',
    query: { reason: 'expired', redirect: router.currentRoute.value.fullPath }
  })
})

const app = createApp(App)

app.use(router)
app.use(i18n)

app.mount('#app')

// Check the saved session against the server (a deleted account or an expired token ends up on the login page)
auth.refresh()
