/** Dessine les icônes de l'appli (PNG) à partir d'un SVG, avec le Chromium de Playwright. node scripts/icones.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // Playwright installé à part (NODE_PATH)
const svg = (marge) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#c8381f"/>
<g transform="translate(256 256) scale(${1 - marge}) translate(-256 -256)">
<circle cx="256" cy="268" r="176" fill="#8f2614" opacity=".35"/>
<circle cx="256" cy="256" r="176" fill="#fff7f2"/>
<circle cx="256" cy="256" r="132" fill="none" stroke="#eadfd7" stroke-width="10"/>
<path d="M190 300c10-92 82-150 170-150-6 92-72 160-170 150z" fill="#2e6b3f"/>
<path d="M196 296c40-44 84-84 140-122" stroke="#e8f3ea" stroke-width="10" stroke-linecap="round" fill="none"/>
<circle cx="205" cy="212" r="38" fill="#f2b134"/>
</g></svg>`;
const sorties = [['public/icones/icone-512.png', 512, 0], ['public/icones/icone-192.png', 192, 0], ['public/icones/apple-touch-icon.png', 180, 0], ['public/icones/icone-maskable-512.png', 512, 0.18]];
const b = await chromium.launch();
for (const [f, t, m] of sorties) {
  const p = await b.newPage({ viewport: { width: t, height: t } });
  await p.setContent(`<html><body style="margin:0">${svg(m).replace('<svg ', `<svg width="${t}" height="${t}" `)}</body></html>`);
  await p.screenshot({ path: f });
  await p.close();
}
await b.close();
console.log('icônes écrites');
