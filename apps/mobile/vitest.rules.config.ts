import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['rules-tests/**/*.test.{ts,tsx}'],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
