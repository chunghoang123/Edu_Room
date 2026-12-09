import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Proxy các lời gọi /api tới backend Spring Boot. Đổi đích bằng biến môi trường
// VITE_API_PROXY_TARGET (mặc định cổng 8080 của backend) hoặc đặt VITE_API_URL
// trong src/api/client.ts khi không dùng proxy.
const apiTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:8080'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
})
