/** Dessine les icônes et l'image de partage à partir de l'accueil du jeu. À relancer si la mascotte ou le logo change : BASE=http://localhost:8787 node scripts/images.mjs */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:8787', nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(base); await p.waitForSelector('.mascotte');
const [de, socle, logo] = await p.evaluate(() => ['.mascotte', '.socle', '.logo'].map((s) => document.querySelector(s).outerHTML));
const FOND = 'position:relative;isolation:isolate;width:100vw;height:100vh;overflow:hidden;background:radial-gradient(circle at 50% 55%,rgb(255 60 130 / .6),transparent 55%),linear-gradient(#5a1530,#8a2446 40%,#3a0f28)';
const scene = async (w, h, corps, sortie, opts = {}) => {
  await p.setViewportSize({ width: w, height: h }); await p.goto(base); await p.waitForSelector('.logo');
  await p.evaluate(({ corps, FOND }) => { document.body.innerHTML = `<style>*{animation:none!important}body{overflow:hidden}</style><div style="${FOND}">${corps}</div>`; }, { corps, FOND });
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); }); await p.waitForTimeout(100);
  await p.screenshot({ path: `public/${sortie}`, ...opts });
};
for (const t of [64, 180, 192, 512]) await scene(t, t, `<div style="position:absolute;inset:5% 6% 3%;display:grid;place-items:center">${de.replace('class="', 'style="width:100%;filter:none" class="')}</div>`, `icones/${t}.png`);
await scene(1200, 630, `<div style="position:absolute;left:50px;top:110px;font-size:27px">${logo.replace('class="logo"', 'class="logo" style="font-size:112px;margin:0"')}</div><p style="position:absolute;left:62px;bottom:92px;width:640px;font:700 38px/1.25 Poppins;color:#FFF4E6">Des potes, des votes et beaucoup trop de dossiers.</p><div style="position:absolute;right:40px;bottom:26px;width:470px;display:grid;justify-items:center">${socle.replace('class="', 'style="position:absolute;bottom:0;left:0;width:100%" class="')}${de.replace('class="', 'style="position:relative;width:410px;margin-bottom:62px" class="')}</div>`, 'og.jpg', { type: 'jpeg', quality: 88 });
await nav.close();
