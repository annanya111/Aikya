import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['shared/tests/**/*.test.ts', 'server/tests/**/*.test.ts', 'client/tests/**/*.test.ts'],
    globals: true,
    testTimeout: 15000,
  },
});
