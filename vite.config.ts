import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    // During development the Express API runs separately on port 3000
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    // Client test files opt into jsdom with a `@vitest-environment jsdom` comment
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
  },
})
