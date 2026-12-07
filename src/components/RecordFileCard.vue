<template>
  <div class="file-card">
    <!-- image: thumbnail (fetched with the login token); PDF: icon -->
    <button v-if="isImage" type="button" class="thumb" :title="$t('records.file.view')" @click="viewer = true">
      <img v-if="url" :src="url" :alt="file.originalName">
      <i v-else-if="failed" class="fas fa-image-slash text-muted"></i>
      <i v-else class="fas fa-spinner fa-spin text-muted"></i>
    </button>
    <div v-else class="thumb pdf"><i class="fas fa-file-pdf"></i></div>

    <div class="info">
      <div class="fw-semibold text-break">{{ file.originalName }}</div>
      <div class="small">
        <span class="badge bg-secondary me-1">{{ $t('records.categories.' + file.category) }}</span>
        <span class="text-muted">{{ size }}</span>
      </div>
      <div v-if="file.description" class="small text-break">{{ file.description }}</div>
      <div class="small text-muted"><i class="far fa-clock me-1"></i>{{ stamp }}</div>

      <div class="mt-1 d-flex flex-wrap gap-1">
        <button type="button" class="btn btn-outline-primary btn-sm" :disabled="busy" @click="download">
          <i :class="busy ? 'fas fa-spinner fa-spin' : 'fas fa-download'" class="me-1"></i>{{ $t('records.file.download') }}
        </button>
        <template v-if="canEdit">
          <button type="button" class="btn btn-outline-secondary btn-sm" :title="$t('common.edit')" @click="$emit('edit', file)"><i class="fas fa-edit"></i></button>
          <button type="button" class="btn btn-outline-danger btn-sm" :title="$t('common.delete')" @click="$emit('delete', file)"><i class="fas fa-trash"></i></button>
        </template>
      </div>
      <div v-if="error" class="small text-danger mt-1">{{ error }}</div>
    </div>

    <!-- full-size view -->
    <template v-if="viewer && url">
      <div class="modal fade show" style="display: block;" tabindex="-1" @click.self="viewer = false">
        <div class="modal-dialog modal-xl modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h6 class="modal-title text-break">{{ file.originalName }}</h6>
              <button type="button" class="btn-close" @click="viewer = false"></button>
            </div>
            <div class="modal-body text-center"><img :src="url" :alt="file.originalName" class="img-fluid"></div>
          </div>
        </div>
      </div>
      <div class="modal-backdrop fade show"></div>
    </template>
  </div>
</template>

<script>
import { fetchFile } from '@/services/recordsService'
import { formatStamp, formatSize } from '@/utils/datetime'

export default {
  name: 'RecordFileCard',
  props: {
    recordId: { type: String, required: true },
    file: { type: Object, required: true },
    canEdit: { type: Boolean, default: false }
  },
  emits: ['edit', 'delete'],
  data() {
    return { url: '', failed: false, viewer: false, busy: false, error: '' }
  },
  computed: {
    isImage() {
      return this.file.mimeType.startsWith('image/')
    },
    size() {
      return formatSize(this.file.size)
    },
    stamp() {
      return formatStamp(this.file.createdAt, this.$i18n.locale)
    }
  },
  async mounted() {
    if (!this.isImage) return
    try {
      this.url = URL.createObjectURL(await fetchFile(this.recordId, this.file.id))
    } catch {
      this.failed = true
    }
  },
  beforeUnmount() {
    if (this.url) URL.revokeObjectURL(this.url) // free the memory held by the preview
  },
  methods: {
    async download() {
      this.busy = true
      this.error = ''
      try {
        const blob = await fetchFile(this.recordId, this.file.id, { download: true })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = this.file.originalName
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      } catch {
        this.error = this.$t('records.file.downloadFailed')
      } finally {
        this.busy = false
      }
    }
  }
}
</script>

<style scoped>
.file-card {
  display: flex;
  gap: 0.75rem;
  padding: 0.6rem;
  border: 1px solid rgba(102, 126, 234, 0.3);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.5);
}
.thumb {
  flex: 0 0 84px;
  height: 84px;
  border: 0;
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(102, 126, 234, 0.1);
  font-size: 1.6rem;
  padding: 0;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.thumb.pdf {
  color: #dc3545;
  font-size: 2.2rem;
}
.info {
  min-width: 0;
  flex: 1;
}
.dark-mode .file-card {
  background: rgba(52, 73, 94, 0.5);
  border-color: #4b6584;
}
.dark-mode .modal-content {
  background: #2c3e50;
  color: #ecf0f1;
}
</style>