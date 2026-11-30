import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }

// In development the React app runs on port 5173 and passes API and live-update
// requests to Django on port 8000, so both look like one site to the browser.
const backend = 'http://localhost:8000'

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: {
    // Inside Figma (the code layer) the dev server runs on the port and host Figma gives it,
    // and is reached through Figma's preview address. Outside Figma nothing changes.
    ...(process.env.FIGMA ? { port: Number(process.env.PORT), host: process.env.FIGMA_DEV_SERVER_HOST || '0.0.0.0', strictPort: true, allowedHosts: true } : {}),
    proxy: {
      '/api': backend,
      '/admin': backend,
      '/static': backend,
      '/ws': { target: backend, ws: true },
    },
  },
  test: { environment: 'node' },
})
