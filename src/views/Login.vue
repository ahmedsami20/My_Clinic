<template>
  <div class="container py-4">
    <div class="row justify-content-center">
      <div class="col-lg-5 col-md-7">
        <div class="form-container">
          <div class="text-center mb-4">
            <i :class="adminMode ? 'fas fa-user-shield' : 'fas fa-user-circle'" class="text-primary" style="font-size: 3rem;"></i>
            <h3 class="mt-3">{{ adminMode ? $t('auth.adminLoginTitle') : $t('auth.loginTitle') }}</h3>
            <p class="text-muted">{{ adminMode ? $t('auth.adminLoginSubtitle') : $t('auth.loginSubtitle') }}</p>
          </div>

          <div v-if="$route.query.reason === 'expired'" class="alert alert-warning">
            <i class="fas fa-clock" :class="$i18n.locale === 'ar' ? 'ms-2' : 'me-2'"></i>{{ $t('auth.sessionExpired') }}
          </div>
          <div v-if="$route.query.reason === 'book'" class="alert alert-info">
            <i class="fas fa-info-circle" :class="$i18n.locale === 'ar' ? 'ms-2' : 'me-2'"></i>{{ $t('auth.loginToBookNotice') }}
          </div>

          <form @submit.prevent="submit" novalidate>
            <!-- Email -->
            <div class="form-group mb-3">
              <label class="form-label">{{ $t('common.email') }} *</label>
              <div class="input-group">
                <span class="input-group-text"><i class="fas fa-envelope"></i></span>
                <input
                  type="email"
                  class="form-control"
                  v-model.trim="form.email"
                  :class="{ 'is-invalid': errors.email }"
                  placeholder="name@example.com"
                  autocomplete="email"
                >
              </div>
              <div v-if="errors.email" class="invalid-feedback d-block">{{ errors.email }}</div>
            </div>

            <!-- Password -->
            <div class="form-group mb-3">
              <label class="form-label">{{ $t('auth.password') }} *</label>
              <div class="input-group">
                <span class="input-group-text"><i class="fas fa-lock"></i></span>
                <input
                  :type="showPassword ? 'text' : 'password'"
                  class="form-control"
                  v-model="form.password"
                  :class="{ 'is-invalid': errors.password }"
                  placeholder="********"
                  autocomplete="current-password"
                >
                <button class="btn btn-outline-secondary" type="button" @click="showPassword = !showPassword">
                  <i :class="showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'"></i>
                </button>
              </div>
              <div v-if="errors.password" class="invalid-feedback d-block">{{ errors.password }}</div>
            </div>

            <div class="form-check mb-3">
              <input class="form-check-input" type="checkbox" v-model="form.remember" id="remember">
              <label class="form-check-label" for="remember">{{ $t('auth.rememberMe') }}</label>
            </div>

            <div v-if="errorMessage" class="alert alert-danger">
              <i class="fas fa-exclamation-circle" :class="$i18n.locale === 'ar' ? 'ms-2' : 'me-2'"></i>
              {{ errorMessage }}
            </div>

            <button type="submit" class="btn btn-primary w-100 mb-3" :disabled="isLoading">
              <span v-if="isLoading"><i class="fas fa-spinner fa-spin me-2"></i>{{ $t('auth.loggingIn') }}</span>
              <span v-else><i class="fas fa-sign-in-alt me-2"></i>{{ $t('auth.login') }}</span>
            </button>
          </form>

          <!-- Register links (patients / doctors only, never admins) -->
          <div v-if="!adminMode" class="text-center">
            <p class="text-muted mb-2">{{ $t('auth.noAccount') }}</p>
            <router-link :to="{ name: 'Register', query: { ...carryQuery, role: 'patient' } }" class="btn btn-outline-primary btn-sm me-1 ms-1">
              <i class="fas fa-user me-1"></i>{{ $t('auth.registerPatient') }}
            </router-link>
            <router-link :to="{ name: 'Register', query: { role: 'doctor' } }" class="btn btn-outline-primary btn-sm me-1 ms-1">
              <i class="fas fa-user-md me-1"></i>{{ $t('auth.registerDoctor') }}
            </router-link>
          </div>

          <div class="text-center mt-3">
            <router-link v-if="!adminMode" to="/admin-login" class="small text-decoration-none">
              <i class="fas fa-user-shield me-1"></i>{{ $t('auth.adminLogin') }}
            </router-link>
            <router-link v-else to="/login" class="small text-decoration-none">
              <i class="fas fa-arrow-right me-1"></i>{{ $t('auth.backToLogin') }}
            </router-link>
          </div>

          <!-- Development-only demo accounts (removed automatically in production builds) 
          <div v-if="isDev" class="mt-4 p-3 bg-light rounded">
            <h6 class="text-muted mb-2">{{ $t('auth.devAccounts') }}</h6>
            <div class="d-flex flex-wrap gap-2">
              <button v-if="adminMode" type="button" class="btn btn-outline-secondary btn-sm" @click="fillDemo('admin@eyadaty.com', 'admin123')">
                {{ $t('auth.demoAdmin') }}
              </button>
              <template v-else>
                <button type="button" class="btn btn-outline-secondary btn-sm" @click="fillDemo('doctor@eyadaty.com', 'doctor123')">
                  {{ $t('auth.demoDoctor') }}
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" @click="fillDemo('patient@eyadaty.com', 'patient123')">
                  {{ $t('auth.demoPatient') }}
                </button>
              </template>
            </div>
          </div> -->
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { useAuth } from '@/stores/auth'

