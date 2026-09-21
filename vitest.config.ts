import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Do not load local service credentials or start the Vite API plugin in tests.
  envDir: false,
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    clearMocks: true,
    restoreMocks: true,
    hookTimeout: 30_000,
  },
})
