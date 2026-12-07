<template>
  <div class="container py-4">
    <div class="row justify-content-center">
      <div class="col-lg-8">
        <div class="form-container">
          <div v-if="loading" class="text-center py-5"><i class="fas fa-spinner fa-spin fa-2x"></i></div>
          <div v-else-if="error" class="alert alert-danger mb-0">
            {{ error }}
            <router-link to="/doctor-dashboard" class="alert-link ms-2">{{ $t('records.backToDashboard') }}</router-link>
          </div>

          <template v-else>
            <h3 class="mb-1"><i class="fas fa-notes-medical me-2 text-primary"></i>{{ $t('records.newTitle') }}</h3>
            <p class="text-muted">
              {{ appointment.patientName }} · {{ formatVisit(appointment.date, appointment.time, $i18n.locale) }}
            </p>

            <!-- the patient already has file(s) with this doctor: new file or a follow-up in an existing one -->
            <div v-if="previous.length" class="mb-3">
              <div class="form-check">
                <input id="modeNew" v-model="mode" class="form-check-input" type="radio" value="new">
                <label class="form-check-label" for="modeNew">{{ $t('records.modeNew') }}</label>
              </div>
              <div class="form-check">
                <input id="modeFollow" v-model="mode" class="form-check-input" type="radio" value="follow">
                <label class="form-check-label" for="modeFollow">{{ $t('records.modeFollow') }}</label>
              </div>
              <select v-if="mode === 'follow'" v-model="followRecordId" class="form-select mt-2">
                <option v-for="r in previous" :key="r.id" :value="r.id">
                  {{ r.diagnosis.slice(0, 60) }} · {{ formatVisit(r.lastVisit, '', $i18n.locale) }}
                </option>
              </select>
            </div>

            <form novalidate @submit.prevent="submit">
              <template v-if="mode === 'new'">
                <div class="mb-3">
                  <label class="form-label">{{ $t('records.diagnosis') }} *</label>
                  <textarea v-model="form.diagnosis" class="form-control" rows="3" maxlength="1000" :class="{ 'is-invalid': errors.diagnosis }"></textarea>
                  <div class="invalid-feedback">{{ errors.diagnosis }}</div>
                  <div class="form-text">{{ $t('records.diagnosisHint') }}</div>
                </div>

                <div class="row">
                  <div class="col-md-4 mb-3">
                    <label class="form-label">{{ $t('records.bloodType') }}</label>
                    <select v-model="form.bloodType" class="form-select">
                      <option v-for="b in bloodTypes" :key="b" :value="b">{{ b === 'unknown' ? $t('records.bloodUnknown') : b }}</option>
                    </select>
                  </div>
                  <div class="col-md-8 mb-3">
                    <label class="form-label">{{ $t('records.chronic') }}</label>
                    <TagInput v-model="form.chronicDiseases" :placeholder="$t('records.chronicPlaceholder')" />
                  </div>
                </div>

                <div class="mb-3">
                  <label class="form-label">{{ $t('records.visitNote') }}</label>
                  <textarea v-model="form.note" class="form-control" rows="3" maxlength="2000"></textarea>
                </div>
              </template>

              <div v-else class="mb-3">
                <label class="form-label">{{ $t('records.visitNote') }} *</label>
                <textarea v-model="form.note" class="form-control" rows="4" maxlength="2000" :class="{ 'is-invalid': errors.note }"></textarea>
                <div class="invalid-feedback">{{ errors.note }}</div>
              </div>

              <div v-if="submitError" class="alert alert-danger">{{ submitError }}</div>

              <div class="d-flex gap-2">
                <button type="submit" class="btn btn-primary" :disabled="saving">
                  <i v-if="saving" class="fas fa-spinner fa-spin me-2"></i>{{ mode === 'new' ? $t('records.create') : $t('records.addFollowUp') }}
                </button>
                <router-link to="/doctor-dashboard" class="btn btn-outline-secondary">{{ $t('common.cancel') }}</router-link>
              </div>
              <p class="small text-muted mt-3 mb-0"><i class="fas fa-lock me-1"></i>{{ $t('records.privateNoticeDoctor') }}</p>
            </form>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import TagInput from '@/components/TagInput.vue'
import { getDoctorAppointments } from '@/services/appointmentsService'
import { getDoctorRecords, createRecord, addEntry, BLOOD_TYPES } from '@/services/recordsService'
import { formatVisit } from '@/utils/datetime'

export default {
  name: 'NewRecord',
  components: { TagInput },
  setup() {
    return { formatVisit, bloodTypes: BLOOD_TYPES }
  },
  data() {
    return {
      loading: true,
      error: '',
      saving: false,
      submitError: '',
      appointment: null,
      previous: [], // this doctor's earlier records of the same patient
      mode: 'new',
      followRecordId: '',
      form: { diagnosis: '', bloodType: 'unknown', chronicDiseases: [], note: '' },
      errors: {}
    }
  },
  async mounted() {
    try {
      const all = await getDoctorAppointments()
      const appointment = all.find((a) => a.id === this.$route.query.appointmentId)
      if (!appointment) return (this.error = this.$t('records.errors.NOT_FOUND'))
      if (appointment.recordId) return this.$router.replace(`/records/${appointment.recordId}`) // it already has one
      if (appointment.status !== 'مكتمل') return (this.error = this.$t('records.errors.NOT_COMPLETED'))
      this.appointment = appointment

      this.previous = await getDoctorRecords({ patientId: appointment.patientId })
      if (this.previous.length) {
        // start from what is already known about this patient
        const latest = this.previous[0]
        this.form.bloodType = latest.bloodType
        this.form.chronicDiseases = [...latest.chronicDiseases]
        this.followRecordId = latest.id
      }
    } catch (e) {
      this.error = this.errorText(e)
    } finally {
      this.loading = false
    }
  },
  methods: {
    errorText(e) {
      const key = `records.errors.${e.code}`
      const common = `auth.errors.${e.code}`
      return this.$te(key) ? this.$t(key) : this.$te(common) ? this.$t(common) : this.$t('auth.errors.REQUEST_FAILED')
    },
    validate() {
      const errors = {}
      if (this.mode === 'new' && this.form.diagnosis.trim().length < 3) errors.diagnosis = this.$t('validation.required')
      if (this.mode === 'follow' && !this.form.note.trim()) errors.note = this.$t('validation.required')
      this.errors = errors
      return Object.keys(errors).length === 0
    },
    async submit() {
      this.submitError = ''
      if (!this.validate()) return
      this.saving = true
      try {
        if (this.mode === 'new') {
          const record = await createRecord({ appointmentId: this.appointment.id, ...this.form })
          this.$router.push(`/records/${record.id}`)
        } else {
          const record = await addEntry(this.followRecordId, { note: this.form.note, appointmentId: this.appointment.id })
          this.$router.push(`/records/${record.id}`)
        }
      } catch (e) {
        if (e.code === 'RECORD_EXISTS' && e.details?.recordId) return this.$router.replace(`/records/${e.details.recordId}`)
        this.submitError = this.errorText(e)
      } finally {
        this.saving = false
      }
    }
  }
}
</script>