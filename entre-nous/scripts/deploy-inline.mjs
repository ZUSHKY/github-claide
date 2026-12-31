/**
 * Publie sur Cloudflare avec les fichiers du client embarqués dans le Worker, au lieu de l'envoi séparé d'assets.
 * Utile quand un proxy fixe l'en-tête Authorization (session Claude Code avec un secret réseau) : l'envoi d'assets,
 * qui a besoin de son propre jeton temporaire, y est refusé. Sinon, préférer « npm run deploy ».
 *   node scripts/deploy-inline.mjs [arguments de wrangler deploy, ex. --dry-run]
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const CLIENT = 'dist/client', OUT = 'dist/inline';
if (!existsSync(CLIENT)) throw new Error('Lancer d’abord « npm run build:client ».');
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const files = readdirSync(CLIENT, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && types[extname(f.name)]).map((f) => join(f.parentPath, f.name).slice(CLIENT.length).replaceAll('\\', '/'));
files.forEach((f, i) => copyFileSync(join(CLIENT, f), join(OUT, `f${i}.bin`)));
writeFileSync(join(OUT, 'worker.ts'), `// Fichier généré par scripts/deploy-inline.mjs
${files.map((_, i) => `import f${i} from './f${i}.bin';`).join('\n')}
import base from '../../src/server/worker.ts';
export { SalonDO, Portier } from '../../src/server/worker.ts';
const FILES = new Map<string, [ArrayBuffer, string]>([
${files.map((f, i) => `  [${JSON.stringify(f)}, [f${i}, ${JSON.stringify(types[extname(f)])}]],`).join('\n')}
]);
const ASSETS = { async fetch(req: Request) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  const path = new URL(req.url).pathname;
  const hit = FILES.get(path) ?? (/\\.[a-z0-9]+$/i.test(path) ? undefined : FILES.get('/index.html'));
  if (!hit) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(req.method === 'HEAD' ? null : hit[0], { headers: { 'content-type': hit[1], 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' } });
} };
export default { fetch: (req: Request, env: object) => base.fetch(req as never, { ...env, ASSETS } as never) };
`);
const conf = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
delete conf.assets; delete conf.$schema;
writeFileSync(join(OUT, 'wrangler.json'), JSON.stringify({ ...conf, main: 'worker.ts', rules: [{ type: 'Data', globs: ['**/*.bin'], fallthrough: true }] }, null, 2));
process.exit(spawnSync('npx', ['wrangler', 'deploy', '--config', join(OUT, 'wrangler.json'), ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
