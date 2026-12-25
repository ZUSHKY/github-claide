/** Développement : serveur de jeu (port 8787) relancé à chaque modification + Vite (port 5173) qui lui relaie /api et /ws. */
import { spawn } from 'node:child_process';
import { context } from 'esbuild';
let child = null;
const restart = { name: 'restart', setup: (b) => b.onEnd((r) => {
  if (r.errors.length) return;
  child?.kill();
  child = spawn(process.execPath, ['dist/server/node.js'], { stdio: 'inherit' });
}) };
const ctx = await context({ entryPoints: ['src/server/node.ts'], outfile: 'dist/server/node.js', bundle: true, platform: 'node', format: 'esm', target: 'node20', packages: 'external', plugins: [restart] });
await ctx.watch();
const vite = spawn('npx', ['vite', '--host'], { stdio: 'inherit' });
const stop = () => { child?.kill(); vite.kill(); process.exit(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
