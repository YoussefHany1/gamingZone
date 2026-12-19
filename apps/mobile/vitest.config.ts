import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'rules-tests/**/*.test.{ts,tsx}'],
    exclude: ['rules-tests/**/firestore.rules*.test.{ts,tsx}'],
  },
});
