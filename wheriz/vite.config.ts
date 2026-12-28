import { defineConfig } from 'vitest/config';
export default defineConfig({
  build: { outDir: 'dist/client', emptyOutDir: true, target: ['es2022', 'safari16.4', 'chrome111'], chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
  server: { proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
