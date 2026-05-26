import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    projects: [
      {
        // Main process (Node env)
        test: {
          name: 'main',
          include: ['src/main/__tests__/**/*.test.js'],
          environment: 'node',
        },
      },
      {
        // Renderer (jsdom env)
        test: {
          name: 'renderer',
          include: ['src/renderer/**/__tests__/**/*.test.{js,jsx}'],
          environment: 'jsdom',
          setupFiles: ['src/renderer/__tests__/setup.js'],
          globals: true,
        },
        resolve: {
          alias: {
            '@': resolve('src/renderer/src'),
          },
        },
      },
    ],
  },
})
