import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // 可选的本地代理：如果你的 API 服务不支持浏览器跨域，
      // 在 .env 里把 VITE_API_PROXY_TARGET 指向自己的服务即可。
      '/api-proxy': {
        target: process.env.VITE_API_PROXY_TARGET || 'https://api.klong.lat',
        changeOrigin: true,
        secure: true,
        rewrite: (p) => p.replace(/^\/api-proxy/, ''),
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
  },
})
