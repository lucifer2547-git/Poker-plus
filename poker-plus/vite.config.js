import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import i18n from './i18n/plugin.js'

export default defineConfig({
  plugins: [i18n(), react()],
  server: { host: true, proxy: { '/api': 'http://localhost:8787' } },
  build: { rollupOptions: { output: { manualChunks: { 'react-vendor': ['react', 'react-dom'] } } } },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js', include: ['src/**/*.test.{js,jsx}'] },
})
