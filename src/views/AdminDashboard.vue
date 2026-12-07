<template>
  <div class="container py-4">
    <!-- Header -->
    <div class="d-flex justify-content-between align-items-center text-white mb-4 flex-wrap gap-2">
      <div>
        <h2>{{ $t('admin.title') }}</h2>
        <p class="mb-0">{{ $t('admin.welcome') }} {{ auth.state.user?.name }}</p>
      </div>
      <button class="btn btn-outline-light" @click="logout">
        <i class="fas fa-sign-out-alt me-2"></i>{{ $t('nav.logout') }}
      </button>
    </div>

    <!-- Stats -->
    <div class="row g-4 mb-4">
      <div class="col-lg-3 col-md-6" v-for="s in stats" :key="s.key">
        <div class="card doctor-card text-center">
          <div class="card-body">
            <div class="stat-icon mb-3" :class="s.color"><i :class="s.icon"></i></div>
            <h3 class="mb-1">{{ s.value }}</h3>
            <p class="text-muted mb-0">{{ $t('admin.stats.' + s.key) }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- Feedback banner -->
    <div v-if="notice" class="alert alert-success alert-dismissible">
      <i class="fas fa-check-circle me-2"></i>{{ notice }}
      <button type="button" class="btn-close" @click="notice = ''"></button>
    </div>
    <div v-if="pageError" class="alert alert-danger">
      <i class="fas fa-exclamation-circle me-2"></i>{{ pageError }}
    </div>

    <!-- Doctors management -->
    <div class="card doctor-card">
      <div class="card-body">
        <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
          <h4 class="mb-0"><i class="fas fa-user-md me-2"></i>{{ $t('admin.doctorsManagement') }}</h4>
          <button class="btn btn-primary" @click="openCreate">
            <i class="fas fa-plus me-2"></i>{{ $t('admin.addDoctor') }}
          </button>
        </div>

        <div class="row g-2 mb-3">
          <div class="col-md-8">
            <input type="text" class="form-control" v-model.trim="search" :placeholder="$t('admin.searchPlaceholder')">
          </div>
          <div class="col-md-4">
            <select class="form-select" v-model="statusFilter">
              <option value="all">{{ $t('admin.filterAll') }}</option>
              <option value="active">{{ $t('admin.status.active') }}</option>
              <option value="pending">{{ $t('admin.status.pending') }}</option>
            </select>
          </div>
        </div>

        <div v-if="loading" class="text-center py-4">
          <i class="fas fa-spinner fa-spin fa-2x"></i>
        </div>
        <div v-else-if="filtered.length === 0" class="text-center text-muted py-4">
          <i class="fas fa-user-slash fa-2x mb-2"></i>
          <p class="mb-0">{{ $t('admin.noDoctors') }}</p>
        </div>

        <div v-else class="table-responsive">
          <table class="table align-middle">
            <thead>
              <tr>
                <th></th>
                <th>{{ $t('common.name') }}</th>
                <th>{{ $t('admin.form.specialty') }}</th>
                <th>{{ $t('admin.form.location') }}</th>
                <th>{{ $t('admin.form.price') }}</th>
                <th>{{ $t('common.status') }}</th>
                <th>{{ $t('common.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in filtered" :key="d.id">
                <td>
                  <!--<img :src="d.image" class="thumb" :alt="localName(d)">-->
                  <img
    :src="d.image || defaultDoctorImage"
    class="thumb"
    :alt="localName(d)"
    @error="handleImageError($event)"
  >
                </td>
                <td>
                  <div class="fw-semibold">{{ localName(d) }}</div>
                  <small v-if="d.licenseNumber" class="text-muted d-block">{{ $t('admin.form.license') }}: {{ d.licenseNumber }}</small>
                </td>
                <td>{{ $t('specialties.' + d.specialty) }}</td>
                <td>{{ localLocation(d) || '—' }}</td>
                <td>{{ d.price }}</td>
                <td>
                  <span class="badge" :class="d.status === 'active' ? 'bg-success' : 'bg-warning text-dark'">
                    {{ $t('admin.status.' + d.status) }}
                  </span>
                </td>
                <td class="text-nowrap">
                  <button v-if="d.status === 'pending'" class="btn btn-success btn-sm me-1" :title="$t('admin.approve')" @click="approve(d)">
                    <i class="fas fa-check"></i>
                  </button>
                  <button class="btn btn-outline-primary btn-sm me-1" :title="$t('common.edit')" @click="openEdit(d)">
                    <i class="fas fa-edit"></i>
                  </button>
                  <button class="btn btn-outline-danger btn-sm" :title="$t('common.delete')" @click="askDelete(d)">
                    <i class="fas fa-trash"></i>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Add / Edit modal -->
    <template v-if="showForm">
      <div class="modal fade show doctor-form-modal" tabindex="-1">
        <div class="modal-dialog modal-lg modal-dialog-scrollable doctor-form-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">{{ editingId ? $t('admin.editDoctor') : $t('admin.addDoctor') }}</h5>
              <button type="button" class="btn-close" @click="closeForm"></button>
            </div>
            <form @submit.prevent="save" novalidate>
              <div class="modal-body">
                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.nameAr') }} *</label>
                    <input type="text" class="form-control" v-model.trim="form.name" :class="{ 'is-invalid': errors.name }">
                    <div class="invalid-feedback">{{ errors.name }}</div>
                  </div>
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.nameEn') }}</label>
                    <input type="text" class="form-control" v-model.trim="form.nameEn" dir="ltr">
                  </div>
                </div>

                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.specialty') }} *</label>
                    <select class="form-select" v-model="form.specialty" :class="{ 'is-invalid': errors.specialty }">
                      <option value="" disabled>{{ $t('auth.chooseSpecialty') }}</option>
                      <option v-for="s in specialtyOptions" :key="s" :value="s">{{ $t('specialties.' + s) }}</option>
                    </select>
                    <div class="invalid-feedback">{{ errors.specialty }}</div>
                  </div>
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.status') }}</label>
                    <select class="form-select" v-model="form.status">
                      <option value="active">{{ $t('admin.status.active') }}</option>
                      <option value="pending">{{ $t('admin.status.pending') }}</option>
                    </select>
                  </div>
                </div>

                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.locationAr') }} *</label>
                    <input type="text" class="form-control" v-model.trim="form.location" :class="{ 'is-invalid': errors.location }">
                    <div class="invalid-feedback">{{ errors.location }}</div>
                  </div>
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.locationEn') }}</label>
                    <input type="text" class="form-control" v-model.trim="form.locationEn" dir="ltr">
                  </div>
                </div>

                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.years') }} *</label>
                    <input type="number" min="0" max="60" class="form-control" v-model="form.yearsExperience" :class="{ 'is-invalid': errors.yearsExperience }">
                    <div class="invalid-feedback">{{ errors.yearsExperience }}</div>
                  </div>
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('admin.form.price') }} *</label>
                    <input type="number" min="1" class="form-control" v-model="form.price" :class="{ 'is-invalid': errors.price }">
                    <div class="invalid-feedback">{{ errors.price }}</div>
                  </div>
                </div>

                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('common.phone') }}</label>
                    <input type="tel" class="form-control" v-model.trim="form.phone" :class="{ 'is-invalid': errors.phone }">
                    <div class="invalid-feedback">{{ errors.phone }}</div>
                  </div>
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('common.email') }}</label>
                    <input type="email" class="form-control" v-model.trim="form.email" :class="{ 'is-invalid': errors.email }" dir="ltr">
                    <div class="invalid-feedback">{{ errors.email }}</div>
                  </div>
                </div>

                <div class="mb-3">
                  <label class="form-label">{{ $t('admin.form.slots') }} *</label>
                  <input type="text" class="form-control" v-model="form.slotsText" :class="{ 'is-invalid': errors.slots }" placeholder="09:00, 10:30, 02:00" dir="ltr">
                  <div class="form-text">{{ $t('admin.form.slotsHint') }}</div>
                  <div class="invalid-feedback">{{ errors.slots }}</div>
                </div>

                <div class="mb-3">
                  <label class="form-label">صورة الطبيب (اختياري)</label>
                  <input
                  type="file"
                  class="form-control"
                  accept="image/*"
                  @change="handleImageUpload"
                  >
                  
                  <div v-if="form.image" class="mt-3">
                    <img 
                    :src="form.image || defaultDoctorImage"
                    alt="Doctor preview"
                    class="doctor-image-preview"
                    @error="handleImageError($event)"
                    >
                  </div>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" @click="closeForm">{{ $t('common.cancel') }}</button>
                <button type="submit" class="btn btn-primary" :disabled="saving">
                  <i v-if="saving" class="fas fa-spinner fa-spin me-2"></i>{{ $t('common.save') }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </template>

    <!-- Delete confirmation -->
    <template v-if="toDelete">
      <div class="modal fade show" style="display: block;" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">{{ $t('admin.confirmDeleteTitle') }}</h5>
              <button type="button" class="btn-close" @click="closeDelete"></button>
            </div>
            <div class="modal-body">
              <p class="mb-0">{{ $t('admin.confirmDelete', { name: localName(toDelete) }) }}</p>
              <div v-if="deleteBlocked" class="alert alert-warning mt-3 mb-0">
                <i class="fas fa-exclamation-triangle me-2"></i>{{ $t('admin.hasAppointments', { count: deleteBlocked.count }) }}
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="closeDelete">{{ $t('common.cancel') }}</button>
              <button type="button" class="btn btn-danger" :disabled="saving" @click="confirmDelete(!!deleteBlocked)">
                <i v-if="saving" class="fas fa-spinner fa-spin me-2"></i>
                {{ deleteBlocked ? $t('admin.deleteAndCancel') : $t('common.delete') }}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </template>
  </div>
</template>

<script>
import { useAuth } from '@/stores/auth'
import { specialties } from '@/data/doctors.js'
import { getDoctors, createDoctor, updateDoctor, deleteDoctor, DEFAULT_SLOTS } from '@/services/doctorsService'
import defaultDoctorImage from '@/assets/images/icon doctor.jpg'

const SLOT_RE = /^([01]?\d|2[0-3]):[0-5]\d$/

const emptyForm = () => ({
  name: '',
  nameEn: '',
  specialty: '',
  location: '',
  locationEn: '',
  yearsExperience: '',
  price: '',
  phone: '',
  email: '',
  slotsText: DEFAULT_SLOTS.join(', '),
  image: '',
  status: 'active'
})

export default {
  name: 'AdminDashboard',
  setup() {
    const auth = useAuth()
    return { auth }
  },
  data() {
    return {
      doctors: [],
      loading: true,
      saving: false,
      search: '',
      statusFilter: 'all',
      specialtyOptions: specialties.filter((s) => s !== 'الكل'),
      showForm: false,
      editingId: null,
      form: emptyForm(),
      errors: {},
      toDelete: null,
      deleteBlocked: null, // { count } when the doctor still has upcoming appointments
      notice: '',
      pageError: ''
    }
  },
  computed: {
    filtered() {
      const q = this.search.toLowerCase()
      return this.doctors.filter((d) => {
        if (this.statusFilter !== 'all' && d.status !== this.statusFilter) return false
        if (!q) return true
        return [d.name, d.nameEn, d.specialty, d.location, d.locationEn].some((v) => (v || '').toLowerCase().includes(q))
      })
    },
    stats() {
      const active = this.doctors.filter((d) => d.status === 'active').length
      return [
        { key: 'total', value: this.doctors.length, icon: 'fas fa-user-md', color: 'bg-primary' },
        { key: 'active', value: active, icon: 'fas fa-check-circle', color: 'bg-success' },
        { key: 'pending', value: this.doctors.length - active, icon: 'fas fa-hourglass-half', color: 'bg-warning' },
        { key: 'specialties', value: new Set(this.doctors.map((d) => d.specialty)).size, icon: 'fas fa-stethoscope', color: 'bg-info' }
      ]
    }
  },
  mounted() {
    this.load()
  },
  methods: {
    localName(d) {
      return this.$i18n.locale === 'ar' ? d.name : d.nameEn
    },

    localLocation(d) {
      return this.$i18n.locale === 'ar' ? d.location : d.locationEn
    },
    handleImageUpload(event) {
      const file = event.target.files?.[0]
      if (!file) return
      
      if (!file.type.startsWith('image/')) {
        this.pageError = 'من فضلك اختر ملف صورة'
        return
      }
      
      if (file.size > 2 * 1024 * 1024) {
        this.pageError = 'حجم الصورة يجب ألا يتجاوز 2 ميجابايت'
        return}
        
      const reader = new FileReader()
      reader.onload = () => {
        this.form.image = reader.result
      }
      
      reader.readAsDataURL(file)
    },

    errorText(error) {
      const key = `admin.errors.${error.code}`
      const common = `auth.errors.${error.code}`
      return this.$te(key) ? this.$t(key) : this.$te(common) ? this.$t(common) : this.$t('auth.errors.REQUEST_FAILED')
    },

    async load() {
      this.loading = true
      this.pageError = ''
      try {
        this.doctors = await getDoctors({ all: true })
      } catch (error) {
        this.pageError = this.errorText(error)
      } finally {
        this.loading = false
      }
    },

    // ----- add / edit -----
    openCreate() {
      this.editingId = null
      this.form = emptyForm()
      this.errors = {}
      this.showForm = true
    },
    openEdit(d) {
      this.editingId = d.id
      this.form = {
        name: d.name,
        nameEn: d.nameEn === d.name ? '' : d.nameEn,
        specialty: d.specialty,
        location: d.location || '',
        locationEn: d.locationEn === d.location ? '' : d.locationEn,
        yearsExperience: d.yearsExperience,
        price: d.price,
        phone: d.phone || '',
        email: d.email || '',
        slotsText: d.availableSlots.join(', '),
        image: d.image || '', // bundled seed pictures are not editable URLs
        status: d.status
      }
      this.errors = {}
      this.showForm = true
    },
    closeForm() {
      this.showForm = false
    },
    parseSlots() {
      return this.form.slotsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    },
    validate() {
      const e = {}
      const req = this.$t('validation.required')
      const f = this.form

      if (!f.name) e.name = req
      if (!f.specialty) e.specialty = req
      if (!f.location) e.location = req

      const years = Number(f.yearsExperience)
      if (f.yearsExperience === '' || !Number.isFinite(years) || years < 0 || years > 60) e.yearsExperience = req
      const price = Number(f.price)
      if (f.price === '' || !Number.isFinite(price) || price <= 0) e.price = req

      if (f.phone && !/^\+?[0-9\s]{8,15}$/.test(f.phone)) e.phone = this.$t('validation.phone')
      if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = this.$t('validation.email')

      const slots = this.parseSlots()
      if (slots.length === 0) e.slots = req
      else if (slots.some((s) => !SLOT_RE.test(s))) e.slots = this.$t('admin.errors.BAD_SLOTS')
      else if (new Set(slots).size !== slots.length) e.slots = this.$t('admin.errors.DUPLICATE_SLOTS')

      this.errors = e
      return Object.keys(e).length === 0
    },
    async save() {
      if (!this.validate()) return
      this.saving = true
      this.pageError = ''
      try {
        const { slotsText, ...rest } = this.form
        const payload = { ...rest, availableSlots: this.parseSlots() }
        if (this.editingId) {
          await updateDoctor(this.editingId, payload)
          this.notice = this.$t('admin.savedEdit')
        } else {
          await createDoctor(payload)
          this.notice = this.$t('admin.savedCreate')
        }
        this.showForm = false
        await this.load()
      } catch (error) {
        this.pageError = this.errorText(error)
        this.showForm = false
      } finally {
        this.saving = false
      }
    },

    // ----- approve -----
    async approve(d) {
      try {
        await updateDoctor(d.id, { status: 'active' }) // only the status changes
        this.notice = this.$t('admin.approved', { name: this.localName(d) })
        await this.load()
      } catch (error) {
        this.pageError = this.errorText(error)
      }
    },

    // ----- delete -----
    askDelete(d) {
      this.deleteBlocked = null
      this.toDelete = d
    },
    closeDelete() {
      this.toDelete = null
      this.deleteBlocked = null
    },
    /** force = true: also cancel the doctor's upcoming appointments (asked after a 409). */
    async confirmDelete(force = false) {
      this.saving = true
      try {
        const result = await deleteDoctor(this.toDelete.id, { cancelAppointments: force })
        this.notice = result.cancelledAppointments
          ? this.$t('admin.deletedCancelled', { count: result.cancelledAppointments })
          : this.$t('admin.deleted')
        this.closeDelete()
        await this.load()
      } catch (error) {
        if (error.code === 'HAS_UPCOMING_APPOINTMENTS') {
          this.deleteBlocked = { count: error.details?.count ?? 0 } // ask the admin to confirm
        } else {
          this.pageError = this.errorText(error)
          this.closeDelete()
        }
      } finally {
        this.saving = false
      }
    },

    logout() {
      this.auth.logout()
      this.$router.push('/')
    },

    handleImageError(event) {
      event.target.onerror = null
      event.target.src = defaultDoctorImage
    }
  }
}
</script>

<style scoped>
.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 1.5rem;
  margin: 0 auto;
}
.thumb {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
}
.dark-mode .table {
  --bs-table-color: #ecf0f1;
  --bs-table-bg: transparent;
  --bs-table-border-color: rgba(255, 255, 255, 0.15);
}
.dark-mode .modal-content {
  background: #2c3e50;
  color: #ecf0f1;
}

/* Add/Edit Doctor Modal */
.doctor-form-modal {
  display: block;
  position: fixed;
  inset: 0;
  z-index: 1055;
  overflow-y: auto;
  padding: 0.5rem;
}

.doctor-form-dialog {
  margin: 0 auto;
}

.doctor-form-dialog .modal-content {
  max-height: calc(100vh - 1rem);
  display: flex;
  flex-direction: column;
}

.doctor-form-dialog form {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.doctor-form-dialog .modal-body {
  overflow-y: auto;
  min-height: 0;
  flex: 1 1 auto;
}

.doctor-form-dialog .modal-header,
.doctor-form-dialog .modal-footer {
  flex-shrink: 0;
}

.image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e9ecef;
  color: #6c757d;
  font-size: 20px;
}
</style>