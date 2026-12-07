<template>
  <div class="container py-4">
    <div class="row justify-content-center">
      <div class="col-lg-5 col-md-7">
        <div class="form-container">
          <div class="text-center mb-4">
            <i class="fas fa-lock text-primary" style="font-size: 3rem;"></i>
            <h3 class="mt-3">{{ $t('auth.resetTitle') }}</h3>
          </div>

          <!-- no token in the address, or the server said it is invalid / expired / already used -->
          <div v-if="!token || linkInvalid" class="alert alert-danger">
            <i class="fas fa-exclamation-circle" :class="$i18n.locale === 'ar' ? 'ms-2' : 'me-2'"></i>{{ $t('auth.errors.INVALID_RESET_TOKEN') }}
            <div class="mt-3"><router-link to="/forgot-password" class="btn btn-primary btn-sm">{{ $t('auth.resetAskAgain') }}</router-link></div>
          </div>

          <form v-else novalidate @submit.prevent="submit">
            <p class="text-muted">{{ $t('auth.resetSubtitle') }}</p>

            <div class="mb-3">
              <label class="form-label">{{ $t('auth.newPassword') }} *</label>
              <div class="input-group">
                <input v-model="password" :type="show ? 'text' : 'password'" class="form-control" :class="{ 'is-invalid': errors.password }" autocomplete="new-password">
                <button class="btn btn-outline-secondary" type="button" @click="show = !show"><i :class="show ? 'fas fa-eye-slash' : 'fas fa-eye'"></i></button>
              </div>
              <div v-if="errors.password" class="invalid-feedback d-block">{{ errors.password }}</div>
            </div>

            <div class="mb-3">
              <label class="form-label">{{ $t('auth.confirmPassword') }} *</label>
              <input v-model="confirm" :type="show ? 'text' : 'password'" class="form-control" :class="{ 'is-invalid': errors.confirm }" autocomplete="new-password">
              <div v-if="errors.confirm" class="invalid-feedback">{{ errors.confirm }}</div>
            </div>

            <div v-if="submitError" class="alert alert-danger">{{ submitError }}</div>

            <button type="submit" class="btn btn-primary w-100" :disabled="loading">
              <span v-if="loading"><i class="fas fa-spinner fa-spin me-2"></i>{{ $t('auth.resetSaving') }}</span>
              <span v-else><i class="fas fa-save me-2"></i>{{ $t('auth.resetSave') }}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { resetPassword } from '@/services/authService'

export default {
  name: 'ResetPassword',
  data() {
    const token = this.$route.query.token
    return {
      token: typeof token === 'string' ? token : '', // from the link in the e-mail
      password: '',
      confirm: '',
      show: false,
      loading: false,
      errors: {},
      submitError: '',
      linkInvalid: false
    }
  },
  methods: {
    validate() {
      const errors = {}
      if (!this.password) errors.password = this.$t('validation.required')
      else if (this.password.length < 8) errors.password = this.$t('validation.minLength', { min: 8 })
      else if (new TextEncoder().encode(this.password).length > 72) errors.password = this.$t('auth.passwordTooLong')
      if (!this.confirm) errors.confirm = this.$t('validation.required')
      else if (this.confirm !== this.password) errors.confirm = this.$t('auth.passwordMismatch')
      this.errors = errors
      return Object.keys(errors).length === 0
    },
    async submit() {
      this.submitError = ''
      if (!this.validate()) return
      this.loading = true
      try {
        await resetPassword(this.token, this.password)
        // no automatic login: the person signs in with the new password
        this.$router.push({ name: 'Login', query: { reason: 'reset' } })
      } catch (e) {
        if (e.code === 'INVALID_RESET_TOKEN') {
          this.linkInvalid = true
        } else {
          const key = `auth.errors.${e.code}`
          this.submitError = this.$te(key) ? this.$t(key) : this.$t('auth.errors.REQUEST_FAILED')
        }
      } finally {
        this.loading = false
      }
    }
  }
}
</script>