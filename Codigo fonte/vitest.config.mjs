// vitest.config.mjs
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    setupFiles: ['tests/setup.js'],
    globalSetup: './tests/global-setup.js',
    // Os testes de integração compartilham o mesmo banco (db-test); a execução
    // sequencial evita interferência entre arquivos (truncate/reseed).
    fileParallelism: false,
    hookTimeout: 60000,
    testTimeout: 60000,
  },
});
