// 单文件体验版：没有服务器，社区是示例数据，牌谱只留在本机
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import i18n from './i18n/plugin.js'
import pkg from './package.json' with { type: 'json' }
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({ define: { __VERSION__: JSON.stringify(pkg.version), 'import.meta.env.VITE_DEMO': '"1"' }, resolve: { alias: { '@fontsource/noto-serif-sc/600.css': new URL('./demo-src/song.css', import.meta.url).pathname } }, plugins: [i18n(), react(), viteSingleFile()], publicDir: false, build: { outDir: 'demo', emptyOutDir: true } })