export default {
  name: 'Login',
  setup() {
    const auth = useAuth()
    return { auth }
  },
  data() {
    return {
      form: { email: '', password: '', remember: false },
      errors: {},
      errorMessage: '',
      isLoading: false,
      showPassword: false,
      isDev: import.meta.env.DEV
    }
  },
  computed: {
    adminMode() {
      return !!this.$route.meta.adminOnly
    },
    // keeps "where the visitor wanted to go" when switching to the register page
    carryQuery() {
      const { redirect, reason } = this.$route.query
      return { ...(redirect ? { redirect } : {}), ...(reason ? { reason } : {}) }
    }
  },
  methods: {
    validate() {
      this.errors = {}
      if (!this.form.email) {
        this.errors.email = this.$t('validation.required')
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.email)) {
        this.errors.email = this.$t('validation.email')
      }
      if (!this.form.password) {
        this.errors.password = this.$t('validation.required')
      }
      return Object.keys(this.errors).length === 0
    },

    async submit() {
      this.errorMessage = ''
      if (!this.validate()) return

      this.isLoading = true
      try {
        await this.auth.login(this.form)

        // The admin page only accepts admin accounts
        if (this.adminMode && this.auth.role.value !== 'admin') {
          this.auth.logout()
          this.errorMessage = this.$t('auth.errors.NOT_ADMIN')
          return
        }

        // Only allow same-site relative redirects (prevents open-redirect)
        const redirect = this.$route.query.redirect
        const safe = typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
        this.$router.push(safe ? redirect : this.auth.homePath())
      } catch (error) {
        const key = `auth.errors.${error.code}`
        this.errorMessage = this.$te(key) ? this.$t(key) : this.$t('auth.errors.REQUEST_FAILED')
      } finally {
        this.isLoading = false
      }
    },

    fillDemo(email, password) {
      this.form.email = email
      this.form.password = password
      this.errors = {}
    }
  }
}
</script>

<style scoped>
.input-group-text {
  background: rgba(102, 126, 234, 0.1);
  border-color: rgba(102, 126, 234, 0.3);
}
.form-check-input:checked {
  background-color: #667eea;
  border-color: #667eea;
}
.bg-light {
  background-color: rgba(102, 126, 234, 0.05) !important;
}
.dark-mode .bg-light {
  background-color: rgba(52, 73, 94, 0.3) !important;
}
</style>