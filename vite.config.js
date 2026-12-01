import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },

  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  },

  build: {
    sourcemap: false, // do not publish source maps
    minify: 'terser', // compressed code (needs: npm i -D terser)
    terserOptions: {
      compress: {
        drop_console: true, // removes console.log from the final code
        drop_debugger: true
      }
    }
  }
})