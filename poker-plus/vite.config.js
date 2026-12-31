import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { host: true, proxy: { '/api': 'http://localhost:8787' } },
  build: { rollupOptions: { output: { manualChunks: { 'react-vendor': ['react', 'react-dom'], motion: ['framer-motion'] } } } },
  test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.js', include: ['src/**/*.test.{js,jsx}'] },
})
