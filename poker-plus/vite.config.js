import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import i18n from './i18n/plugin.js'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  define: { __VERSION__: JSON.stringify(pkg.version) },
  plugins: [i18n(), react()],
  server: { host: true, proxy: { '/api': 'http://localhost:8787' } },
  build: { rollupOptions: { output: { manualChunks: { 'react-vendor': ['react', 'react-dom'] } } } },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js', include: ['src/**/*.test.{js,jsx}'] },
})
