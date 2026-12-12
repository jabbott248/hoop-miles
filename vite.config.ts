import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Served from https://<user>.github.io/hoop-miles/ on GitHub Pages
  base: '/hoop-miles/',
  define: {
    // Added to data file URLs so a new deploy never reads stale cached CSVs.
    __BUILD_ID__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? Date.now().toString(36)),
  },
})
