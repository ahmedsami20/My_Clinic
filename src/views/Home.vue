<template>
  <div>
    <!-- Hero Section -->
    <section class="hero">
      <div class="container">
        <div class="fade-in-up">
          <h1>{{ $t('home.welcome') }}</h1>
          <p>{{ $t('home.subtitle') }}</p>

          <!-- Search: results appear right here while typing -->
          <div class="search-box mt-4 search-wrap" ref="searchWrap">
            <div class="input-group">
              <input
                type="text"
                class="form-control search-input"
                :placeholder="$t('home.searchPlaceholder')"
                v-model="searchQuery"
                autocomplete="off"
                @focus="panelOpen = true"
                @input="panelOpen = true"
                @keyup.enter="searchDoctors"
                @keyup.esc="panelOpen = false"
              >
              <button class="search-btn" :aria-label="$t('home.searchButton')" @click="searchDoctors">
                <i class="fas fa-search"></i>
              </button>
            </div>

            <div v-if="panelOpen && query" class="search-panel text-start" role="listbox">
              <div v-if="doctorsLoading" class="p-3 text-muted text-center">
                <i class="fas fa-spinner fa-spin me-2"></i>{{ $t('common.loading') }}
              </div>

              <template v-else>
                <!-- "all cardiology doctors" when the text is a specialty -->
                <button
                  v-for="s in specialtyShortcuts"
                  :key="s"
                  type="button"
                  class="panel-row shortcut"
                  @click="searchBySpecialty(s)"
                >
                  <i class="fas fa-stethoscope me-2"></i>
                  {{ $t('home.searchAllOf', { specialty: getSpecialtyName(s) }) }}
                </button>

                <button
                  v-for="d in topResults"
                  :key="d.id"
                  type="button"
                  class="panel-row"
                  role="option"
                  @click="openDoctor(d)"
                >
                  <img :src="d.image" :alt="localName(d)" class="panel-img">
                  <span class="flex-grow-1">
                    <span class="d-block fw-semibold">{{ localName(d) }}</span>
                    <span class="d-block small text-muted">{{ getSpecialtyName(d.specialty) }}</span>
                    <RatingStars :rating="d.rating" :count="d.ratingCount" />
                  </span>
                  <span class="small text-primary">{{ $t('doctors.bookAppointment') }}</span>
                </button>

                <div v-if="results.length === 0 && specialtyShortcuts.length === 0" class="p-3 text-muted text-center">
                  <i class="fas fa-search me-2"></i>{{ $t('home.searchNoResults') }}
                </div>

                <button v-if="results.length > topResults.length" type="button" class="panel-row more" @click="searchDoctors">
                  {{ $t('home.searchViewAll', { count: results.length }) }}
                </button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Features Section -->
    <section class="py-5">
      <div class="container">
        <div class="row g-4">
          <div class="col-md-4" v-for="feature in features" :key="feature.id">
            <div class="card doctor-card h-100 text-center">
              <div class="card-body">
                <div class="mb-3">
                  <i :class="feature.icon" style="font-size: 3rem; color: #667eea;"></i>
                </div>
                <h5 class="card-title">{{ $t(feature.titleKey) }}</h5>
                <p class="card-text">{{ $t(feature.descriptionKey) }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Popular Specialties (live counts of approved doctors) -->
    <section class="py-5">
      <div class="container">
        <h2 class="text-center text-white mb-5">{{ $t('home.popularSpecialties') }}</h2>
        <div class="row g-4">
          <div class="col-md-3 col-sm-6" v-for="specialty in popularSpecialties" :key="specialty.id">
            <div class="card doctor-card text-center h-100" role="button" @click="searchBySpecialty(specialty.name)">
              <div class="card-body">
                <i :class="specialty.icon" style="font-size: 2.5rem; color: #667eea;" class="mb-3"></i>
                <h6 class="card-title">{{ getSpecialtyName(specialty.name) }}</h6>
                <p class="text-muted small">{{ specialtyCount(specialty.name) }} {{ getDoctorText() }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Statistics (live) -->
    <section class="py-5">
      <div class="container">
        <div class="row text-center text-white">
          <div class="col-md-3 col-6 mb-4">
            <h3 class="display-4 fw-bold">{{ statValue('doctors') }}</h3>
            <p>{{ $t('home.stats.doctors') }}</p>
          </div>
          <div class="col-md-3 col-6 mb-4">
            <h3 class="display-4 fw-bold">{{ statValue('appointments') }}</h3>
            <p>{{ $t('home.stats.appointments') }}</p>
          </div>
          <div class="col-md-3 col-6 mb-4">
            <h3 class="display-4 fw-bold">{{ statValue('satisfiedPatients') }}</h3>
            <p>{{ $t('home.stats.patients') }}</p>
          </div>
          <div class="col-md-3 col-6 mb-4">
            <h3 class="display-4 fw-bold">{{ statValue('specialties') }}</h3>
            <p>{{ $t('home.stats.specialties') }}</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
import { useLanguage } from '@/composables/useLanguage'
import { getDoctors } from '@/services/doctorsService'
import { getStats } from '@/services/statsService'
import { doctorMatches, matchingSpecialties } from '@/utils/search'
import { specialties } from '@/data/doctors.js'
import RatingStars from '@/components/RatingStars.vue'

const REFRESH_MS = 30000 // the numbers are re-read every 30 seconds while the page is open

export default {
  name: 'Home',
  components: { RatingStars },
  setup() {
    const { t, formatNumber, getSpecialtyTranslation } = useLanguage()
    return { t, formatNumber, getSpecialtyTranslation }
  },
  data() {
    return {
      searchQuery: '',
      panelOpen: false,
      doctors: [],
      doctorsLoading: true,
      stats: null, // null until the first answer; then the numbers from the server
      timer: null,
      features: [
        { id: 1, icon: 'fas fa-clock', titleKey: 'home.features.quickBooking.title', descriptionKey: 'home.features.quickBooking.description' },
        { id: 2, icon: 'fas fa-user-md', titleKey: 'home.features.certifiedDoctors.title', descriptionKey: 'home.features.certifiedDoctors.description' },
        { id: 3, icon: 'fas fa-mobile-alt', titleKey: 'home.features.easyToUse.title', descriptionKey: 'home.features.easyToUse.description' }
      ],
      // only names and icons: the numbers come from the server
      popularSpecialties: [
        { id: 1, name: 'طب عام', icon: 'fas fa-stethoscope' },
        { id: 2, name: 'أطفال', icon: 'fas fa-baby' },
        { id: 3, name: 'أسنان', icon: 'fas fa-tooth' },
        { id: 4, name: 'جلدية', icon: 'fas fa-hand-paper' },
        { id: 5, name: 'عيون', icon: 'fas fa-eye' },
        { id: 6, name: 'قلب', icon: 'fas fa-heartbeat' },
        { id: 7, name: 'عظام', icon: 'fas fa-bone' },
        { id: 8, name: 'نساء وولادة', icon: 'fas fa-female' }
      ]
    }
  },
  computed: {
    query() {
      return this.searchQuery.trim()
    },
    // doctors matching the text, best rated first
    results() {
      if (!this.query) return []
      return this.doctors
        .filter((d) => doctorMatches(d, this.query))
        .sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount)
    },
    topResults() {
      return this.results.slice(0, 5)
    },
    specialtyShortcuts() {
      return this.query ? matchingSpecialties(this.query, specialties).slice(0, 2) : []
    }
  },
  mounted() {
    this.loadDoctors()
    this.loadStats()
    this.timer = setInterval(() => {
      if (!document.hidden) this.loadStats()
    }, REFRESH_MS)
    document.addEventListener('visibilitychange', this.onVisible)
    document.addEventListener('click', this.onOutsideClick)
  },
  beforeUnmount() {
    clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.onVisible)
    document.removeEventListener('click', this.onOutsideClick)
  },
  methods: {
    async loadDoctors() {
      try {
        this.doctors = await getDoctors()
      } catch {
        this.doctors = []
      } finally {
        this.doctorsLoading = false
      }
    },
    async loadStats() {
      try {
        this.stats = await getStats()
      } catch {
        /* keep the last numbers (or the dashes) if the server cannot be reached */
      }
    },
    onVisible() {
      if (!document.hidden) this.loadStats() // coming back to the tab: refresh at once
    },
    onOutsideClick(event) {
      if (this.$refs.searchWrap && !this.$refs.searchWrap.contains(event.target)) this.panelOpen = false
    },

    statValue(key) {
      return this.stats ? this.formatNumber(this.stats[key]) : '—'
    },
    specialtyCount(name) {
      return this.stats ? this.formatNumber(this.stats.bySpecialty?.[name] ?? 0) : '—'
    },

    localName(d) {
      return this.$i18n.locale === 'ar' ? d.name : d.nameEn || d.name
    },
    getSpecialtyName(specialtyKey) {
      return this.getSpecialtyTranslation(specialtyKey)
    },
    getDoctorText() {
      return this.$i18n.locale === 'ar' ? 'طبيب' : 'doctor'
    },

    // Enter / magnifier: the full results page, with the same text already applied
    searchDoctors() {
      if (!this.query) return
      this.panelOpen = false
      this.$router.push({ path: '/doctors', query: { search: this.query } })
    },
    searchBySpecialty(specialty) {
      this.panelOpen = false
      this.$router.push({ path: '/doctors', query: { specialty } })
    },
    // a doctor from the quick results: straight to booking (visitors are sent to login first)
    openDoctor(d) {
      this.panelOpen = false
      this.$router.push({ name: 'BookAppointment', params: { doctorId: String(d.id) } })
    }
  }
}
</script>

<style scoped>
.search-wrap {
  position: relative;
}
.search-panel {
  position: absolute;
  inset-inline: 0;
  top: calc(100% + 6px);
  z-index: 20;
  max-height: 420px;
  overflow-y: auto;
  background: #fff;
  color: #2c3e50;
  border-radius: 14px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
}
.panel-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.6rem 0.9rem;
  border: 0;
  border-bottom: 1px solid #eef0f6;
  background: transparent;
  color: inherit;
  text-align: start;
  cursor: pointer;
}
.panel-row:hover,
.panel-row:focus {
  background: #f1f3fb;
}
.panel-row.shortcut {
  color: #667eea;
  font-weight: 600;
}
.panel-row.more {
  justify-content: center;
  color: #667eea;
  font-weight: 600;
  border-bottom: 0;
}
.panel-img {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
}
.dark-mode .search-panel {
  background: #2c3e50;
  color: #ecf0f1;
}
.dark-mode .panel-row {
  border-bottom-color: #4b6584;
}
.dark-mode .panel-row:hover,
.dark-mode .panel-row:focus {
  background: #34495e;
}
.dark-mode .search-panel .text-muted {
  color: #aab7c4 !important;
}
</style>