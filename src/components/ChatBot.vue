<template>
  <div v-if="visible" class="chatbot">
    <!-- Floating button -->
    <button v-if="!open" class="chat-fab" :aria-label="$t('chat.open')" @click="open = true">
      <i class="fas fa-comment-medical"></i>
    </button>

    <!-- Chat panel -->
    <section v-else class="chat-panel" role="dialog" :aria-label="$t('chat.title')">
      <header class="chat-header">
        <div>
          <strong><i class="fas fa-robot me-2"></i>{{ $t('chat.title') }}</strong>
          <small class="d-block opacity-75">{{ $t('chat.subtitle') }}</small>
        </div>
        <div class="d-flex gap-2">
          <button class="icon-btn" :title="$t('chat.clear')" @click="reset"><i class="fas fa-rotate-right"></i></button>
          <button class="icon-btn" :title="$t('chat.close')" @click="open = false"><i class="fas fa-times"></i></button>
        </div>
      </header>

      <div class="chat-body" ref="body">
        <div v-for="(m, i) in messages" :key="i" class="msg" :class="m.role">
          <!-- plain text only (never v-html): the AI answer is untrusted content -->
          <div class="bubble" :class="{ error: m.error, emergency: m.emergency }">
            <i v-if="m.emergency" class="fas fa-triangle-exclamation me-1"></i>{{ m.content }}
            <button v-if="m.error" class="btn btn-sm btn-light ms-2" @click="retry">{{ $t('chat.retry') }}</button>
          </div>

          <div v-if="m.emergency" class="emergency-note">{{ $t('chat.emergencyNote') }}</div>

          <div v-if="m.doctors && m.doctors.length" class="doc-list">
            <div v-for="d in m.doctors" :key="d.id" class="doc-card">
              <div class="flex-grow-1">
                <div class="fw-semibold">{{ docName(d) }}</div>
                <small class="text-muted d-block">{{ $t('specialties.' + d.specialty) }}<span v-if="docPlace(d)"> · {{ docPlace(d) }}</span></small>
                <small v-if="d.price" class="text-muted">{{ d.price }} {{ $t('chat.currency') }}</small>
              </div>
              <button class="btn btn-primary btn-sm" @click="book(d)">{{ $t('chat.book') }}</button>
            </div>
            <small v-if="!auth.isAuthenticated.value" class="text-muted">{{ $t('chat.loginHint') }}</small>
          </div>
        </div>

        <div v-if="loading" class="msg assistant">
          <div class="bubble typing"><span></span><span></span><span></span></div>
        </div>
      </div>

      <!-- Quick questions (only before the first user message) -->
      <div v-if="showQuick" class="quick">
        <button v-for="q in quick" :key="q" class="chip" @click="send(q)">{{ q }}</button>
      </div>

      <div class="chat-disclaimer">
        <i class="fas fa-circle-info me-1"></i>{{ $t('chat.disclaimer') }}
      </div>

      <form class="chat-input" @submit.prevent="send()">
        <input
          type="text"
          class="form-control"
          v-model="input"
          maxlength="500"
          :placeholder="$t('chat.placeholder')"
          :disabled="loading"
          autocomplete="off"
        >
        <button class="btn btn-primary" type="submit" :disabled="loading || !input.trim()" :aria-label="$t('chat.send')">
          <i class="fas fa-paper-plane"></i>
        </button>
      </form>
    </section>
  </div>
</template>

<script>
import { useAuth } from '@/stores/auth'
import { sendMessage } from '@/services/chatService'

const MAX_HISTORY = 10 // messages sent to the server each time

export default {
  name: 'ChatBot',
  setup() {
    const auth = useAuth()
    return { auth }
  },
  data() {
    return {
      open: false,
      input: '',
      loading: false,
      messages: []
    }
  },
  computed: {
    // The bot is for visitors and patients; doctors and admins have their own dashboards
    visible() {
      return !this.auth.isDoctor.value && !this.auth.isAdmin.value
    },
    quick() {
      return [this.$t('chat.quick.book'), this.$t('chat.quick.headache'), this.$t('chat.quick.how'), this.$t('chat.quick.tips')]
    },
    showQuick() {
      return !this.messages.some((m) => m.role === 'user') && !this.loading
    }
  },
  watch: {
    open(v) {
      if (v) this.$nextTick(this.scrollDown)
    },
    // keep the greeting in the current language until the conversation starts
    '$i18n.locale'() {
      if (!this.messages.some((m) => m.role === 'user')) this.reset()
    }
  },
  created() {
    this.reset()
  },
  methods: {
    reset() {
      this.loading = false
      this.messages = [{ role: 'assistant', content: this.$t('chat.greeting'), local: true }]
    },
    docName(d) {
      return this.$i18n.locale === 'ar' ? d.name : d.nameEn || d.name
    },
    docPlace(d) {
      return this.$i18n.locale === 'ar' ? d.location : d.locationEn || d.location
    },
    scrollDown() {
      const el = this.$refs.body
      if (el) el.scrollTop = el.scrollHeight
    },
    history() {
      return this.messages
        .filter((m) => !m.local && !m.error)
        .slice(-MAX_HISTORY)
        .map((m) => ({ role: m.role, content: m.content }))
    },

    async send(text) {
      const content = (text ?? this.input).trim()
      if (!content || this.loading) return
      this.input = ''
      this.messages.push({ role: 'user', content })
      await this.ask()
    },

    async ask() {
      this.loading = true
      this.$nextTick(this.scrollDown)
      try {
        const res = await sendMessage({ messages: this.history(), locale: this.$i18n.locale })
        this.messages.push({
          role: 'assistant',
          content: res.replyKey ? this.$t(res.replyKey, res.params || {}) : res.reply,
          doctors: res.doctors,
          emergency: res.emergency
        })
      } catch (error) {
        const key = `chat.errors.${error.code}`
        this.messages.push({
          role: 'assistant',
          content: this.$te(key) ? this.$t(key) : this.$t('chat.errors.CHAT_UNAVAILABLE'),
          error: error.code !== 'RATE_LIMITED' // rate limit: no retry button
        })
      } finally {
        this.loading = false
        this.$nextTick(this.scrollDown)
      }
    },

    async retry() {
      // remove the error bubble and ask again with the same history
      this.messages = this.messages.filter((m) => !m.error)
      await this.ask()
    },

    book(d) {
      this.open = false
      // visitors are sent to /login by the router guard and come back to this page afterwards
      this.$router.push({ name: 'BookAppointment', params: { doctorId: String(d.id) } })
    }
  }
}
</script>

