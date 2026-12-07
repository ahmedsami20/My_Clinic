<template>
  <div class="container py-4">
    <router-link to="/records" class="text-white text-decoration-none d-inline-block mb-3">
      <i class="fas fa-arrow-right me-1 back-arrow"></i>{{ $t('records.backToList') }}
    </router-link>

    <div v-if="loading" class="text-center text-white py-5"><i class="fas fa-spinner fa-spin fa-2x"></i></div>
    <div v-else-if="loadError" class="alert alert-danger">{{ loadError }}</div>

    <template v-else-if="record">
      <div v-if="notice" class="alert alert-success alert-dismissible">
        {{ notice }}<button type="button" class="btn-close" @click="notice = ''"></button>
      </div>
      <div v-if="pageError" class="alert alert-danger alert-dismissible">
        {{ pageError }}<button type="button" class="btn-close" @click="pageError = ''"></button>
      </div>

      <!-- header -->
      <div class="card doctor-card mb-4">
        <div class="card-body">
          <div class="d-flex justify-content-between flex-wrap gap-2">
            <div>
              <h3 class="mb-1"><i class="fas fa-notes-medical me-2 text-primary"></i>{{ $t('records.title') }}</h3>
              <div><strong>{{ $t('records.patient') }}:</strong> {{ record.patientName }}</div>
              <div><strong>{{ $t('records.doctor') }}:</strong> {{ record.doctorName }} <small class="text-muted">· {{ $t('specialties.' + record.doctorSpecialty) }}</small></div>
              <div class="small text-muted mt-1">
                <i class="far fa-clock me-1"></i>{{ $t('records.createdAt') }}: {{ stamp(record.createdAt) }}
                <span v-if="edited(record.createdAt, record.updatedAt)"> · {{ $t('records.updatedAt') }}: {{ stamp(record.updatedAt) }}</span>
              </div>
            </div>
            <div class="text-end">
              <select v-if="canEdit" :value="record.status" class="form-select form-select-sm mb-2" :disabled="busy" @change="changeStatus($event.target.value)">
                <option v-for="s in statuses" :key="s" :value="s">{{ $t('records.statuses.' + s) }}</option>
              </select>
              <span v-else class="badge" :class="statusClass(record.status)">{{ $t('records.statuses.' + record.status) }}</span>
              <div v-if="canEdit"><button class="btn btn-outline-danger btn-sm" @click="confirm = { type: 'record' }"><i class="fas fa-trash me-1"></i>{{ $t('records.deleteRecord') }}</button></div>
            </div>
          </div>
          <p class="small text-muted mt-3 mb-0"><i class="fas fa-lock me-1"></i>{{ canEdit ? $t('records.privateNoticeDoctor') : $t('records.privateNotice') }}</p>
        </div>
      </div>

      <!-- summary: blood type, chronic diseases, diagnosis -->
      <div class="card doctor-card mb-4">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <h5 class="mb-0">{{ $t('records.summary') }}</h5>
            <button v-if="canEdit && !editing" class="btn btn-outline-primary btn-sm" @click="startEdit"><i class="fas fa-edit me-1"></i>{{ $t('common.edit') }}</button>
          </div>

          <template v-if="!editing">
            <p class="mb-2"><strong>{{ $t('records.bloodType') }}:</strong>
              <span class="badge bg-danger ms-1"><i class="fas fa-tint me-1"></i>{{ bloodLabel(record.bloodType) }}</span></p>
            <p class="mb-2"><strong>{{ $t('records.chronic') }}:</strong>
              <span v-if="!record.chronicDiseases.length" class="text-muted ms-1">{{ $t('records.none') }}</span>
              <span v-for="d in record.chronicDiseases" :key="d" class="badge bg-info text-dark ms-1">{{ d }}</span></p>
            <p class="mb-0 text-break" style="white-space: pre-wrap;"><strong>{{ $t('records.diagnosis') }}:</strong> {{ record.diagnosis }}</p>
          </template>

          <form v-else novalidate @submit.prevent="saveSummary">
            <div class="mb-3">
              <label class="form-label">{{ $t('records.diagnosis') }} *</label>
              <textarea v-model="draft.diagnosis" class="form-control" rows="3" maxlength="1000" :class="{ 'is-invalid': draftError }"></textarea>
              <div class="invalid-feedback">{{ draftError }}</div>
            </div>
            <div class="row">
              <div class="col-md-4 mb-3">
                <label class="form-label">{{ $t('records.bloodType') }}</label>
                <select v-model="draft.bloodType" class="form-select">
                  <option v-for="b in bloodTypes" :key="b" :value="b">{{ bloodLabel(b) }}</option>
                </select>
              </div>
              <div class="col-md-8 mb-3">
                <label class="form-label">{{ $t('records.chronic') }}</label>
                <TagInput v-model="draft.chronicDiseases" :placeholder="$t('records.chronicPlaceholder')" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-sm me-2" :disabled="busy">{{ $t('common.save') }}</button>
            <button type="button" class="btn btn-secondary btn-sm" @click="editing = false">{{ $t('common.cancel') }}</button>
          </form>
        </div>
      </div>

      <!-- visits and follow-ups -->
      <div class="card doctor-card mb-4">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h5 class="mb-0">{{ $t('records.visits') }} <span class="badge bg-secondary">{{ record.entries.length }}</span></h5>
            <div v-if="canEdit" class="d-flex gap-2">
              <button class="btn btn-primary btn-sm" @click="openFollowUp"><i class="fas fa-plus me-1"></i>{{ $t('records.addFollowUp') }}</button>
              <button class="btn btn-outline-primary btn-sm" @click="openUpload(null)"><i class="fas fa-upload me-1"></i>{{ $t('records.uploadFile') }}</button>
            </div>
          </div>

          <!-- add a follow-up -->
          <form v-if="followUp.open" class="border rounded p-3 mb-3" novalidate @submit.prevent="saveFollowUp">
            <div class="mb-2">
              <label class="form-label">{{ $t('records.visitNote') }} *</label>
              <textarea v-model="followUp.note" class="form-control" rows="3" maxlength="2000" :class="{ 'is-invalid': followUp.error }"></textarea>
              <div class="invalid-feedback">{{ followUp.error }}</div>
            </div>
            <div class="row">
              <div v-if="followUp.appointments.length" class="col-md-7 mb-2">
                <label class="form-label">{{ $t('records.linkAppointment') }}</label>
                <select v-model="followUp.appointmentId" class="form-select">
                  <option value="">{{ $t('records.noAppointment') }}</option>
                  <option v-for="a in followUp.appointments" :key="a.id" :value="a.id">{{ formatVisit(a.date, a.time, $i18n.locale) }}</option>
                </select>
              </div>
              <div v-if="!followUp.appointmentId" class="col-md-5 mb-2">
                <label class="form-label">{{ $t('records.visitDate') }}</label>
                <input v-model="followUp.visitDate" type="date" class="form-control" :max="today">
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-sm me-2" :disabled="busy">{{ $t('common.save') }}</button>
            <button type="button" class="btn btn-secondary btn-sm" @click="followUp.open = false">{{ $t('common.cancel') }}</button>
          </form>

          <!-- upload a file -->
          <form v-if="upload.open" class="border rounded p-3 mb-3" novalidate @submit.prevent="saveUpload">
            <h6>{{ $t('records.uploadFile') }}</h6>
            <div class="row">
              <div class="col-md-4 mb-2">
                <label class="form-label">{{ $t('records.category') }} *</label>
                <select v-model="upload.category" class="form-select">
                  <option v-for="c in categories" :key="c" :value="c">{{ $t('records.categories.' + c) }}</option>
                </select>
              </div>
              <div class="col-md-8 mb-2">
                <label class="form-label">{{ $t('records.file.choose') }} * <small class="text-muted">({{ $t('records.file.allowed', { mb: maxMb }) }})</small></label>
                <input ref="fileInput" type="file" class="form-control" :accept="accept" :class="{ 'is-invalid': upload.error }" @change="onPick">
                <div class="invalid-feedback">{{ upload.error }}</div>
              </div>
            </div>
            <div class="row">
              <div class="col-md-7 mb-2">
                <label class="form-label">{{ $t('records.description') }}</label>
                <input v-model="upload.description" class="form-control" maxlength="200">
              </div>
              <div class="col-md-5 mb-2">
                <label class="form-label">{{ $t('records.attachTo') }}</label>
                <select v-model="upload.entryId" class="form-select">
                  <option value="">{{ $t('records.general') }}</option>
                  <option v-for="e in sortedEntries" :key="e.id" :value="e.id">{{ formatVisit(e.visitDate, e.visitTime, $i18n.locale) }}</option>
                </select>
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-sm me-2" :disabled="busy">
              <i :class="busy ? 'fas fa-spinner fa-spin' : 'fas fa-upload'" class="me-1"></i>{{ $t('records.file.upload') }}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" :disabled="busy" @click="upload.open = false">{{ $t('common.cancel') }}</button>
          </form>

          <!-- the timeline, newest first -->
          <div v-for="e in sortedEntries" :key="e.id" class="entry mb-3">
            <div class="d-flex justify-content-between flex-wrap gap-2">
              <div>
                <strong><i class="far fa-calendar me-1"></i>{{ formatVisit(e.visitDate, e.visitTime, $i18n.locale) }}</strong>
                <span v-if="isFirst(e)" class="badge bg-primary ms-2">{{ $t('records.firstVisit') }}</span>
                <span v-else class="badge bg-warning text-dark ms-2">{{ $t('records.followUp') }}</span>
              </div>
              <div v-if="canEdit" class="d-flex gap-1">
                <button class="btn btn-outline-primary btn-sm" :title="$t('records.uploadFile')" @click="openUpload(e.id)"><i class="fas fa-paperclip"></i></button>
                <button class="btn btn-outline-secondary btn-sm" :title="$t('common.edit')" @click="startEntryEdit(e)"><i class="fas fa-edit"></i></button>
                <button class="btn btn-outline-danger btn-sm" :disabled="isFirst(e)" :title="isFirst(e) ? $t('records.firstVisitHint') : $t('common.delete')" @click="confirm = { type: 'entry', target: e }"><i class="fas fa-trash"></i></button>
              </div>
            </div>

            <div v-if="entryEdit.id === e.id" class="mt-2">
              <textarea v-model="entryEdit.note" class="form-control mb-2" rows="3" maxlength="2000"></textarea>
              <div v-if="!e.appointmentId" class="mb-2">
                <label class="form-label small">{{ $t('records.visitDate') }}</label>
                <input v-model="entryEdit.visitDate" type="date" class="form-control form-control-sm" style="max-width: 200px;" :max="today">
              </div>
              <button class="btn btn-primary btn-sm me-2" :disabled="busy" @click="saveEntryEdit">{{ $t('common.save') }}</button>
              <button class="btn btn-secondary btn-sm" @click="entryEdit.id = ''">{{ $t('common.cancel') }}</button>
            </div>
            <p v-else-if="e.note" class="mt-2 mb-1 text-break" style="white-space: pre-wrap;">{{ e.note }}</p>
            <p v-else class="mt-2 mb-1 text-muted">{{ $t('records.noNote') }}</p>

            <div class="small text-muted">
              <i class="far fa-clock me-1"></i>{{ $t('records.writtenAt') }}: {{ stamp(e.createdAt) }}
              <span v-if="edited(e.createdAt, e.updatedAt)"> · {{ $t('records.updatedAt') }}: {{ stamp(e.updatedAt) }}</span>
            </div>

            <div v-if="filesOf(e.id).length" class="row g-2 mt-1">
              <div v-for="f in filesOf(e.id)" :key="f.id" class="col-lg-6">
                <RecordFileCard :record-id="record.id" :file="f" :can-edit="canEdit" @edit="startFileEdit" @delete="confirm = { type: 'file', target: $event }" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- files that belong to no particular visit -->
      <div v-if="looseFiles.length" class="card doctor-card mb-4">
        <div class="card-body">
          <h5>{{ $t('records.generalFiles') }} <span class="badge bg-secondary">{{ looseFiles.length }}</span></h5>
          <div class="row g-2">
            <div v-for="f in looseFiles" :key="f.id" class="col-lg-6">
              <RecordFileCard :record-id="record.id" :file="f" :can-edit="canEdit" @edit="startFileEdit" @delete="confirm = { type: 'file', target: $event }" />
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- edit a file's details -->
    <template v-if="fileEdit.file">
      <div class="modal fade show" style="display: block;" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title text-break">{{ fileEdit.file.originalName }}</h5>
              <button type="button" class="btn-close" @click="fileEdit.file = null"></button>
            </div>
            <div class="modal-body">
              <div class="mb-2">
                <label class="form-label">{{ $t('records.category') }}</label>
                <select v-model="fileEdit.category" class="form-select">
                  <option v-for="c in categories" :key="c" :value="c">{{ $t('records.categories.' + c) }}</option>
                </select>
              </div>
              <div class="mb-2">
                <label class="form-label">{{ $t('records.description') }}</label>
                <input v-model="fileEdit.description" class="form-control" maxlength="200">
              </div>
              <div>
                <label class="form-label">{{ $t('records.attachTo') }}</label>
                <select v-model="fileEdit.entryId" class="form-select">
                  <option value="">{{ $t('records.general') }}</option>
                  <option v-for="e in sortedEntries" :key="e.id" :value="e.id">{{ formatVisit(e.visitDate, e.visitTime, $i18n.locale) }}</option>
                </select>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" @click="fileEdit.file = null">{{ $t('common.cancel') }}</button>
              <button class="btn btn-primary" :disabled="busy" @click="saveFileEdit">{{ $t('common.save') }}</button>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </template>

    <!-- confirm a deletion -->
    <template v-if="confirm">
      <div class="modal fade show" style="display: block;" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">{{ $t('records.confirmTitle') }}</h5>
              <button type="button" class="btn-close" @click="confirm = null"></button>
            </div>
            <div class="modal-body">
              <p class="mb-0">{{ $t('records.confirm.' + confirm.type) }}</p>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" @click="confirm = null">{{ $t('common.cancel') }}</button>
              <button class="btn btn-danger" :disabled="busy" @click="runConfirmed">
                <i v-if="busy" class="fas fa-spinner fa-spin me-2"></i>{{ $t('common.delete') }}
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
import TagInput from '@/components/TagInput.vue'
import RecordFileCard from '@/components/RecordFileCard.vue'
import { getDoctorAppointments } from '@/services/appointmentsService'
import {
  getRecord, updateRecord, deleteRecord, addEntry, updateEntry, deleteEntry,
  uploadFile, updateFile, deleteFile, checkFile,
  BLOOD_TYPES, FILE_CATEGORIES, RECORD_STATUSES, MAX_FILE_MB, ACCEPT
} from '@/services/recordsService'
import { formatStamp, formatVisit, wasEdited } from '@/utils/datetime'

