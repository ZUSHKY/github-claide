/** Dessine les icônes et l'image de partage à partir de l'accueil du jeu. À relancer si la mascotte change : node scripts/images.mjs (serveur lancé sur BASE). */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:8787', nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(base); await p.waitForSelector('.mascotte'); await p.evaluate(() => document.fonts.ready);
const [dé, rayons, logo] = await p.evaluate(() => [document.querySelector('.mascotte').outerHTML, document.querySelector('.rayons').outerHTML, document.querySelector('.logo').outerHTML]);
const scene = async (w, h, corps, sortie, opts = {}) => { await p.setViewportSize({ width: w, height: h }); await p.goto(base); await p.evaluate(({ corps }) => { document.body.innerHTML = corps; }, { corps: `<style>*{animation:none!important}body{overflow:hidden}.fond{position:relative;isolation:isolate;width:100vw;height:100vh;background:#591526;overflow:hidden}</style><div class="fond">${corps}</div>` }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await p.screenshot({ path: `public/${sortie}`, ...opts }); };
for (const t of [64, 180, 192, 512]) await scene(t, t, `${rayons}<div style="position:absolute;inset:7% 3% 0 6%">${dé.replace('class="', 'style="width:100%;height:92%" class="')}</div>`, `icones/${t}.png`);
await scene(1200, 630, `${rayons}<div style="position:absolute;left:60px;top:120px;font-size:27px">${logo.replace('class="logo"', 'class="logo" style="font-size:165px;margin:0"')}</div><div style="position:absolute;right:30px;bottom:30px">${dé.replace('class="', 'style="width:430px" class="')}</div><p style="position:absolute;left:80px;bottom:60px;font:600 39px 'Barlow Condensed';color:#FFF1D2">Des potes, des votes et beaucoup trop de dossiers.</p>`, 'og.jpg', { type: 'jpeg', quality: 86 });
await nav.close();
