<template>
  <div class="container py-4 doctor-dashboard">
    <!-- Not visible to patients until the admin approves the profile -->
    <div v-if="doctorData?.doctorStatus === 'pending'" class="alert alert-warning">
      <i class="fas fa-hourglass-half me-2"></i>{{ $t('doctorDashboard.pendingApproval') }}
    </div>
    <div v-if="loadError" class="alert alert-danger">
      <i class="fas fa-exclamation-circle me-2"></i>{{ loadError }}
    </div>

    <!-- Header -->
    <div class="row mb-4">
      <div class="col-12">
        <div class="dashboard-header d-flex justify-content-between align-items-center">

         <div>
  <h2>{{ $t('doctorDashboard.title') }}</h2>
  <p class="mb-0">
    {{ $t('doctorDashboard.welcome') }}
    {{ doctorData?.name }}
  </p>
</div>



          <button class="btn btn-outline-light" @click="logout">
            <i class="fas fa-sign-out-alt me-2"></i>{{ $t('nav.logout') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Statistics Cards -->
    <div class="row g-4 mb-4">
      <div class="col-lg-3 col-md-6">
        <div class="card doctor-card text-center">
          <div class="card-body">
            <div class="stat-icon bg-primary mb-3">
              <i class="fas fa-calendar-day"></i>
            </div>
            <h3 class="mb-1">{{ todayAppointments.length }}</h3>
            <p class="text-muted mb-0">{{ $t('doctorDashboard.stats.todayAppointments') }}</p>
          </div>
        </div>
      </div>
      
      <div class="col-lg-3 col-md-6">
        <div class="card doctor-card text-center">
          <div class="card-body">
            <div class="stat-icon bg-success mb-3">
              <i class="fas fa-calendar-check"></i>
            </div>
            <h3 class="mb-1">{{ upcomingAppointments.length }}</h3>
            <p class="text-muted mb-0">{{ $t('doctorDashboard.stats.upcomingAppointments') }}</p>
          </div>
        </div>
      </div>
      
      <div class="col-lg-3 col-md-6">
        <div class="card doctor-card text-center">
          <div class="card-body">
            <div class="stat-icon bg-info mb-3">
              <i class="fas fa-users"></i>
            </div>
            <h3 class="mb-1">{{ totalPatients }}</h3>
            <p class="text-muted mb-0">{{ $t('doctorDashboard.stats.totalPatients') }}</p>
          </div>
        </div>
      </div>
      
      <div class="col-lg-3 col-md-6">
        <div class="card doctor-card text-center">
          <div class="card-body">
            <div class="stat-icon bg-warning mb-3">
              <i class="fas fa-star"></i>
            </div>
            <h3 class="mb-1">
        {{ Number(doctorProfile?.rating ?? 0).toFixed(1) }}
      </h3>

      <p class="text-muted mb-0">
        {{ $t('doctorDashboard.stats.rating') }}
        ({{ doctorProfile?.ratingCount ?? 0 }})
      </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Navigation Tabs -->
    <div class="row">
      <div class="col-12">
        <div class="card doctor-card">
          <div class="card-header">
            <ul class="nav nav-tabs card-header-tabs" role="tablist">
              <li class="nav-item">
                <button 
                  class="nav-link"
                  :class="{ active: activeTab === 'today' }"
                  @click="activeTab = 'today'"
                >
                  <i class="fas fa-calendar-day me-2"></i>{{ $t('doctorDashboard.tabs.today') }}
                </button>
              </li>
              <li class="nav-item">
                <button 
                  class="nav-link"
                  :class="{ active: activeTab === 'upcoming' }"
                  @click="activeTab = 'upcoming'"
                >
                  <i class="fas fa-calendar-alt me-2"></i>{{ $t('doctorDashboard.tabs.upcoming') }}
                </button>
              </li>
              <li class="nav-item">
                <button 
                  class="nav-link"
                  :class="{ active: activeTab === 'history' }"
                  @click="activeTab = 'history'"
                >
                  <i class="fas fa-history me-2"></i>{{ $t('doctorDashboard.tabs.history') }}
                </button>
              </li>
              <li class="nav-item">
                <button 
                  class="nav-link"
                  :class="{ active: activeTab === 'profile' }"
                  @click="activeTab = 'profile'"
                >
                  <i class="fas fa-user-cog me-2"></i>{{ $t('doctorDashboard.tabs.profile') }}
                </button>
              </li>
            </ul>
          </div>
          
          <div class="card-body">
            <!-- Today's Appointments -->
            <div v-if="activeTab === 'today'">
              <h5 class="mb-3">{{ $t('doctorDashboard.todayAppointments') }} - {{ formatDate(new Date()) }}</h5>
              
              <div v-if="todayAppointments.length === 0" class="text-center py-4">
                <i class="fas fa-calendar-times fa-3x text-muted mb-3"></i>
                <h6 class="text-muted">{{ $t('doctorDashboard.noTodayAppointments') }}</h6>
              </div>
              
              <div v-else class="row g-3">
                <div class="col-12" v-for="appointment in todayAppointments" :key="appointment.id">
                  <div class="appointment-item">
                    <div class="row align-items-center">
                      <div class="col-md-2">
                        <div class="time-badge">
                          {{ appointment.time }}
                        </div>
                      </div>
                      <div class="col-md-6">
                        <div class="patient-info">
                          <h6 class="mb-1">{{ appointment.patientName }}</h6>
                          <p class="text-muted mb-1">
                            <i class="fas fa-phone me-1"></i>{{ appointment.phone }}
                          </p>
                          <p class="text-muted mb-0">
                            <i class="fas fa-envelope me-1"></i>{{ appointment.email }}
                          </p>
                        </div>
                      </div>
                      <div class="col-md-2">
                        <span class="status-badge" :class="'status-' + appointment.status.replace(' ', '_')">
                          {{ getStatusTranslation(appointment.status) }}
                        </span>
                      </div>
                      <div class="col-md-2">
                        <div class="dropdown">
                          <button class="btn btn-outline-primary btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown">
                            {{ $t('common.actions') }}
                          </button>
                          <ul class="dropdown-menu">
                            <li><a class="dropdown-item" href="#" @click="viewPatientDetails(appointment)">{{ $t('doctorDashboard.viewDetails') }}</a></li>
                            <li><a class="dropdown-item" href="#" @click="markComplete(appointment)">{{ $t('doctorDashboard.markComplete') }}</a></li>
                            <li><a class="dropdown-item" href="#" @click="markNoShow(appointment)">{{ $t('doctorDashboard.markNoShow') }}</a></li>
                            <li v-if="appointment.status === 'مكتمل'">
                              <router-link class="dropdown-item" :to="recordLink(appointment)">
                                <i class="fas fa-notes-medical me-1"></i>{{ appointment.recordId ? $t('records.open') : $t('records.write') }}
                              </router-link>
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                    <div v-if="appointment.notes" class="mt-2 p-2 bg-light rounded">
                      <small><strong>{{ $t('common.notes') }}:</strong> {{ appointment.notes }}</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Upcoming Appointments -->
            <div v-if="activeTab === 'upcoming'">
              <h5 class="mb-3">{{ $t('doctorDashboard.upcomingAppointments') }}</h5>
              
              <div v-if="upcomingAppointments.length === 0" class="text-center py-4">
                <i class="fas fa-calendar-plus fa-3x text-muted mb-3"></i>
                <h6 class="text-muted">{{ $t('doctorDashboard.noUpcomingAppointments') }}</h6>
              </div>
              
              <div v-else class="row g-3">
                <div class="col-lg-6" v-for="appointment in upcomingAppointments" :key="appointment.id">
                  <div class="card appointment-card">
                    <div class="card-body">
                      <div class="d-flex justify-content-between mb-2">
                        <h6 class="mb-0">{{ appointment.patientName }}</h6>
                        <span class="status-badge" :class="'status-' + appointment.status.replace(' ', '_')">
                          {{ getStatusTranslation(appointment.status) }}
                        </span>
                      </div>
                      <p class="text-muted mb-2">
                        <i class="fas fa-calendar me-1"></i>{{ formatDate(appointment.date) }}
                        <i class="fas fa-clock me-1 ms-3"></i>{{ appointment.time }}
                      </p>
                      <p class="text-muted mb-2">
                        <i class="fas fa-phone me-1"></i>{{ appointment.phone }}
                      </p>
                      <div v-if="appointment.notes" class="mt-2 p-2 bg-light rounded">
                        <small><strong>{{ $t('common.notes') }}:</strong> {{ appointment.notes }}</small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Patient History -->
            <div v-if="activeTab === 'history'">
              <h5 class="mb-3">{{ $t('doctorDashboard.patientHistory') }}</h5>
              
              <div class="table-responsive">
                <table class="table table-hover">
                  <thead>
                    <tr>
                      <th>{{ $t('doctorDashboard.patientName') }}</th>
                      <th>{{ $t('common.date') }}</th>
                      <th>{{ $t('common.time') }}</th>
                      <th>{{ $t('common.status') }}</th>
                      <th>{{ $t('common.actions') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="appointment in allAppointments" :key="appointment.id">
                      <td>{{ appointment.patientName }}</td>
                      <td>{{ formatDate(appointment.date) }}</td>
                      <td>{{ appointment.time }}</td>
                      <td>
                        <span class="status-badge" :class="'status-' + appointment.status.replace(' ', '_')">
                          {{ getStatusTranslation(appointment.status) }}
                        </span>
                      </td>
                      <td class="text-nowrap">
                        <button class="btn btn-info btn-sm" @click="viewPatientDetails(appointment)">
                          <i class="fas fa-eye"></i>
                        </button>
                        <router-link v-if="appointment.status === 'مكتمل'" :to="recordLink(appointment)" class="btn btn-sm ms-1" :class="appointment.recordId ? 'btn-success' : 'btn-outline-success'">
                          <i class="fas fa-notes-medical me-1"></i>{{ appointment.recordId ? $t('records.open') : $t('records.write') }}
                        </router-link>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Profile Settings -->
            <div v-if="activeTab === 'profile'">
              <h5 class="mb-3">{{ $t('doctorDashboard.profile') }}</h5>
              
              <div class="row">
                <div class="col-md-8">
                  <form @submit.prevent="updateProfile">
                    <div class="row g-3">
                      <div class="col-md-6">
                        <label class="form-label">{{ $t('common.name') }}</label>
                        <input type="text" class="form-control" v-model="profileData.name">
                      </div>
                      <div class="col-md-6">
                        <label class="form-label">{{ $t('booking.specialty') }}</label>
                        <input type="text" class="form-control" v-model="profileData.specialty">
                      </div>
                      <div class="col-md-6">
                        <label class="form-label">{{ $t('common.phone') }}</label>
                        <input type="tel" class="form-control" v-model="profileData.phone">
                      </div>
                      <div class="col-md-6">
                        <label class="form-label">{{ $t('common.email') }}</label>
                        <input type="email" class="form-control" v-model="profileData.email">
                      </div>
                      <div class="col-12">
                        <label class="form-label">{{ $t('contact.address') }}</label>
                        <textarea class="form-control" v-model="profileData.address" rows="3"></textarea>
                      </div>
                      <div class="col-12">
                        <button type="submit" class="btn btn-primary">
                          <i class="fas fa-save me-2"></i>{{ $t('doctorDashboard.saveChanges') }}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Patient Details Modal -->
    <div v-if="showPatientModal" class="modal fade show" style="display: block;" tabindex="-1">
      <div class="modal-dialog modal-lg">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">{{ $t('doctorDashboard.patientDetails') }}</h5>
            <button type="button" class="btn-close" @click="closePatientModal"></button>
          </div>
          <div class="modal-body" v-if="selectedPatient">
            <div class="row">
              <div class="col-md-6">
                <h6 class="text-primary">{{ $t('doctorDashboard.patientInfo') }}</h6>
                <table class="table table-borderless patient-details-table">
                  <tr>
                    <td><strong>{{ $t('common.name') }}:</strong></td>
                    <td>{{ selectedPatient.patientName }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.phone') }}:</strong></td>
                    <td>{{ selectedPatient.phone }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.email') }}:</strong></td>
                    <td>{{ selectedPatient.email }}</td>
                  </tr>
                </table>
              </div>
              <div class="col-md-6">
                <h6 class="text-primary">{{ $t('doctorDashboard.appointmentInfo') }}</h6>
                <table class="table table-borderless patient-details-table">
                  <tr>
                    <td><strong>{{ $t('common.date') }}:</strong></td>
                    <td>{{ formatDate(selectedPatient.date) }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.time') }}:</strong></td>
                    <td>{{ selectedPatient.time }}</td>
                  </tr>
                  <tr>
                    <td><strong>{{ $t('common.status') }}:</strong></td>
                    <td>
                      <span class="status-badge" :class="'status-' + selectedPatient.status.replace(' ', '_')">
                        {{ getStatusTranslation(selectedPatient.status) }}
                      </span>
                    </td>
                  </tr>
                </table>
              </div>
            </div>
            
            <div v-if="selectedPatient.notes" class="mt-3">
              <h6 class="text-primary">{{ $t('doctorDashboard.patientNotes') }}</h6>
              <div class="p-3 bg-light rounded">
                {{ selectedPatient.notes }}
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closePatientModal">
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
import { useAuth } from '@/stores/auth'
import { getDoctorAppointments, updateAppointmentStatus } from '@/services/appointmentsService'
import { getMyDoctorProfile } from '@/services/doctorsService'

export default {
  name: 'DoctorDashboard',
  setup() {
    const { formatDate, formatDateTime, getStatusTranslation } = useLanguage()
    const auth = useAuth()
    return {
      auth,
      formatDate,
      formatDateTime,
      getStatusTranslation
    }
  },
  data() {
    return {
      doctorData: null,
      doctorProfile: null,
      activeTab: 'today',
      allAppointments: [],
      loadError: '',
      showPatientModal: false,
      selectedPatient: null,
      profileData: {
        name: '',
        specialty: '',
        phone: '',
        email: '',
        address: ''
      }
    }
  },
  computed: {
    todayAppointments() {
      // "today" in Egypt, the same day the server uses to decide whether a visit can be recorded
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date())
      return this.allAppointments.filter(apt => apt.date === today)
        .sort((a, b) => a.time.localeCompare(b.time))
    },
    upcomingAppointments() {
      const today = new Date()
      return this.allAppointments.filter(apt => {
        const appointmentDate = new Date(apt.date)
        return appointmentDate > today && apt.status === 'مؤكد'
      }).sort((a, b) => new Date(a.date) - new Date(b.date))
    },
    totalPatients() {
      const uniquePatients = new Set(this.allAppointments.map(apt => apt.email))
      return uniquePatients.size
    }
  },
  mounted() {
    this.checkAuth()
    this.loadData()
  },
  methods: {
    checkAuth() {
      // The router guard already blocks non-doctors; this is a safety net.
      const user = this.auth.state.user
      if (!user || user.role !== 'doctor') {
        this.$router.push('/login')
        return
      }
      this.doctorData = { ...user }
      this.profileData = {
        name: user.name || '',
        specialty: user.specialty || '',
        phone: user.phone || '',
        email: user.email || '',
        address: user.address || ''
      }
    },
    errorText(error) {
      const key = `doctorDashboard.errors.${error.code}`
      const common = `auth.errors.${error.code}`
      return this.$te(key) ? this.$t(key) : this.$te(common) ? this.$t(common) : this.$t('auth.errors.REQUEST_FAILED')
    },
    async loadData() {
      // The server returns only THIS doctor's appointments
      this.loadError = ''
      try {
        this.allAppointments = await getDoctorAppointments()
      } catch (error) {
        this.loadError = this.errorText(error)
      }
      try {
        this.doctorProfile = await getMyDoctorProfile()
      } catch (error) {
        this.loadError = this.loadError
        ? `${this.loadError} | ${this.errorText(error)}`
        : this.errorText(error)
      }
    },
    async setStatus(appointment, status) {
      try {
        await updateAppointmentStatus(appointment.id, status)
      } catch (error) {
        alert(this.errorText(error))
      }
      await this.loadData()
    },
    logout() {
      this.auth.logout()
      this.$router.push('/')
    },
    viewPatientDetails(appointment) {
      this.selectedPatient = appointment
      this.showPatientModal = true
    },
    closePatientModal() {
      this.showPatientModal = false
      this.selectedPatient = null
    },
    /** Opens the medical record of a completed visit, or the form that creates it. */
    recordLink(appointment) {
      return appointment.recordId
        ? `/records/${appointment.recordId}`
        : { path: '/records/new', query: { appointmentId: appointment.id } }
    },
    markComplete(appointment) {
      return this.setStatus(appointment, 'مكتمل')
    },
    markNoShow(appointment) {
      return this.setStatus(appointment, 'لم يحضر')
    },
    async updateProfile() {
      try {
        const updated = await this.auth.updateUser(this.profileData)
        this.doctorData = { ...updated }
        alert(this.$t('doctorDashboard.profileUpdated'))
      } catch (error) {
        alert(this.errorText(error))
      }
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

.appointment-item {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 10px;
  padding: 1rem;
  margin-bottom: 0.5rem;
  border-left: 4px solid #667eea;
}

.dark-mode .appointment-item {
  background: rgba(52, 73, 94, 0.3);
}

.time-badge {
  background: linear-gradient(45deg, #667eea, #764ba2);
  color: white;
  padding: 0.5rem 1rem;
  border-radius: 20px;
  font-weight: 600;
  text-align: center;
}

.status-badge {
  padding: 0.3rem 0.8rem;
  border-radius: 15px;
  font-size: 0.8rem;
  font-weight: 600;
}

.status-مؤكد {
  background: #28a745;
  color: white;
}

.status-مكتمل {
  background: #6c757d;
  color: white;
}

.status-ملغي {
  background: #dc3545;
  color: white;
}

.status-لم_يحضر {
  background: #fd7e14;
  color: white;
}

/*.nav-tabs .nav-link {
  color: #667eea;
  border: none;
  background: transparent;
}

.nav-tabs .nav-link.active {
  background: linear-gradient(45deg, #667eea, #764ba2);
  color: white;
  border: none;
}

.patient-info h6 {
  color: #333;
  font-weight: 600;
}

.dark-mode .patient-info h6 {
  color: #ecf0f1;
}*/

/* Patient Details Modal */
.patient-details-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin-bottom: 0;
}

.patient-details-table td {
  padding: 10px 8px;
  vertical-align: middle;
  line-height: 1.6;
  white-space: normal;
  overflow-wrap: anywhere;
}

.patient-details-table td:first-child {
  width: 45%;
  white-space: nowrap;
}

.patient-details-table td:last-child {
  width: 70%;
  font-weight: 500;
}

.modal-body h6 {
  line-height: 1.5;
  margin-bottom: 12px;
  font-weight: 700;
}

.modal-body .row {
  row-gap: 20px;
}

@media (max-width: 576px) {
  .patient-details-table td {
    padding: 8px 4px;
    font-size: 14px;
    line-height: 1.6;
  }
}

/* Fix Dashboard Text Colors */

.doctor-dashboard .nav-tabs .nav-link {
  color: #343a40 !important;
  background: transparent !important;
  border: none !important;
}

.doctor-dashboard .nav-tabs .nav-link.active {
  color: #fff !important;
  background: linear-gradient(45deg, #667eea, #764ba2) !important;
}

/* Dark Mode */
:global(.dark-mode) .doctor-dashboard .nav-tabs .nav-link {
  color: #ecf0f1 !important;
  background: transparent !important;
}

:global(.dark-mode) .doctor-dashboard .nav-tabs .nav-link.active {
  color: #fff !important;
  background: linear-gradient(45deg, #667eea, #764ba2) !important;
}

/* Dark Mode Text */
:global(.dark-mode) .doctor-dashboard .text-muted {
  color: #adb5bd !important;
}

:global(.dark-mode) .doctor-dashboard h5,
:global(.dark-mode) .doctor-dashboard h6,
:global(.dark-mode) .doctor-dashboard p {
  color: #ecf0f1 !important;
}

</style>