const todayCairo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date())
const emptyUpload = () => ({ open: false, category: 'prescription', description: '', entryId: '', file: null, error: '' })

export default {
  name: 'MedicalRecord',
  components: { TagInput, RecordFileCard },
  setup() {
    const auth = useAuth()
    return {
      auth, formatVisit,
      bloodTypes: BLOOD_TYPES, categories: FILE_CATEGORIES, statuses: RECORD_STATUSES, maxMb: MAX_FILE_MB, accept: ACCEPT
    }
  },
  data() {
    return {
      record: null, loading: true, loadError: '', busy: false, notice: '', pageError: '',
      editing: false, draft: { diagnosis: '', bloodType: 'unknown', chronicDiseases: [] }, draftError: '',
      followUp: { open: false, note: '', appointmentId: '', visitDate: '', appointments: [], error: '' },
      entryEdit: { id: '', note: '', visitDate: '' },
      upload: emptyUpload(),
      fileEdit: { file: null, category: 'other', description: '', entryId: '' },
      confirm: null,
      today: todayCairo()
    }
  },
  computed: {
    canEdit() {
      return this.auth.isDoctor.value // the patient can read the record but never change it
    },
    sortedEntries() {
      return [...this.record.entries].sort((a, b) => `${b.visitDate} ${b.visitTime}${b.createdAt}`.localeCompare(`${a.visitDate} ${a.visitTime}${a.createdAt}`))
    },
    looseFiles() {
      return this.record.files.filter((f) => !f.entryId)
    }
  },
  mounted() {
    this.load()
  },
  methods: {
    errorText(e) {
      const key = `records.errors.${e.code}`
      const common = `auth.errors.${e.code}`
      return this.$te(key) ? this.$t(key) : this.$te(common) ? this.$t(common) : this.$t('auth.errors.REQUEST_FAILED')
    },
    stamp(iso) { return formatStamp(iso, this.$i18n.locale) },
    edited(a, b) { return wasEdited(a, b) },
    bloodLabel(type) { return type === 'unknown' ? this.$t('records.bloodUnknown') : type },
    statusClass(s) { return { open: 'bg-primary', follow_up: 'bg-warning text-dark', closed: 'bg-secondary' }[s] },
    isFirst(entry) { return !!entry.appointmentId && entry.appointmentId === this.record.appointmentId },
    filesOf(entryId) { return this.record.files.filter((f) => f.entryId === entryId) },

    async load() {
      try {
        this.record = await getRecord(this.$route.params.id)
      } catch (e) {
        this.loadError = e.code === 'NOT_FOUND' ? this.$t('records.errors.NOT_FOUND') : this.errorText(e)
      } finally {
        this.loading = false
      }
    },
    /** Runs a change; the server answers with the whole updated record. */
    async run(action, successKey) {
      this.busy = true
      this.pageError = ''
      try {
        const result = await action()
        if (result && result.entries) this.record = result
        if (successKey) this.notice = this.$t(successKey)
        return true
      } catch (e) {
        this.pageError = this.errorText(e)
        return false
      } finally {
        this.busy = false
      }
    },

    // ---- summary ----
    startEdit() {
      this.draft = { diagnosis: this.record.diagnosis, bloodType: this.record.bloodType, chronicDiseases: [...this.record.chronicDiseases] }
      this.draftError = ''
      this.editing = true
    },
    async saveSummary() {
      if (this.draft.diagnosis.trim().length < 3) return (this.draftError = this.$t('validation.required'))
      if (await this.run(() => updateRecord(this.record.id, this.draft), 'records.saved')) this.editing = false
    },
    changeStatus(status) {
      return this.run(() => updateRecord(this.record.id, { status }), 'records.saved')
    },

    // ---- follow-ups ----
    async openFollowUp() {
      this.followUp = { open: true, note: '', appointmentId: '', visitDate: '', appointments: [], error: '' }
      try {
        // completed visits of THIS patient that are not part of a record yet can be linked
        const all = await getDoctorAppointments()
        this.followUp.appointments = all.filter((a) => a.patientId === this.record.patientId && a.status === 'مكتمل' && !a.recordId)
      } catch { /* linking is optional */ }
    },
    async saveFollowUp() {
      if (!this.followUp.note.trim()) return (this.followUp.error = this.$t('validation.required'))
      const body = { note: this.followUp.note }
      if (this.followUp.appointmentId) body.appointmentId = this.followUp.appointmentId
      else if (this.followUp.visitDate) body.visitDate = this.followUp.visitDate
      if (await this.run(() => addEntry(this.record.id, body), 'records.saved')) this.followUp.open = false
    },
    startEntryEdit(e) {
      this.entryEdit = { id: e.id, note: e.note, visitDate: e.visitDate }
    },
    async saveEntryEdit() {
      const entry = this.record.entries.find((x) => x.id === this.entryEdit.id)
      const body = { note: this.entryEdit.note }
      if (!entry.appointmentId) body.visitDate = this.entryEdit.visitDate
      if (await this.run(() => updateEntry(this.record.id, entry.id, body), 'records.saved')) this.entryEdit.id = ''
    },

    // ---- files ----
    openUpload(entryId) {
      this.upload = { ...emptyUpload(), open: true, entryId: entryId || '' }
    },
    onPick(event) {
      const file = event.target.files[0] || null
      const problem = file ? checkFile(file) : null
      this.upload.file = problem ? null : file
      this.upload.error = problem ? this.$t(`records.file.errors.${problem}`, { mb: this.maxMb }) : ''
    },
    async saveUpload() {
      if (!this.upload.file) return (this.upload.error = this.$t('records.file.errors.noFile'))
      this.busy = true
      this.pageError = ''
      try {
        await uploadFile(this.record.id, { file: this.upload.file, category: this.upload.category, description: this.upload.description, entryId: this.upload.entryId })
        this.record = await getRecord(this.record.id) // the upload answers with the file only: reload the record
        this.notice = this.$t('records.file.uploaded')
        this.upload = emptyUpload()
      } catch (e) {
        this.upload.error = this.errorText(e)
      } finally {
        this.busy = false
      }
    },
    startFileEdit(file) {
      this.fileEdit = { file, category: file.category, description: file.description, entryId: file.entryId || '' }
    },
    async saveFileEdit() {
      const { file, category, description, entryId } = this.fileEdit
      if (await this.run(() => updateFile(this.record.id, file.id, { category, description, entryId }), 'records.saved')) this.fileEdit.file = null
    },

    // ---- deletions (after a confirmation) ----
    async runConfirmed() {
      const { type, target } = this.confirm
      let ok
      if (type === 'record') {
        ok = await this.run(() => deleteRecord(this.record.id))
        if (ok) return this.$router.push('/records')
      } else if (type === 'entry') {
        ok = await this.run(() => deleteEntry(this.record.id, target.id), 'records.deleted')
      } else {
        ok = await this.run(() => deleteFile(this.record.id, target.id), 'records.deleted')
      }
      this.confirm = null
    }
  }
}
</script>

<style scoped>
.entry {
  padding: 0.9rem;
  border: 1px solid rgba(102, 126, 234, 0.3);
  border-radius: 12px;
}
[dir='ltr'] .back-arrow {
  transform: scaleX(-1);
}
.dark-mode .entry {
  border-color: #4b6584;
}
.dark-mode .modal-content {
  background: #2c3e50;
  color: #ecf0f1;
}
</style>