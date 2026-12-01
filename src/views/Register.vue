<template>
  <div class="container py-4">
    <div class="row justify-content-center">
      <div class="col-lg-6 col-md-8">
        <div class="form-container">
          <div class="text-center mb-4">
            <i :class="role === 'doctor' ? 'fas fa-user-md' : 'fas fa-user-plus'" class="text-primary" style="font-size: 3rem;"></i>
            <h3 class="mt-3">{{ $t('auth.registerTitle') }}</h3>
            <p class="text-muted">{{ $t('auth.registerSubtitle') }}</p>
          </div>

          <div v-if="$route.query.reason === 'book' && role === 'patient'" class="alert alert-info">
            <i class="fas fa-info-circle" :class="$i18n.locale === 'ar' ? 'ms-2' : 'me-2'"></i>{{ $t('auth.loginToBookNotice') }}
          </div>

          <!-- Role switch -->
          <div class="btn-group w-100 mb-4" role="group">
            <button type="button" class="btn" :class="role === 'patient' ? 'btn-primary' : 'btn-outline-primary'" @click="setRole('patient')">
              <i class="fas fa-user me-1"></i>{{ $t('auth.iAmPatient') }}
            </button>
            <button type="button" class="btn" :class="role === 'doctor' ? 'btn-primary' : 'btn-outline-primary'" @click="setRole('doctor')">
              <i class="fas fa-user-md me-1"></i>{{ $t('auth.iAmDoctor') }}
            </button>
          </div>

          <form @submit.prevent="submit" novalidate>
            <!-- Name -->
            <div class="mb-3">
              <label class="form-label">{{ $t('auth.fullName') }} *</label>
              <input type="text" class="form-control" v-model.trim="form.name" :class="{ 'is-invalid': errors.name }" autocomplete="name">
              <div v-if="errors.name" class="invalid-feedback">{{ errors.name }}</div>
            </div>

            <div class="row">
              <!-- Email -->
              <div class="col-md-6 mb-3">
                <label class="form-label">{{ $t('common.email') }} *</label>
                <input type="email" class="form-control" v-model.trim="form.email" :class="{ 'is-invalid': errors.email }" autocomplete="email">
                <div v-if="errors.email" class="invalid-feedback">{{ errors.email }}</div>
              </div>
              <!-- Phone -->
              <div class="col-md-6 mb-3">
                <label class="form-label">{{ $t('common.phone') }} *</label>
                <input type="tel" class="form-control" v-model.trim="form.phone" :class="{ 'is-invalid': errors.phone }" placeholder="01xxxxxxxxx" autocomplete="tel">
                <div v-if="errors.phone" class="invalid-feedback">{{ errors.phone }}</div>
              </div>
            </div>

            <!-- Doctor-only fields -->
            <template v-if="role === 'doctor'">
              <div class="row">
                <div class="col-md-6 mb-3">
                  <label class="form-label">{{ $t('auth.specialty') }} *</label>
                  <select class="form-select" v-model="form.specialty" :class="{ 'is-invalid': errors.specialty }">
                    <option value="" disabled>{{ $t('auth.chooseSpecialty') }}</option>
                    <option v-for="s in specialtyOptions" :key="s" :value="s">{{ $t('specialties.' + s) }}</option>
                  </select>
                  <div v-if="errors.specialty" class="invalid-feedback">{{ errors.specialty }}</div>
                </div>
                <div class="col-md-6 mb-3">
                  <label class="form-label">{{ $t('auth.licenseNumber') }} *</label>
                  <input type="text" class="form-control" v-model.trim="form.licenseNumber" :class="{ 'is-invalid': errors.licenseNumber }">
                  <div v-if="errors.licenseNumber" class="invalid-feedback">{{ errors.licenseNumber }}</div>
                </div>
              </div>
              <div class="row">
                <div class="col-md-6 mb-3">
                  <label class="form-label">{{ $t('auth.yearsExperience') }} *</label>
                  <input type="number" min="0" max="60" class="form-control" v-model="form.yearsExperience" :class="{ 'is-invalid': errors.yearsExperience }">
                  <div v-if="errors.yearsExperience" class="invalid-feedback">{{ errors.yearsExperience }}</div>
                </div>
                <div class="col-md-6 mb-3">
                  <label class="form-label">{{ $t('auth.consultationPrice') }} *</label>
                  <input type="number" min="1" class="form-control" v-model="form.price" :class="{ 'is-invalid': errors.price }">
                  <div v-if="errors.price" class="invalid-feedback">{{ errors.price }}</div>
                </div>
              </div>
            </template>

            <!-- Passwords -->
            <div class="row">
              <div class="col-md-6 mb-3">
                <label class="form-label">{{ $t('auth.password') }} *</label>
                <div class="input-group">
                  <input :type="showPassword ? 'text' : 'password'" class="form-control" v-model="form.password" :class="{ 'is-invalid': errors.password }" autocomplete="new-password">
                  <button class="btn btn-outline-secondary" type="button" @click="showPassword = !showPassword">
                    <i :class="showPassword ? 'fas fa-eye-slash' : 'fas fa-eye'"></i>
                  </button>
                </div>
                <div v-if="errors.password" class="invalid-feedback d-block">{{ errors.password }}</div>
              </div>
              <div class="col-md-6 mb-3">
                <label class="form-label">{{ $t('auth.confirmPassword') }} *</label>
                <input :type="showPassword ? 'text' : 'password'" class="form-control" v-model="form.confirmPassword" :class="{ 'is-invalid': errors.confirmPassword }" autocomplete="new-password">
                <div v-if="errors.confirmPassword" class="invalid-feedback">{{ errors.confirmPassword }}</div>
              </div>
            </div>

            <div v-if="errorMessage" class="alert alert-danger">
              <i class="fas fa-exclamation-circle" :class="$i18n.locale === 'ar' ? 'ms-2' : 'me-2'"></i>
              {{ errorMessage }}
            </div>

            <button type="submit" class="btn btn-primary w-100 mb-3" :disabled="isLoading">
              <span v-if="isLoading"><i class="fas fa-spinner fa-spin me-2"></i>{{ $t('auth.creatingAccount') }}</span>
              <span v-else><i class="fas fa-user-plus me-2"></i>{{ $t('auth.createAccount') }}</span>
            </button>

            <div class="text-center">
              <span class="text-muted">{{ $t('auth.haveAccount') }}</span>
              <router-link :to="{ path: '/login', query: carryQuery }" class="text-decoration-none ms-1 me-1">{{ $t('auth.login') }}</router-link>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { useAuth } from '@/stores/auth'
