import react from '@vitejs/plugin-react';
import { defineProject } from 'vitest/config';

export default defineProject({
  plugins: [react()],
  test: {
    name: 'web',
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    // Screen tests share the CPU with other files; the defaults time out on a busy machine.
    testTimeout: 20_000,
  },
});
