import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/** Identifiant de cette construction, écrit dans la page et dans version.json : la page sait ainsi qu'elle est dépassée. */
const version = Date.now().toString(36);
const versionJson = { name: 'version-json', generateBundle(this: { emitFile(f: { type: 'asset'; fileName: string; source: string }): void }) { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) }); } };

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [react(), versionJson],
  build: { outDir: 'dist/client', emptyOutDir: true, target: ['es2022', 'safari15.4', 'chrome100'] },
  server: { proxy: { '/api': 'http://localhost:8787', '/ws': { target: 'ws://localhost:8787', ws: true } } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
