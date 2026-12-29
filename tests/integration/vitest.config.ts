import { defineConfig } from 'vitest/config';

// Needs a migrated, disposable database in DATABASE_URL.
export default defineConfig({
  test: { dir: 'tests/integration', fileParallelism: false },
});
