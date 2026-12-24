import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Browser calls /api on the same origin; Vite forwards it to FastAPI.
    // This is what lets the app work in GitHub Codespaces with one forwarded port.
    proxy: {
      '/api': 'http://localhost:8000',
    },
    allowedHosts: ['.app.github.dev'],
  },
})
