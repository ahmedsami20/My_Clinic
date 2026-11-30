<template>
  <div id="app" 
       :class="{ 'dark-mode': isDarkMode, 'light-mode': !isDarkMode }"
       :dir="$i18n.locale === 'ar' ? 'rtl' : 'ltr'"
  >
    <Header 
      :isDarkMode="isDarkMode" 
      :currentLanguage="$i18n.locale"
      @toggle-theme="toggleTheme"
      @toggle-language="toggleLanguage"
      :currentRoute="$route.name"
    />
    <main class="main-content">
      <router-view :key="$route.fullPath"></router-view>
    </main>
    <Footer />
    <ChatBot />
  </div>
</template>

<script>
import Header from './components/Header.vue'
import Footer from './components/Footer.vue'
import ChatBot from './components/ChatBot.vue'

export default {
  name: 'App',
  components: {
    Header,
    Footer,
    ChatBot
  },
  data() {
    return {
      isDarkMode: false
    }
  },
  mounted() {
    // Load theme preference
    this.isDarkMode = localStorage.getItem('darkMode') === 'true'
    
    // Load language preference and update HTML attributes
    const savedLanguage = localStorage.getItem('language') || 'ar'
    this.$i18n.locale = savedLanguage
    this.updateHtmlAttributes()
  },
  watch: {
    '$i18n.locale'() {
      this.updateHtmlAttributes()
    }
  },
  methods: {
    toggleTheme() {
      this.isDarkMode = !this.isDarkMode
      localStorage.setItem('darkMode', this.isDarkMode.toString())
    },
    toggleLanguage() {
      const newLanguage = this.$i18n.locale === 'ar' ? 'en' : 'ar'
      this.$i18n.locale = newLanguage
      localStorage.setItem('language', newLanguage)
      this.updateHtmlAttributes()
    },
    updateHtmlAttributes() {
      const html = document.documentElement
      html.setAttribute('lang', this.$i18n.locale)
      html.setAttribute('dir', this.$i18n.locale === 'ar' ? 'rtl' : 'ltr')
      
      // Update document title
      document.title = this.$i18n.locale === 'ar' ? 'نظام حجز المواعيد الطبية' : 'Medical Appointment Booking System'
    }
  }
}
</script>