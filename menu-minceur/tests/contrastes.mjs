/**
 * Audit des contrastes WCAG AA sur tous les écrans, en clair et en sombre.
 * Chaque texte visible est comparé à la couleur de fond réelle derrière lui (4,5:1, ou 3:1 pour les grands textes).
 * Lancer d'abord « npm run dev », puis : node tests/contrastes.mjs [url]   (Playwright requis)
 */
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const URL = process.argv[2] || 'http://localhost:8787/';
const audit = () => {
  const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const parse = (s) => { const m = s.match(/[\d.]+/g); if (!m) return null; const a = m.map(Number); return { rgb: a.slice(0, 3), a: a.length > 3 ? a[3] : 1 }; };
  const fond = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('url("data')) return null; // dégradé ou photo : ignoré
      const b = parse(cs.backgroundColor);
      if (b && b.a > 0.5) return b.rgb;
    }
    return parse(getComputedStyle(document.body).backgroundColor).rgb;
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (el.closest('.ns,.viseur,svg,[hidden],dialog:not([open])')) continue;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    if (cs.visibility === 'hidden' || +cs.opacity < 0.5 || r.width === 0) continue;
    const c = parse(cs.color), b = fond(el);
    if (!c || !b) continue;
    const l1 = lum(c.rgb), l2 = lum(b), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const px = parseFloat(cs.fontSize), gras = +cs.fontWeight >= 700, grand = px >= 24 || (gras && px >= 18.66);
    const seuil = grand ? 3 : 4.5;
    if (ratio < seuil) out.push(`${ratio.toFixed(2)} < ${seuil} · ${px}px${gras ? ' gras' : ''} · « ${el.textContent.trim().slice(0, 40)} » · ${cs.color} sur rgb(${b.join(',')})`);
  }
  return out;
};
const b = await chromium.launch();
let total = 0;
for (const theme of ['light', 'dark']) {
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, colorScheme: theme, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const p = await c.newPage();
  await p.route('**/api/produit/*', (r) => r.fulfill({ json: { trouve: true, nom: 'Steak haché 15%', generique: '', marque: 'Test', quantite: '250 g', kcal100: 215, prot100: 18, nutriscore: 'd', categories: 'ground beef' } }));
  const verifier = async (ecran) => { const r = [...new Set(await p.evaluate(audit))]; total += r.length; for (const x of r) console.log(`[${theme}] ${ecran} : ${x}`); };
  await p.goto(URL); await p.waitForTimeout(400);
  await p.fill('#cCode', 'x'); await p.click('#fCreer button[type=submit]'); await p.waitForTimeout(200);
  await verifier('Accueil');
  const code = 'c-' + Math.random().toString(36).slice(2, 10);
  await p.fill('#cNomA', 'Alex'); await p.fill('#cNomB', 'Sam'); await p.fill('#cCode', code); await p.fill('#cCode2', code); await p.click('#fCreer button[type=submit]');
  await p.waitForSelector('#appli:not([hidden])'); await p.waitForTimeout(300);
  await verifier("Aujourd'hui");
  await p.click('.onglets [data-vue=Semaine]'); await verifier('Semaine');
  await p.click('#vSemaine button[data-r]'); await p.waitForTimeout(300); await verifier('Recette'); await p.click('#dRecette [data-fermer]');
  await p.click('.onglets [data-vue=Courses]'); await p.locator('#vCourses input[data-coche]').first().check(); await verifier('Courses');
  await p.click('#btnScan'); await p.fill('#scanCode', '3760000000017'); await p.click('#fScanCode button'); await p.waitForSelector('#scanRes .verdict'); await p.waitForTimeout(400); await verifier('Scanner');
  await p.click('#scanFermer');
  await p.click('.onglets [data-vue=Suivi]');
  for (const [q, d, k] of [['a', '2027-01-04', '92'], ['a', '2027-01-18', '90,5'], ['b', '2027-01-04', '74'], ['b', '2027-01-18', '73']]) { await p.click(`[data-qui=${q}]`); await p.fill('#pDate', d); await p.fill('#pKg', k); await p.click('#pOk'); }
  await p.click('#btnReglages'); await p.fill('#gaObj', '84'); await p.fill('#gbObj', '68'); await verifier('Réglages'); await p.click('#fReglages button[type=submit]');
  await p.waitForTimeout(2800); await verifier('Suivi');
  // Textes du graphique (SVG) : vérifiés à part, sur le fond du graphique
  const svg = await p.evaluate(() => {
    const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number);
    const bg = rgb(getComputedStyle(document.querySelector('.graphe')).backgroundColor);
    return [...document.querySelectorAll('#sGraphe text')].map((t) => { const c = rgb(getComputedStyle(t).fill), l1 = lum(c), l2 = lum(bg); return [t.textContent, (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)]; }).filter(([, r]) => r < 4.5).map(([t, r]) => `${r.toFixed(2)} « ${t} »`);
  });
  total += svg.length; for (const x of svg) console.log(`[${theme}] Graphique : ${x}`);
  await c.close();
}
await b.close();
console.log(total ? `${total} texte(s) sous le seuil AA` : 'Contrastes : tous les textes passent le niveau AA ✔');
process.exit(total ? 1 : 0);
