<template>
  <div class="container py-4">
    <div class="row">
      <div class="col-12">
        <div class="text-center text-white mb-4">
          <h2><i class="fas fa-calendar-check me-2"></i>{{ $t('myAppointments.title') }}</h2>
          <p>{{ $t('myAppointments.subtitle') }}</p>
        </div>

        <div v-if="notice" class="alert alert-success alert-dismissible">
          <i class="fas fa-check-circle me-2"></i>{{ notice }}
          <button type="button" class="btn-close" @click="notice = ''"></button>
        </div>
        <div v-if="pageError" class="alert alert-danger alert-dismissible">
          <i class="fas fa-exclamation-circle me-2"></i>{{ pageError }}
          <button type="button" class="btn-close" @click="pageError = ''"></button>
        </div>

        <!-- Filter Tabs -->
        <div class="filter-container mb-4">
          <div class="btn-group w-100" role="group">
            <button 
              type="button" 
              class="filter-btn"
              :class="{ active: activeFilter === 'all' }"
              @click="setFilter('all')"
            >
              {{ $t('myAppointments.filters.all') }} ({{ appointments.length }})
            </button>
            <button 
              type="button" 
              class="filter-btn"
              :class="{ active: activeFilter === 'upcoming' }"
              @click="setFilter('upcoming')"
            >
              {{ $t('myAppointments.filters.upcoming') }} ({{ upcomingAppointments.length }})
            </button>
            <button 
              type="button" 
              class="filter-btn"
              :class="{ active: activeFilter === 'past' }"
              @click="setFilter('past')"
            >
              {{ $t('myAppointments.filters.past') }} ({{ pastAppointments.length }})
            </button>
          </div>
        </div>

        <!-- No Appointments -->
        <div v-if="appointments.length === 0" class="text-center text-white py-5">
          <i class="fas fa-calendar-times fa-4x mb-3 opacity-50"></i>
          <h4>{{ $t('myAppointments.noAppointments.title') }}</h4>
          <p>{{ $t('myAppointments.noAppointments.message') }}</p>
          <router-link to="/doctors" class="btn btn-primary btn-lg">
            <i class="fas fa-plus me-2"></i>{{ $t('myAppointments.noAppointments.bookNew') }}
          </router-link>
        </div>

        <!-- Appointments List -->
        <div v-else>
          <div class="row g-4">
            <div 
              class="col-lg-6" 
              v-for="appointment in filteredAppointments" 
              :key="appointment.id"
            >
              <div class="card appointment-card fade-in-up">
                <div class="card-body">
                  <div class="row">
                    <div class="col-3">
                      <img 
                        :src="appointment.doctorImage" 
                        :alt="appointment.doctorName" 
                        class="doctor-img w-100"
                        style="height: 80px; object-fit: cover;"
                        @error="handleImageError"
                      >
                    </div>
                    <div class="col-9">
                      <div class="d-flex justify-content-between align-items-start mb-2">
                        <h5 class="card-title mb-0">{{ appointment.doctorName }}</h5>
                        <span 
                          class="badge"
                          :class="{
                            'bg-success': appointment.status === 'مؤكد',
                            'bg-warning': appointment.status === 'في الانتظار',
                            'bg-danger': appointment.status === 'ملغي',
                            'bg-secondary': appointment.status === 'مكتمل'
                          }"
                        >
                          {{ getStatusTranslation(appointment.status) }}
                        </span>
                      </div>
                      
                      <p class="text-muted mb-2">
                        <span class="specialty-badge small">{{ getSpecialtyTranslation(appointment.doctorSpecialty) }}</span>
                      </p>
                      
                      <div class="appointment-details">
                        <p class="mb-1">
                          <i class="fas fa-calendar text-primary me-2"></i>
                          <strong>{{ formatDate(appointment.date) }}</strong>
                        </p>
                        <p class="mb-1">
                          <i class="fas fa-clock text-success me-2"></i>
                          {{ appointment.time }}
                        </p>
                        <p class="mb-1">
                          <i class="fas fa-hashtag text-info me-2"></i>
                          {{ $t('myAppointments.bookingId') }}: {{ appointment.bookingId }}
                        </p>
                        
                        <div v-if="appointment.notes" class="mt-2">
                          <small class="text-muted">
                            <i class="fas fa-sticky-note me-1"></i>
                            {{ appointment.notes }}
                          </small>
                        </div>
                      </div>
                      
                      <!-- Actions -->
                      <div class="mt-3">
                        <span v-if="appointment.myRating" class="me-2 text-nowrap" :title="$t('rating.yourRating')">
                          <RatingStars :rating="appointment.myRating.rating" :count="1" :show-value="false" :show-count="false" />
                        </span>
                        <router-link v-if="appointment.recordId" :to="`/records/${appointment.recordId}`" class="btn btn-outline-success btn-sm me-2">
                          <i class="fas fa-notes-medical me-1"></i>{{ $t('records.open') }}
                        </router-link>
                        <button
                          v-if="appointment.status === 'مكتمل'"
                          @click="openRate(appointment)"
                          class="btn btn-outline-warning btn-sm me-2"
                        >
                          <i class="fas fa-star me-1"></i>{{ appointment.myRating ? $t('rating.editMine') : $t('rating.rate') }}
                        </button>

                        <button 
                          v-if="canModify(appointment)"
                          @click="openEdit(appointment)"
                          class="btn btn-warning btn-sm me-2"
                        >
                          <i class="fas fa-edit me-1"></i>{{ $t('myAppointments.edit') }}
                        </button>

                        <button 
                          v-if="canDelete(appointment)"
                          @click="askDelete(appointment)"
                          class="btn btn-danger btn-sm me-2"
                        >
                          <i class="fas fa-trash me-1"></i>{{ $t('myAppointments.delete') }}
                        </button>
                        
                        <button 
                          @click="viewDetails(appointment)"
                          class="btn btn-info btn-sm"
                        >
                          <i class="fas fa-eye me-1"></i>{{ $t('myAppointments.viewDetails') }}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <template v-if="appointmentToDelete">
      <div class="modal fade show" style="display: block;" tabindex="-1">
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">{{ $t('myAppointments.deleteConfirm.title') }}</h5>
              <button type="button" class="btn-close" @click="closeDeleteModal"></button>
            </div>
            <div class="modal-body">
              <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle me-2"></i>
                {{ $t('myAppointments.deleteConfirm.message') }}
              </div>
              <p><strong>{{ $t('booking.doctor') }}:</strong> {{ appointmentToDelete.doctorName }}</p>
              <p><strong>{{ $t('common.date') }}:</strong> {{ formatDate(appointmentToDelete.date) }}</p>
              <p class="mb-0"><strong>{{ $t('common.time') }}:</strong> {{ appointmentToDelete.time }}</p>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="closeDeleteModal">{{ $t('common.cancel') }}</button>
              <button type="button" class="btn btn-danger" :disabled="busy" @click="confirmDelete">
                <i v-if="busy" class="fas fa-spinner fa-spin me-2"></i>
                <i v-else class="fas fa-trash me-2"></i>{{ $t('myAppointments.deleteConfirm.confirm') }}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </template>

    <!-- Edit Appointment Modal -->
    <template v-if="editing">
      <div class="modal fade show" style="display: block;" tabindex="-1">
        <div class="modal-dialog modal-lg modal-dialog-scrollable edit-appointment-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">{{ $t('myAppointments.editTitle') }} — {{ editing.doctorName }}</h5>
              <button type="button" class="btn-close" @click="closeEdit"></button>
            </div>
            <form @submit.prevent="saveEdit" novalidate>
              <div class="modal-body">
                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('myAppointments.patientName') }} *</label>
                    <input type="text" class="form-control" v-model.trim="form.patientName" :class="{ 'is-invalid': errors.patientName }">
                    <div class="invalid-feedback">{{ errors.patientName }}</div>
                  </div>
                  <div class="col-md-6 mb-3">
                    <label class="form-label">{{ $t('common.phone') }} *</label>
                    <input type="tel" class="form-control" v-model.trim="form.phone" :class="{ 'is-invalid': errors.phone }">
                    <div class="invalid-feedback">{{ errors.phone }}</div>
                  </div>
                </div>

                <div class="mb-3">
                  <label class="form-label">{{ $t('common.email') }} *</label>
                  <input type="email" class="form-control" v-model.trim="form.email" :class="{ 'is-invalid': errors.email }" dir="ltr">
                  <div class="invalid-feedback">{{ errors.email }}</div>
                </div>

                <div class="mb-3">
                  <label class="form-label">{{ $t('common.date') }} *</label>
                  <input type="date" class="form-control" v-model="form.date" :min="minDate" :disabled="!editDoctor" :class="{ 'is-invalid': errors.date }">
                  <div class="invalid-feedback">{{ errors.date }}</div>
                </div>

                <div class="mb-3">
                  <label class="form-label">{{ $t('common.time') }} *</label>
                  <div v-if="!editDoctor" class="text-muted small">{{ $t('myAppointments.doctorUnavailable') }} ({{ form.time }})</div>
                  <div v-else class="row g-2">
                    <div v-for="slot in editDoctor.availableSlots" :key="slot" class="col-md-2 col-4">
                      <div
                        class="time-slot text-center"
                        :class="{ selected: form.time === slot, unavailable: isSlotUnavailable(slot) }"
                        @click="selectSlot(slot)"
                      >{{ slot }}</div>
                    </div>
                  </div>
                  <div v-if="errors.time" class="text-danger small mt-1">{{ errors.time }}</div>
                </div>

                <div class="mb-1">
                  <label class="form-label">{{ $t('common.notes') }}</label>
                  <textarea class="form-control" rows="3" v-model="form.notes"></textarea>
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" @click="closeEdit">{{ $t('common.cancel') }}</button>
                <button type="submit" class="btn btn-primary" :disabled="busy">
                  <i v-if="busy" class="fas fa-spinner fa-spin me-2"></i>{{ $t('common.save') }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </template>

    <!-- Rate the doctor -->
    <template v-if="rating.appointment">
      <div class="modal fade show" style="display: block;" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">{{ $t('rating.modalTitle', { doctor: rating.appointment.doctorName }) }}</h5>
              <button type="button" class="btn-close" @click="closeRate"></button>
            </div>
            <div class="modal-body text-center">
              <div class="mb-3" role="radiogroup" :aria-label="$t('rating.pick')">
                <button
                  v-for="n in 5"
                  :key="n"
                  type="button"
                  class="btn btn-link p-1 star-btn"
                  :aria-label="n + ' / 5'"
                  @mouseenter="rating.hover = n"
                  @mouseleave="rating.hover = 0"
                  @click="rating.value = n"
                >
                  <i :class="(rating.hover || rating.value) >= n ? 'fas fa-star' : 'far fa-star'" class="text-warning" style="font-size: 2rem;"></i>
                </button>
              </div>
              <textarea
                class="form-control"
                rows="3"
                maxlength="300"
                v-model="rating.comment"
                :placeholder="$t('rating.commentPlaceholder')"
              ></textarea>
              <div class="small text-muted text-end mt-1">{{ rating.comment.length }} / 300</div>
              <div v-if="rating.error" class="alert alert-danger mt-3 mb-0">{{ rating.error }}</div>
            </div>
            <div class="modal-footer">
              <button v-if="rating.appointment.myRating" type="button" class="btn btn-outline-danger me-auto" :disabled="busy" @click="removeRating">
                <i class="fas fa-trash me-1"></i>{{ $t('rating.remove') }}
              </button>
              <button type="button" class="btn btn-secondary" @click="closeRate">{{ $t('common.cancel') }}</button>
              <button type="button" class="btn btn-primary" :disabled="busy" @click="saveRating">
                <i v-if="busy" class="fas fa-spinner fa-spin me-2"></i>{{ $t('common.save') }}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </template>

    <!-- Appointment Details Modal -->
    <div v-if="showDetailsModal" class="modal fade show" style="display: block;" tabindex="-1">
      <div class="modal-dialog modal-lg ">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">{{ $t('myAppointments.appointmentDetails') }}</h5>
            <button type="button" class="btn-close" @click="closeDetailsModal"></button>
          </div>
          <div class="modal-body" v-if="selectedAppointment">
            <div class="row">
              <div class="col-md-4 text-center">
                <img 
                  :src="selectedAppointment.doctorImage" 
                  :alt="selectedAppointment.doctorName" 
                  class="doctor-img mb-3"
                  @error="handleImageError"
                >
              </div>
              <div class="col-md-8">
                <h4>{{ selectedAppointment.doctorName }}</h4>
                <p><span class="specialty-badge">{{ getSpecialtyTranslation(selectedAppointment.doctorSpecialty) }}</span></p>
                
                <table class="table table-borderless appointment-details-table">
                  <tr>
                    <td><strong>{{ $t('myAppointments.bookingId') }}:</strong></td>
                    <td>{{ selectedAppointment.bookingId }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('myAppointments.patientName') }}:</strong></td>
                    <td>{{ selectedAppointment.patientName }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.phone') }}:</strong></td>
                    <td>{{ selectedAppointment.phone }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.email') }}:</strong></td>
                    <td>{{ selectedAppointment.email }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.date') }}:</strong></td>
                    <td>{{ formatDate(selectedAppointment.date) }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.time') }}:</strong></td>
                    <td>{{ selectedAppointment.time }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.status') }}:</strong></td>
                    <td>
                      <span 
                        class="badge"
                        :class="{
                          'bg-success': selectedAppointment.status === 'مؤكد',
                          'bg-warning': selectedAppointment.status === 'في الانتظار',
                          'bg-danger': selectedAppointment.status === 'ملغي',
                          'bg-secondary': selectedAppointment.status === 'مكتمل'
                        }"
                      >
                        {{ getStatusTranslation(selectedAppointment.status) }}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('myAppointments.createdAt') }}:</strong></td>
                    <td>{{ formatDateTime(selectedAppointment.createdAt) }}</td>
                  </tr>
                </table>
                
                <div v-if="selectedAppointment.notes" class="mt-3">
                  <strong>{{ $t('myAppointments.additionalNotes') }}:</strong>
                  <p class="bg-light p-3 rounded mt-2">{{ selectedAppointment.notes }}</p>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeDetailsModal">
              {{ $t('common.close') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { useLanguage } from '@/composables/useLanguage'
import { getDoctor } from '@/services/doctorsService'
import RatingStars from '@/components/RatingStars.vue'
import {
  getMyAppointments,
  getBookedSlots,
  updateAppointment,
  deleteAppointment,
  rateAppointment,
  deleteRating,
  canModify,
  canDelete
} from '@/services/appointmentsService'

export default {
  name: 'MyAppointments',
  components: { RatingStars },
  setup() {
    const { formatDate, formatDateTime, getSpecialtyTranslation, getStatusTranslation } = useLanguage()
    return {
      formatDate,
      formatDateTime,
      getSpecialtyTranslation,
      getStatusTranslation,
      canModify,
      canDelete
    }
  },
  data() {
    return {
      appointments: [],
      activeFilter: 'all',
      showDetailsModal: false,
      selectedAppointment: null,

      // edit
      editing: null,
      editDoctor: null,
      bookedSlots: [],
      form: { patientName: '', phone: '', email: '', date: '', time: '', notes: '' },
      errors: {},
      minDate: new Date().toISOString().split('T')[0],

      // rate the doctor
      rating: { appointment: null, value: 0, hover: 0, comment: '', error: '' },

      // delete
      appointmentToDelete: null,

      busy: false,
      notice: '',
      pageError: ''
    }
  },
  computed: {
    filteredAppointments() {
      switch (this.activeFilter) {
        case 'upcoming':
          return this.upcomingAppointments
        case 'past':
          return this.pastAppointments
        default:
          return this.appointments
      }
    },
    upcomingAppointments() {
      const now = new Date()
      return this.appointments.filter(apt => {
        const appointmentDate = new Date(apt.date)
        return appointmentDate >= now && apt.status !== 'ملغي'
      }).sort((a, b) => new Date(a.date) - new Date(b.date))
    },
    pastAppointments() {
      const now = new Date()
      return this.appointments.filter(apt => {
        const appointmentDate = new Date(apt.date)
        return appointmentDate < now || apt.status === 'مكتمل'
      }).sort((a, b) => new Date(b.date) - new Date(a.date))
    }
  },
  watch: {
    // booked slots depend on the chosen date
    'form.date'(newDate, oldDate) {
      if (!this.editing || !oldDate) return
      this.loadBookedSlots()
      // the original time is only valid on the original date
      if (newDate !== this.editing.date && this.form.time === this.editing.time) this.form.time = ''
    }
  },
  mounted() {
    this.loadAppointments()
  },
  methods: {
    async loadAppointments() {
      // Only the logged-in patient's own appointments
      try {
        this.appointments = await getMyAppointments()
      } catch (error) {
        this.appointments = []
      }
    },
    setFilter(filter) {
      this.activeFilter = filter
    },
    errorText(error) {
      const key = `myAppointments.errors.${error.code}`
      const common = `auth.errors.${error.code}`
      return this.$te(key) ? this.$t(key) : this.$te(common) ? this.$t(common) : this.$t('auth.errors.REQUEST_FAILED')
    },

    // ---------- edit ----------
    async openEdit(appointment) {
      this.errors = {}
      this.editing = appointment
      this.form = {
        patientName: appointment.patientName,
        phone: appointment.phone,
        email: appointment.email,
        date: appointment.date,
        time: appointment.time,
        notes: appointment.notes || ''
      }
      this.bookedSlots = []
      // The doctor's slots; if the doctor was removed meanwhile, only contact details / notes can change
      try {
        this.editDoctor = await getDoctor(appointment.doctorId)
      } catch (error) {
        this.editDoctor = null
      }
      this.loadBookedSlots()
    },
    closeEdit() {
      this.editing = null
      this.editDoctor = null
    },
    async loadBookedSlots() {
      if (!this.editing || !this.form.date) return
      try {
        this.bookedSlots = await getBookedSlots(this.editing.doctorId, this.form.date)
      } catch (error) {
        this.bookedSlots = []
      }
    },
    isSlotUnavailable(slot) {
      // the appointment's own current slot stays selectable
      const own = this.editing && this.form.date === this.editing.date && slot === this.editing.time
      return !own && this.bookedSlots.includes(slot)
    },
    selectSlot(slot) {
      if (this.isSlotUnavailable(slot)) return
      this.form.time = slot
      delete this.errors.time
    },
    validate() {
      const e = {}
      const f = this.form
      const req = this.$t('validation.required')

      if (!f.patientName) e.patientName = req
      else if (f.patientName.length < 3) e.patientName = this.$t('validation.minLength', { min: 3 })

      if (!f.phone) e.phone = req
      else if (!/^01[0-9]{9}$/.test(f.phone.replace(/\s/g, ''))) e.phone = this.$t('validation.phone')

      if (!f.email) e.email = req
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = this.$t('validation.email')

      if (!f.date) e.date = req
      else if (new Date(f.date) <= new Date()) e.date = this.$t('validation.futureDate')

      if (!f.time) e.time = req

      this.errors = e
      return Object.keys(e).length === 0
    },
    async saveEdit() {
      if (!this.validate()) return
      this.busy = true
      try {
        await updateAppointment(this.editing.id, { ...this.form })
        this.notice = this.$t('myAppointments.updated')
        this.closeEdit()
        await this.loadAppointments()
      } catch (error) {
        if (error.code === 'SLOT_TAKEN') {
          this.form.time = ''
          await this.loadBookedSlots()
          this.errors = { time: this.$t('auth.errors.SLOT_TAKEN') }
        } else {
          this.pageError = this.errorText(error)
          this.closeEdit()
        }
      } finally {
        this.busy = false
      }
    },

    // ---------- rate the doctor ----------
    openRate(appointment) {
      this.rating = {
        appointment,
        value: appointment.myRating?.rating || 0,
        hover: 0,
        comment: appointment.myRating?.comment || '',
        error: ''
      }
    },
    closeRate() {
      this.rating = { appointment: null, value: 0, hover: 0, comment: '', error: '' }
    },
    async saveRating() {
      if (this.rating.value < 1) {
        this.rating.error = this.$t('rating.pick')
        return
      }
      this.busy = true
      try {
        await rateAppointment(this.rating.appointment.id, { rating: this.rating.value, comment: this.rating.comment })
        this.notice = this.$t('rating.saved')
        this.closeRate()
        await this.loadAppointments()
      } catch (error) {
        this.rating.error = this.errorText(error)
      } finally {
        this.busy = false
      }
    },
    async removeRating() {
      this.busy = true
      try {
        await deleteRating(this.rating.appointment.id)
        this.notice = this.$t('rating.removed')
        this.closeRate()
        await this.loadAppointments()
      } catch (error) {
        this.rating.error = this.errorText(error)
      } finally {
        this.busy = false
      }
    },

    // ---------- delete ----------
    askDelete(appointment) {
      this.appointmentToDelete = appointment
    },
    closeDeleteModal() {
      this.appointmentToDelete = null
    },
    async confirmDelete() {
      this.busy = true
      try {
        await deleteAppointment(this.appointmentToDelete.id)
        this.notice = this.$t('myAppointments.deleted')
        this.closeDeleteModal()
        await this.loadAppointments()
      } catch (error) {
        this.pageError = this.errorText(error)
        this.closeDeleteModal()
      } finally {
        this.busy = false
      }
    },

    viewDetails(appointment) {
      this.selectedAppointment = appointment
      this.showDetailsModal = true
    },
    closeDetailsModal() {
      this.showDetailsModal = false
      this.selectedAppointment = null
    },
    handleImageError(event) {
      // Set fallback image
      event.target.src = 'https://via.placeholder.com/200x200/4A90E2/FFFFFF?text=Doctor'
      event.target.alt = 'Doctor placeholder image'
    }
  }
}
</script>

<style scoped>
/* Appointment Details Modal */
.appointment-details-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin-bottom: 0;
}

.appointment-details-table td {
  padding: 6px 8px;
  vertical-align: middle;
  line-height: 1.4;
  white-space: normal;
  overflow-wrap: anywhere;
}

.appointment-details-table td:first-child {
  width: 38%;
}

.appointment-details-table td:last-child {
  width: 62%;
}

.modal-body h4 {
  line-height: 1.4;
  margin-bottom: 8px;
}

.modal-body p {
  line-height: 1.4;
}

.modal-body .bg-light {
  line-height: 1.5;
}

@media (max-width: 576px) {
  .appointment-details-table td {
    padding: 5px 4px;
    font-size: 14px;
    line-height: 1.4;
  }
}
/* Edit Appointment Modal */
.edit-appointment-dialog {
  height: calc(100vh - 2rem);
  max-height: calc(100vh - 2rem);
}

.edit-appointment-dialog .modal-content {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-height: 100%;
  overflow: hidden;
}

.edit-appointment-dialog .modal-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

/* Mobile */
@media (max-width: 576px) {
  .edit-appointment-dialog {
    height: calc(100vh - 1rem);
    max-height: calc(100vh - 1rem);
    margin: 0.5rem auto;
  }
}

/* Make the form fill the available modal space */
.edit-appointment-dialog .modal-content > form {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

/* Keep the header and footer visible */
.edit-appointment-dialog .modal-header,
.edit-appointment-dialog .modal-footer {
  flex-shrink: 0;
}

/* Scroll only the form fields */
.edit-appointment-dialog .modal-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
</style>