<style scoped>
.chatbot {
  position: fixed;
  inset-inline-end: 1rem;
  bottom: 1rem;
  z-index: 1050;
}
.chat-fab {
  width: 58px;
  height: 58px;
  border: 0;
  border-radius: 50%;
  color: #fff;
  font-size: 1.5rem;
  background: linear-gradient(135deg, #667eea, #764ba2);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
  cursor: pointer;
}
.chat-panel {
  width: min(380px, calc(100vw - 2rem));
  height: min(560px, 78vh);
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #2c3e50;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.35);
}
.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  color: #fff;
  background: linear-gradient(135deg, #667eea, #764ba2);
}
.icon-btn {
  border: 0;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
}
.chat-body {
  flex: 1;
  overflow-y: auto;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.msg {
  display: flex;
  flex-direction: column;
  max-width: 88%;
}
.msg.user { align-self: flex-end; }
.msg.assistant { align-self: flex-start; }
.bubble {
  padding: 0.55rem 0.8rem;
  border-radius: 14px;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.5;
  font-size: 0.92rem;
}
.user .bubble { background: #667eea; color: #fff; }
.assistant .bubble { background: #eef0f6; color: #2c3e50; }
.bubble.error { background: #fdecea; color: #b42318; }
.bubble.emergency { background: #fff1f0; color: #b42318; border: 1px solid #f5a8a3; }
.emergency-note { font-size: 0.8rem; color: #b42318; margin-top: 0.25rem; }
.doc-list { display: flex; flex-direction: column; gap: 0.4rem; margin-top: 0.4rem; }
.doc-card {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.6rem;
  border: 1px solid #d9dcea;
  border-radius: 12px;
  background: #fff;
}
.typing { display: flex; gap: 4px; padding: 0.75rem 0.9rem; }
.typing span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #8a90a8;
  animation: blink 1.2s infinite;
}
.typing span:nth-child(2) { animation-delay: 0.2s; }
.typing span:nth-child(3) { animation-delay: 0.4s; }
@keyframes blink {
  0%, 80%, 100% { opacity: 0.25; }
  40% { opacity: 1; }
}
.quick { display: flex; flex-wrap: wrap; gap: 0.4rem; padding: 0 0.75rem 0.5rem; }
.chip {
  border: 1px solid #667eea;
  color: #667eea;
  background: transparent;
  border-radius: 999px;
  padding: 0.25rem 0.7rem;
  font-size: 0.82rem;
  cursor: pointer;
}
.chip:hover { background: #667eea; color: #fff; }
.chat-disclaimer {
  padding: 0.3rem 0.75rem;
  font-size: 0.72rem;
  color: #6c757d;
  border-top: 1px solid #e5e7ef;
}
.chat-input { display: flex; gap: 0.5rem; padding: 0.6rem 0.75rem; border-top: 1px solid #e5e7ef; }

/* dark mode (the app root gets the .dark-mode class) */
.dark-mode .chat-panel { background: #2c3e50; color: #ecf0f1; }
.dark-mode .assistant .bubble { background: #3d566e; color: #ecf0f1; }
.dark-mode .doc-card { background: #34495e; border-color: #4b6584; }
.dark-mode .doc-card .text-muted,
.dark-mode .chat-disclaimer { color: #aab7c4 !important; }
.dark-mode .chat-disclaimer,
.dark-mode .chat-input { border-color: #4b6584; }
.dark-mode .bubble.error { background: #5c2b29; color: #ffb4ab; }
.dark-mode .bubble.emergency { background: #5c2b29; color: #ffb4ab; border-color: #8a3b36; }
.dark-mode .emergency-note { color: #ffb4ab; }
</style>