import { specialties } from '@/data/doctors.js'

export default {
  name: 'Register',
  setup() {
    const auth = useAuth()
    return { auth }
  },
  data() {
    return {
      role: this.$route.query.role === 'doctor' ? 'doctor' : 'patient',
      specialtyOptions: specialties.filter((s) => s !== 'الكل'),
      form: {
        name: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        specialty: '',
        licenseNumber: '',
        yearsExperience: '',
        price: ''
      },
      errors: {},
      errorMessage: '',
      isLoading: false,
      showPassword: false
    }
  },
  computed: {
    carryQuery() {
      const { redirect, reason } = this.$route.query
      return { ...(redirect ? { redirect } : {}), ...(reason ? { reason } : {}) }
    }
  },
  methods: {
    setRole(role) {
      this.role = role
      this.errors = {}
      this.$router.replace({ query: { ...this.$route.query, role } })
    },

    validate() {
      const e = {}
      const req = this.$t('validation.required')

      if (!this.form.name) e.name = req
      else if (this.form.name.length < 3) e.name = this.$t('validation.minLength', { min: 3 })

      if (!this.form.email) e.email = req
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.email)) e.email = this.$t('validation.email')

      if (!this.form.phone) e.phone = req
      else if (!/^01[0-9]{9}$/.test(this.form.phone.replace(/\s/g, ''))) e.phone = this.$t('validation.phone')

      if (!this.form.password) e.password = req
      else if (this.form.password.length < 8) e.password = this.$t('validation.minLength', { min: 8 })
      else if (new TextEncoder().encode(this.form.password).length > 72) e.password = this.$t('auth.passwordTooLong')

      if (!this.form.confirmPassword) e.confirmPassword = req
      else if (this.form.confirmPassword !== this.form.password) e.confirmPassword = this.$t('auth.passwordMismatch')

      if (this.role === 'doctor') {
        if (!this.form.specialty) e.specialty = req
        if (!this.form.licenseNumber) e.licenseNumber = req
        const years = Number(this.form.yearsExperience)
        if (this.form.yearsExperience === '' || !Number.isFinite(years) || years < 0 || years > 60) e.yearsExperience = req
        const price = Number(this.form.price)
        if (this.form.price === '' || !Number.isFinite(price) || price <= 0) e.price = req
      }

      this.errors = e
      return Object.keys(e).length === 0
    },

    async submit() {
      this.errorMessage = ''
      if (!this.validate()) return

      this.isLoading = true
      try {
        const { confirmPassword, ...data } = this.form
        const payload = { ...data, role: this.role }
        if (this.role === 'patient') {
          delete payload.specialty
          delete payload.licenseNumber
          delete payload.yearsExperience
          delete payload.price
        }

        await this.auth.register(payload)
        // back to the page the visitor wanted (e.g. the booking page); otherwise the role's home
        const redirect = this.$route.query.redirect
        const safe = typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
        this.$router.push(safe && this.role === 'patient' ? redirect : this.auth.homePath())
      } catch (error) {
        const key = `auth.errors.${error.code}`
        this.errorMessage = this.$te(key) ? this.$t(key) : this.$t('auth.errors.REQUEST_FAILED')
      } finally {
        this.isLoading = false
      }
    }
  }
}
</script>

<style scoped>
.btn-group .btn-outline-primary {
  background: transparent;
}
</style>