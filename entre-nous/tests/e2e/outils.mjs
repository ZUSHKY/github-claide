/** Pilote commun : un vrai serveur, de vrais navigateurs séparés (un contexte = un téléphone). */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
/** Les parties de test restent sur cette machine : ses propres adresses réseau ne passent pas par un éventuel proxy. */
const locales = Object.values(networkInterfaces()).flat().filter((i) => i?.family === 'IPv4').map((i) => i.address);
for (const k of ['NO_PROXY', 'no_proxy']) process.env[k] = [process.env[k], ...locales].filter(Boolean).join(',');
export const navigateur = () => chromium.launch();
export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
export const NOMS = ['Théo', 'Manon', 'Hugo', 'Ylona', 'Inès', 'Jean-Christophe', 'Zoé', 'Maximilien', 'Léa', 'Karim', 'Bérengère', 'Lucas', 'Fatou', 'Noé', 'Marie-Antoinette', 'Tom'];

/** BASE=http://… pour viser un serveur déjà lancé (Cloudflare en local ou en ligne). */
export async function serveur({ port = 8799, env = {} } = {}) {
  if (process.env.BASE) return { base: process.env.BASE.replace(/\/$/, ''), stop() {} };
  const p = spawn(process.execPath, ['dist/server/node.js'], { env: { ...process.env, PORT: String(port), ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  let journal = ''; p.stdout.on('data', (d) => { journal += d; });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://localhost:${port}/healthz`)).ok) break; } catch { await dormir(100); } }
  return { base: `http://localhost:${port}`, stop: () => p.kill(), journal: () => journal };
}
export const TAILLES = { petit: { width: 320, height: 568 }, moyen: { width: 390, height: 844 }, grand: { width: 430, height: 932 } };

export class Table {
  j = []; erreurs = []; trames = [];
  constructor(nav, base, dossier) { this.nav = nav; this.base = base; this.dossier = dossier; if (dossier) mkdirSync(dossier, { recursive: true }); }
  async telephone(nom, taille = TAILLES.moyen, opts = {}) {
    const ctx = await this.nav.newContext({ viewport: taille, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'fr-FR', ...opts });
    ctx.setDefaultTimeout(9000); const p = await ctx.newPage(); p.nomJoueur = nom; p.recu = [];
    p.on('pageerror', (e) => this.erreurs.push(`${nom}: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|429|Failed to load/.test(m.text())) this.erreurs.push(`${nom}: ${m.text()}`); });
    p.on('websocket', (ws) => ws.on('framereceived', (f) => { if (typeof f.payload === 'string' && f.payload !== 'pong') p.recu.push(f.payload); }));
    this.j.push(p); return p;
  }
  async cree(nom, taille, format = 15) {
    const p = await this.telephone(nom, taille);
    await p.goto(this.base); await p.click('#creer'); await p.fill('#prenom', nom); await p.click(`.choix button:has-text("${format}") >> nth=0`); await p.click('#valider');
    await p.waitForSelector('#code-salon'); this.code = (await p.textContent('#code-salon')).trim(); return p;
  }
  async rejoint(nom, taille) { return (await this.rejoignent([nom], [taille]))[0]; }
  /** Les téléphones s'ouvrent dans l'ordre, puis rejoignent tous en même temps, comme dans la vraie vie. */
  async rejoignent(noms, tailles = [TAILLES.moyen]) {
    const l = []; for (const [i, nom] of noms.entries()) l.push(await this.telephone(nom, tailles[i % tailles.length]));
    await Promise.all(l.map(async (p) => { await p.goto(`${this.base}/j/${this.code}`); await p.fill('#prenom', p.nomJoueur); await p.click('#valider'); await p.waitForSelector('#code-salon'); }));
    return l;
  }
  async tv(taille = { width: 1280, height: 720 }) { const p = await this.telephone('TV', taille, { isMobile: false, hasTouch: false }); this.j.pop(); await p.goto(`${this.base}/tv/${this.code}`); await p.waitForSelector('.ecran-tv'); this.ecran = p; return p; }
  phase = (p = this.j[0]) => p.getAttribute('main', 'data-phase');
  async attend(phase, p = this.j[0], delai = 40_000) { await p.waitForSelector(`main[data-phase="${phase}"]`, { timeout: delai }); }
  async lecteur() { for (let i = 0; i < 60; i++) { for (const p of this.j) if (await p.locator('.main .carte, #ouvrir-vote').count()) return p; await dormir(100); } throw new Error('Aucun lecteur'); }
  /** votes : { nom du votant : nom choisi, ou null pour s'abstenir }. */
  async vote(p, nom) { if (nom === null) { await p.click('#abstention'); return; } await p.locator('.portrait-vote', { has: p.locator('.nom', { hasText: new RegExp(`^${nom}$`) }) }).click(); await p.click('#valider-vote'); const s = await p.locator('.miroir, .portrait-vote[aria-checked]').count().catch(() => 0); void s; }
  async capture(p, nom) { if (!this.dossier) return; await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${this.dossier}/${nom}.png` }); }
}
let ok = 0;
export function verifie(vrai, quoi) { if (!vrai) { console.error(`  ✗ ${quoi}`); process.exitCode = 1; throw new Error(quoi); } ok++; console.log(`  ✓ ${quoi}`); }
export const bilan = () => console.log(`\n${ok} vérifications réussies.`);
