/** Lance toutes les parties en navigateurs en même temps, chacune avec son propre serveur. */
import { spawn } from 'node:child_process';
const r = await Promise.all(['histoire', 'partie', 'variantes', 'musique'].map((n) => new Promise((ok) => {
  let txt = ''; const p = spawn(process.execPath, [`tests/e2e/${n}.mjs`], { stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => { txt += d; }); p.stderr.on('data', (d) => { txt += d; }); p.on('close', (c) => { console.log(`\n── ${n} ${c ? 'ÉCHEC' : 'OK'}\n${txt}`); ok(c); });
})));
process.exit(r.some(Boolean) ? 1 : 0);
