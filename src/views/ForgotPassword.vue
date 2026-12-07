<template>
  <div class="container py-4">
    <div class="row justify-content-center">
      <div class="col-lg-5 col-md-7">
        <div class="form-container">
          <div class="text-center mb-4">
            <i class="fas fa-key text-primary" style="font-size: 3rem;"></i>
            <h3 class="mt-3">{{ $t('auth.forgotTitle') }}</h3>
            <p class="text-muted">{{ $t('auth.forgotSubtitle') }}</p>
          </div>

          <!-- the answer is the same whether or not the e-mail has an account -->
          <div v-if="sent" class="alert alert-success">
            <i class="fas fa-envelope-circle-check" :class="$i18n.locale === 'ar' ? 'ms-2' : 'me-2'"></i>
            {{ $t('auth.forgotSent') }}
            <div class="small mt-2">{{ $t('auth.forgotSpam') }}</div>
          </div>

          <form novalidate @submit.prevent="submit">
            <div class="form-group mb-3">
              <label class="form-label">{{ $t('common.email') }} *</label>
              <div class="input-group">
                <span class="input-group-text"><i class="fas fa-envelope"></i></span>
                <input
                  v-model.trim="email"
                  type="email"
                  class="form-control"
                  :class="{ 'is-invalid': error }"
                  placeholder="name@example.com"
                  autocomplete="email"
                  :disabled="loading"
                >
              </div>
              <div v-if="error" class="invalid-feedback d-block">{{ error }}</div>
            </div>

            <button type="submit" class="btn btn-primary w-100 mb-3" :disabled="loading || wait > 0">
              <span v-if="loading"><i class="fas fa-spinner fa-spin me-2"></i>{{ $t('auth.forgotSending') }}</span>
              <span v-else-if="wait > 0">{{ $t('auth.forgotWait', { seconds: wait }) }}</span>
              <span v-else><i class="fas fa-paper-plane me-2"></i>{{ sent ? $t('auth.forgotAgain') : $t('auth.forgotSend') }}</span>
            </button>
          </form>

          <div class="text-center">
            <router-link to="/login" class="text-decoration-none"><i class="fas fa-arrow-right me-1 back-arrow"></i>{{ $t('auth.backToLogin') }}</router-link>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { forgotPassword } from '@/services/authService'

const COOLDOWN_SECONDS = 60 // matches the server (one e-mail per minute per account)

export default {
  name: 'ForgotPassword',
  data() {
    return { email: '', loading: false, sent: false, error: '', wait: 0, timer: null }
  },
  beforeUnmount() {
    clearInterval(this.timer)
  },
  methods: {
    async submit() {
      this.error = ''
      if (!this.email) return (this.error = this.$t('validation.required'))
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) return (this.error = this.$t('validation.email'))

      this.loading = true
      try {
        await forgotPassword(this.email, this.$i18n.locale)
        this.sent = true
        this.startCooldown()
      } catch (e) {
        const key = `auth.errors.${e.code}` // NETWORK_ERROR, RATE_LIMITED, VALIDATION_ERROR...
        this.error = this.$te(key) ? this.$t(key) : this.$t('auth.errors.REQUEST_FAILED')
      } finally {
        this.loading = false
      }
    },
    startCooldown() {
      this.wait = COOLDOWN_SECONDS
      clearInterval(this.timer)
      this.timer = setInterval(() => {
        this.wait -= 1
        if (this.wait <= 0) clearInterval(this.timer)
      }, 1000)
    }
  }
}
</script>

<style scoped>
.input-group-text {
  background: rgba(102, 126, 234, 0.1);
  border-color: rgba(102, 126, 234, 0.3);
}
[dir='ltr'] .back-arrow {
  transform: scaleX(-1);
}
</style>