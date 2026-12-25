import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/**/fixtures/**', 'node_modules/**', 'dist/**'],
    environment: 'node',
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      include: ['src/**/*.{ts,vue}'],
      reporter: ['text-summary', 'html'],
      reportsDirectory: 'coverage',
      // A lower limit, set just below the current values: it shows new code without any test. Whether
      // the tests notice faults is a different question.
      thresholds: {
        lines: 88,
        branches: 82,
        'src/components/**': { lines: 80, branches: 67 },
        'src/stores/**': { lines: 95, branches: 90 },
        'src/utils/**': { lines: 91, branches: 89 },
        'src/utils/parsers/**': { lines: 90, branches: 88 },
      },
    },
  },
})
