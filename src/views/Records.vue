<template>
  <div class="container py-4">
    <div class="d-flex justify-content-between align-items-center text-white mb-4 flex-wrap gap-2">
      <div>
        <h2><i class="fas fa-notes-medical me-2"></i>{{ auth.isDoctor.value ? $t('records.titleDoctor') : $t('records.titlePatient') }}</h2>
        <p class="mb-0">{{ auth.isDoctor.value ? $t('records.subtitleDoctor') : $t('records.privateNotice') }}</p>
      </div>
      <input v-if="records.length > 4" v-model.trim="filter" class="form-control" style="max-width: 260px;" :placeholder="$t('records.filter')">
    </div>

    <div v-if="loading" class="text-center text-white py-5"><i class="fas fa-spinner fa-spin fa-2x"></i></div>
    <div v-else-if="error" class="alert alert-danger">{{ error }}</div>

    <div v-else-if="records.length === 0" class="card doctor-card text-center">
      <div class="card-body py-5">
        <i class="fas fa-folder-open fa-3x text-muted mb-3"></i>
        <p class="mb-0">{{ auth.isDoctor.value ? $t('records.emptyDoctor') : $t('records.emptyPatient') }}</p>
      </div>
    </div>

    <div v-else class="row g-3">
      <div v-for="r in shown" :key="r.id" class="col-lg-6">
        <router-link :to="`/records/${r.id}`" class="text-decoration-none">
          <div class="card doctor-card h-100">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                <div>
                  <h5 class="mb-0">{{ auth.isDoctor.value ? r.patientName : r.doctorName }}</h5>
                  <small v-if="!auth.isDoctor.value" class="text-muted">{{ $t('specialties.' + r.doctorSpecialty) }}</small>
                </div>
                <span class="badge" :class="statusClass(r.status)">{{ $t('records.statuses.' + r.status) }}</span>
              </div>

              <p class="mb-2 text-break">{{ r.diagnosis.length > 140 ? r.diagnosis.slice(0, 140) + '…' : r.diagnosis }}</p>

              <div class="mb-2">
                <span class="badge bg-danger me-1"><i class="fas fa-tint me-1"></i>{{ bloodLabel(r.bloodType) }}</span>
                <span v-for="d in r.chronicDiseases.slice(0, 3)" :key="d" class="badge bg-info text-dark me-1">{{ d }}</span>
                <span v-if="r.chronicDiseases.length > 3" class="badge bg-light text-dark">+{{ r.chronicDiseases.length - 3 }}</span>
              </div>

              <div class="small text-muted d-flex flex-wrap gap-3">
                <span><i class="far fa-calendar me-1"></i>{{ $t('records.lastVisit') }}: {{ formatVisit(r.lastVisit, '', $i18n.locale) }}</span>
                <span><i class="fas fa-stethoscope me-1"></i>{{ r.entriesCount }}</span>
                <span><i class="fas fa-paperclip me-1"></i>{{ r.filesCount }}</span>
                <span><i class="far fa-clock me-1"></i>{{ stamp(r.updatedAt) }}</span>
              </div>
            </div>
          </div>
        </router-link>
      </div>
    </div>
  </div>
</template>

<script>
import { useAuth } from '@/stores/auth'
import { getMyRecords, getDoctorRecords } from '@/services/recordsService'
import { formatStamp, formatVisit } from '@/utils/datetime'

export default {
  name: 'Records',
  setup() {
    const auth = useAuth()
    return { auth, formatVisit }
  },
  data() {
    return { records: [], loading: true, error: '', filter: '' }
  },
  computed: {
    shown() {
      const q = this.filter.toLowerCase()
      if (!q) return this.records
      return this.records.filter((r) =>
        [r.patientName, r.doctorName, r.diagnosis, ...r.chronicDiseases].some((v) => (v || '').toLowerCase().includes(q))
      )
    }
  },
  async mounted() {
    try {
      this.records = this.auth.isDoctor.value ? await getDoctorRecords() : await getMyRecords()
    } catch (e) {
      const key = `auth.errors.${e.code}`
      this.error = this.$te(key) ? this.$t(key) : this.$t('auth.errors.REQUEST_FAILED')
    } finally {
      this.loading = false
    }
  },
  methods: {
    stamp(iso) {
      return formatStamp(iso, this.$i18n.locale)
    },
    bloodLabel(type) {
      return type === 'unknown' ? this.$t('records.bloodUnknown') : type
    },
    statusClass(status) {
      return { open: 'bg-primary', follow_up: 'bg-warning text-dark', closed: 'bg-secondary' }[status]
    }
  }
}
</script>