/**
 * Publie sur Cloudflare avec les fichiers du client embarqués dans le Worker, au lieu de l'envoi séparé d'assets.
 * Utile quand un proxy fixe l'en-tête Authorization (session Claude Code avec un secret réseau) : l'envoi d'assets,
 * qui a besoin de son propre jeton temporaire, y est refusé. Sinon, préférer « npm run deploy ».
 * Les sons, trop lourds pour le programme, vont dans un espace de stockage KV du compte (gratuit).
 *   node scripts/deploy-inline.mjs [arguments de wrangler deploy, ex. --dry-run]
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const CLIENT = 'dist/client', OUT = 'dist/inline';
if (!existsSync(CLIENT)) throw new Error('Lancer d’abord « npm run build:client ».');
mkdirSync(OUT, { recursive: true });

const essai = process.argv.includes('--dry-run');
const api = (chemin, ...args) => JSON.parse(execFileSync('curl', ['-sS', '-H', `Authorization: Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, ...args, `https://api.cloudflare.com/client/v4${chemin}`], { encoding: 'utf8' }));
function espaceSons() {
  const compte = process.env.CLOUDFLARE_ACCOUNT_ID ?? api('/accounts').result[0].id, titre = 'encheres-du-chaos-sons', base = `/accounts/${compte}/storage/kv/namespaces`;
  const liste = api(`${base}?per_page=100`);
  if (!liste.success) throw new Error(`Stockage des sons : ${JSON.stringify(liste.errors)}`);
  const id = liste.result.find((n) => n.title === titre)?.id ?? api(base, '-X', 'POST', '-H', 'content-type: application/json', '-d', JSON.stringify({ title: titre })).result.id;
  // Un espace tout neuf met parfois jusqu'à une minute à répondre.
  let cles = api(`${base}/${id}/keys`);
  for (let i = 0; i < 12 && !cles.success; i++) { execFileSync('sleep', ['5']); cles = api(`${base}/${id}/keys`); }
  if (!cles.success) throw new Error(`Stockage des sons : ${JSON.stringify(cles.errors)}`);
  const deja = new Set(cles.result.map((k) => k.name));
  // Un son porte sa version dans son nom : on n'envoie que les nouveaux, et les parties en cours gardent les anciens.
  for (const f of existsSync(join(CLIENT, 'sons')) ? readdirSync(join(CLIENT, 'sons')) : []) {
    if (deja.has(f)) continue;
    const r = api(`${base}/${id}/values/${f}`, '-X', 'PUT', '--data-binary', `@${join(CLIENT, 'sons', f)}`, '-H', 'content-type: application/octet-stream');
    if (!r.success) throw new Error(`Envoi de ${f} : ${JSON.stringify(r.errors)}`);
    console.log(`Son envoyé : ${f}`);
  }
  return id;
}
const kv = essai ? '0'.repeat(32) : espaceSons();
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
// Les .woff ne servent qu'à des navigateurs qui ne savent pas lancer le jeu de toute façon.
const files = readdirSync(CLIENT, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && types[extname(f.name)]).map((f) => join(f.parentPath, f.name).slice(CLIENT.length).replaceAll('\\', '/'));
files.forEach((f, i) => copyFileSync(join(CLIENT, f), join(OUT, `f${i}.bin`)));
writeFileSync(join(OUT, 'worker.ts'), `// Fichier généré par scripts/deploy-inline.mjs
${files.map((_, i) => `import f${i} from './f${i}.bin';`).join('\n')}
import base from '../../src/server/worker.ts';
export { Salle } from '../../src/server/worker.ts';
const FILES = new Map<string, [ArrayBuffer, string]>([
${files.map((f, i) => `  [${JSON.stringify(f)}, [f${i}, ${JSON.stringify(types[extname(f)])}]],`).join('\n')}
]);
const assets = (SONS: KVNamespace) => ({ async fetch(req: Request) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  const path = new URL(req.url).pathname;
  if (path.startsWith('/sons/')) {
    const son = await SONS.get(path.slice(6), { type: 'stream', cacheTtl: 86400 });
    return son ? new Response(son, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response(null, { status: 404 });
  }
  const hit = FILES.get(path) ?? (/\\.[a-z0-9]+$/i.test(path) ? undefined : FILES.get('/index.html'));
  if (!hit) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(req.method === 'HEAD' ? null : hit[0], { headers: { 'content-type': hit[1], 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' } });
} });
export default { fetch: (req: Request, env: { SONS: KVNamespace }) => base.fetch(req as never, { ...env, ASSETS: assets(env.SONS) } as never) };
`);
const conf = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
delete conf.assets; delete conf.$schema;
writeFileSync(join(OUT, 'wrangler.json'), JSON.stringify({ ...conf, main: 'worker.ts', kv_namespaces: [{ binding: 'SONS', id: kv }], rules: [{ type: 'Data', globs: ['**/*.bin'], fallthrough: true }] }, null, 2));
process.exit(spawnSync('npx', ['wrangler', 'deploy', '--config', join(OUT, 'wrangler.json'), ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1);
