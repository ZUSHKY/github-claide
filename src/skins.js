// Masques de Kõra : catalogue, textures peintes et sauvegarde (pièces, masques possédés, masque équipé).
// Les masques gardent le modèle 3D d'origine : seuls les textures, les couleurs des rubans et quelques
// effets légers changent. Purement cosmétiques : aucun effet sur le jeu.

export const RARITY = {
  origin: { label: 'Origine', order: 0 },
  common: { label: 'Commun', order: 1 },
  rare: { label: 'Rare', order: 2 },
  legendary: { label: 'Légendaire', order: 3 },
  bonus: { label: 'Bonus', order: 4 },
};

// base : couleur du masque ; ribbon : rubans et cordon ; mark : marque du front ;
// paint(g, emissive) : motif propre au masque ; fx : effet légendaire (aura et particules).
export const SKINS = [
  { id: 'kora', name: 'Kõra', jp: '風', rarity: 'origin', price: 0, desc: 'Le masque de papier washi d’origine.' },
  { id: 'momo', name: 'Momo', jp: '桃', rarity: 'common', price: 200, desc: 'Rose pêche.', base: '#f3c3bb', ribbon: '#c9402e', mark: 'white' },
  { id: 'matcha', name: 'Matcha', jp: '抹茶', rarity: 'common', price: 250, desc: 'Vert thé japonais.', base: '#bccb92', ribbon: '#7b9447', paint: 'matcha' },
  { id: 'ume', name: 'Ume', jp: '梅', rarity: 'common', price: 300, desc: 'Violet prune et fleur blanche.', base: '#ad7cbb', ribbon: '#c9402e', paint: 'ume' },
  { id: 'kinako', name: 'Kinako', jp: '黄粉', rarity: 'common', price: 350, desc: 'Beige moucheté.', base: '#eed4b0', ribbon: '#8c5a35', paint: 'kinako' },
  { id: 'asagi', name: 'Asagi', jp: '浅葱', rarity: 'common', price: 400, desc: 'Bleu ciel et bande blanche.', base: '#8fcbe0', ribbon: '#2f6db0', paint: 'asagi' },
  { id: 'mikan', name: 'Mikan', jp: '蜜柑', rarity: 'common', price: 450, desc: 'Orange mandarine.', base: '#f3993a', ribbon: '#c9402e', paint: 'mikan' },
  { id: 'kohaku', name: 'Kohaku', jp: '琥珀', rarity: 'common', price: 500, desc: 'Ivoire et ambre doré.', base: '#f6ead4', ribbon: '#e0ae2e', paint: 'kohaku' },
  { id: 'tora', name: 'Tora', jp: '虎', rarity: 'rare', price: 1000, desc: 'Jaune doré et rayures de tigre.', base: '#f4c13c', ribbon: '#c9402e', paint: 'tora' },
  { id: 'hannya', name: 'Hannya', jp: '般若', rarity: 'rare', price: 1250, desc: 'Rouge écarlate et marques blanches.', base: '#c2302a', ribbon: '#283c70', paint: 'hannya' },
  { id: 'nami', name: 'Nami', jp: '波', rarity: 'rare', price: 1500, desc: 'Turquoise et vagues japonaises.', base: '#2199aa', ribbon: '#2f6db0', paint: 'nami' },
  { id: 'hotaru', name: 'Hotaru', jp: '蛍', rarity: 'rare', price: 2000, desc: 'Vert profond et points lumineux.', base: '#2f5a39', ribbon: '#86a64e', paint: 'hotaru', eye: '#16241a' },
  { id: 'yatagarasu', name: 'Yatagarasu', jp: '八咫烏', rarity: 'legendary', price: 5000, desc: 'Noir et violet, aura violette et plumes flottantes.',
    base: '#2d2442', ribbon: '#7c48c8', paint: 'yatagarasu', eye: '#0c0814', blush: 'rgba(170,110,220,0.32)', fx: 'feathers', aura: '#a066ff', core: 0xc8a0ff },
  { id: 'byakko', name: 'Byakko', jp: '白虎', rarity: 'legendary', price: 7500, desc: 'Blanc et bleu glacier, aura glaciale.',
    base: '#f2f5fa', ribbon: '#3a86c8', paint: 'byakko', fx: 'frost', aura: '#7fdcff', core: 0xc0f0ff },
  { id: 'kagutsuchi', name: 'Kagutsuchi', jp: '火之迦具土', rarity: 'legendary', price: 10000, desc: 'Rouge sombre, fissures incandescentes et braises.',
    base: '#5c241e', ribbon: '#c2302a', paint: 'kagutsuchi', eye: '#1a0806', blush: 'rgba(255,120,60,0.25)', fx: 'embers', aura: '#ff6a1e', core: 0xffb060 },
  { id: 'daruma', name: 'Daruma', jp: '達磨', rarity: 'bonus', price: 3000, desc: 'Masque traditionnel rouge et crème.', base: '#c9302a', ribbon: '#c9302a', paint: 'daruma', mark: 'gold' },
];
export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

// Traînées qui suivent Kõra en course (et dans la boutique). Purement cosmétiques elles aussi.
// k : idéogramme de la vignette ; c1 / c2 : couleurs de la vignette animée. Les effets 3D sont dans trails.js.
const T = (id, name, jp, rarity, price, c1, c2, desc, k = jp) => ({ id, trail: true, name, jp, k, rarity, price, c1, c2, desc });
export const TRAILS = [
  T('notrail', 'Sans traînée', '無', 'origin', 0, '#e2dace', '#a89c8c', 'Le vent seul, sans rien derrière lui.'),
  T('kaze', 'Souffle du vent', '風', 'common', 250, '#ffffff', '#b9cfe0', 'De fins rubans de vent blanc, presque transparents.'),
  T('sakura', 'Sakura', '桜', 'common', 350, '#ffd0e0', '#f07fa8', 'Des pétales roses qui virevoltent dans son sillage.'),
  T('hinoko', 'Braises', '火', 'common', 300, '#ffd27a', '#e8401c', 'Des étincelles orange et rouges qui s’envolent.'),
  T('sumi', 'Encre Sumi', '墨', 'common', 450, '#6a6270', '#141018', 'Un ruban d’encre noire tracé d’un coup de pinceau.'),
  T('tsuyu', 'Rosée', '露', 'common', 300, '#c8ecff', '#3f94d8', 'Des gouttelettes bleues qui perlent derrière lui.'),
  T('take', 'Vent de bambou', '竹', 'common', 350, '#c4e47a', '#4f8f2c', 'Des feuilles de bambou qui tournoient.'),
  T('asagiri', 'Brume matinale', '霧', 'common', 400, '#f2f4f6', '#9aa4ae', 'Une fumée grise et légère, comme la brume de l’aube.'),
  T('kitsunebi', 'Kitsunebi', '狐火', 'rare', 1200, '#b8fbff', '#12a8ef', 'Des flammes d’esprit renard, cyan et dansantes.', '狐'),
  T('oonami', 'Vague impériale', '大波', 'rare', 1500, '#bfe9ff', '#1d5fae', 'Un ruban d’eau qui ondule, couronné d’écume.', '波'),
  T('shodo', 'Calligraphie sacrée', '書', 'rare', 1800, '#fff0b0', '#d0901c', 'Des kanjis dorés qui se dissipent dans le vent.'),
  T('raijin', 'Foudre de Raijin', '雷神', 'rare', 2000, '#f0e2ff', '#7a3cff', 'Des arcs électriques violets qui crépitent.', '雷'),
  T('momiji', 'Danse du Momiji', '紅葉', 'rare', 1400, '#ffc060', '#d8281c', 'Des feuilles d’érable rouges et une poussière dorée.', '楓'),
  T('ryu', 'Ryū ancestral', '龍', 'legendary', 7500, '#fff0b0', '#c8901e', 'Un dragon d’or qui se forme puis se dissipe dans la traînée.'),
  T('oni', 'Malédiction de l’Oni', '鬼', 'legendary', 6000, '#ff6a2a', '#4a0008', 'Flammes rouges, fumée noire et éclats d’énergie.'),
  T('tsukuyomi', 'Héritage de Tsukuyomi', '月読', 'legendary', 10000, '#c8a8ff', '#2f4bd8', 'Un ruban cosmique, des étoiles et des croissants de lune.', '月'),
];
export const trailById = (id) => TRAILS.find((t) => t.id === id) || TRAILS[0];
export const itemById = (id) => SKINS.find((s) => s.id === id) || TRAILS.find((t) => t.id === id) || SKINS[0];

// ---------- Sauvegarde ----------
const KEY = { coins: 'kora.coins', owned: 'kora.skins', skin: 'kora.skin', trail: 'kora.trail' };
const read = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible : la partie continue */ } };

// Anciennes traînées (version 25) : les lucioles deviennent Kitsunebi (même prix),
// les flammes sont remboursées. Rien d'autre dans la sauvegarde ne change.
{
  const LEGACY = { hotarubi: { to: 'kitsunebi', refund: 1200 }, honoo: { refund: 1800 } };
  const owned = [].concat(read(KEY.owned, []));
  let coins = Math.max(0, Math.floor(+read(KEY.coins, 0) || 0)), changed = false;
  for (const [old, m] of Object.entries(LEGACY)) {
    const i = owned.indexOf(old);
    if (i < 0) continue;
    owned.splice(i, 1); changed = true;
    if (m.to && !owned.includes(m.to)) owned.push(m.to);
    else coins += m.refund || 0;
  }
  const eq = read(KEY.trail, 'notrail');
  if (LEGACY[eq]) write(KEY.trail, LEGACY[eq].to || 'notrail');
  if (changed) { write(KEY.owned, owned); write(KEY.coins, coins); }
}

export const wallet = {
  coins: Math.max(0, Math.floor(+read(KEY.coins, 0) || 0)),
  owned: new Set(['kora', 'notrail', ...[].concat(read(KEY.owned, [])).filter((id) => SKINS.some((s) => s.id === id) || TRAILS.some((t) => t.id === id))]),
  equipped: 'kora',
  trail: 'notrail',
  save() {
    write(KEY.coins, this.coins);
    write(KEY.owned, [...this.owned]);
    write(KEY.skin, this.equipped);
    write(KEY.trail, this.trail);
  },
  // Dépense des pièces (seconde chance) ; faux s'il n'y en a pas assez.
  spend(n) { if (this.coins < n) return false; this.coins -= n; this.save(); return true; },
  add(n) { if (n > 0) { this.coins += Math.floor(n); this.save(); } },
  // 'ok' | 'owned' | 'funds'
  buy(id) {
    const s = itemById(id);
    if (s.id !== id) return 'unknown';
    if (this.owned.has(s.id)) return 'owned';
    if (!(s.price >= 0) || this.coins < s.price) return 'funds';   // jamais de solde négatif
    this.coins -= s.price;
    this.owned.add(s.id);
    this.save();
    return 'ok';
  },
  equip(id) {
    if (!this.owned.has(id) || (!SKINS.some((s) => s.id === id) && !TRAILS.some((t) => t.id === id))) return false;
    if (itemById(id).trail) this.trail = id; else this.equipped = id;
    this.save();
    return true;
  },
  // Retire la traînée portée (le masque, lui, reste).
  unequipTrail() { this.trail = 'notrail'; this.save(); },
};
{ const e = read(KEY.skin, 'kora'); if (wallet.owned.has(e)) wallet.equipped = e; }
{ const t = read(KEY.trail, 'notrail'); if (wallet.owned.has(t)) wallet.trail = t; }

// ---------- Textures peintes ----------
// Même cadrage que le visage d'origine : l'ellipse du masque remplit la toile (512 × 640).
const TW = 512, TH = 640, CX = 256;
const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function ellipsePath(g) { g.beginPath(); g.ellipse(CX, TH / 2, TW / 2, TH / 2, 0, 0, Math.PI * 2); }

// Rayures effilées (tigre) : partent du bord vers l'intérieur.
function stripe(g, x0, y0, x1, y1, w) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l * w, ny = dx / l * w;
  g.beginPath();
  g.moveTo(x0 + nx, y0 + ny);
  g.quadraticCurveTo((x0 + x1) / 2 + nx * 0.6 + dx * 0.05, (y0 + y1) / 2 + ny * 0.6, x1, y1);
  g.quadraticCurveTo((x0 + x1) / 2 - nx * 0.6, (y0 + y1) / 2 - ny * 0.6, x0 - nx, y0 - ny);
  g.closePath(); g.fill();
}

function flower(g, x, y, r) {
  g.fillStyle = '#fbf7f2';
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 - Math.PI / 2;
    g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.42, a, 0, 7); g.fill();
  }
  g.fillStyle = '#f2c46a'; g.beginPath(); g.arc(x, y, r * 0.2, 0, 7); g.fill();
  g.strokeStyle = 'rgba(200,120,150,.7)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.32, y + Math.sin(a) * r * 0.32); g.stroke(); }
}

// Vague stylisée : arcs concentriques et crête enroulée.
function wave(g, x, y, r, flip) {
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
  g.strokeStyle = '#f3ead3'; g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    g.lineWidth = r * 0.16;
    g.beginPath(); g.arc(0, 0, r * (1 - k * 0.3), Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  }
  g.lineWidth = r * 0.2;
  g.beginPath(); g.arc(r * 0.35, -r * 0.1, r * 0.4, Math.PI * 1.1, Math.PI * 2.4); g.stroke();
  g.restore();
}

const PAINT = {
  matcha(g) {
    g.strokeStyle = '#6f8c43'; g.lineWidth = 30; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(-10, 430); g.quadraticCurveTo(220, 470, 470, 640); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-10, 414); g.quadraticCurveTo(222, 452, 486, 628); g.stroke();
  },
  ume(g) { flower(g, 345, 515, 44); },
  kinako(g) {
    const r = rnd(7);
    for (let i = 0; i < 90; i++) {
      const x = r() * TW, y = r() * TH;
      const inFace = ((x - CX) / 170) ** 2 + ((y - 370) / 150) ** 2 < 1;
      if (inFace && r() < 0.85) continue;
      const k = x > CX ? 1 : 0.55;   // plus dense à droite, comme sur l'illustration
      if (r() > k) continue;
      g.fillStyle = `rgba(150,100,62,${0.65 + r() * 0.3})`;
      g.beginPath(); g.ellipse(x, y, 3 + r() * 8, 3 + r() * 7, r() * 3, 0, 7); g.fill();
    }
  },
  asagi(g) {
    g.strokeStyle = '#f5f0e4'; g.lineWidth = 46;
    g.beginPath(); g.moveTo(530, 380); g.quadraticCurveTo(300, 470, 60, 650); g.stroke();
  },
  mikan(g) {
    g.strokeStyle = '#c63f1d'; g.lineWidth = 20;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(240 + k * 46, 660); g.lineTo(540, 470 + k * 46); g.stroke(); }
  },
  kohaku(g) {
    const grd = g.createLinearGradient(0, 470, 0, 640);
    grd.addColorStop(0, '#f0c470'); grd.addColorStop(1, '#d89a3e');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(0, 500);
    for (let x = 0; x <= TW; x += 16) g.lineTo(x, 488 + Math.sin(x / 70) * 16 - x * 0.04);
    g.lineTo(TW, TH); g.lineTo(0, TH); g.fill();
  },
  tora(g) {
    g.fillStyle = '#2a1c12';
    for (const [y, l, w] of [[200, 120, 16], [270, 90, 12], [470, 120, 15], [540, 100, 13], [370, 60, 9]]) {
      stripe(g, -10, y, l, y + 20, w); stripe(g, TW + 10, y, TW - l, y + 20, w);
    }
    stripe(g, 190, -10, 215, 95, 14); stripe(g, 322, -10, 297, 95, 14);
    stripe(g, 130, 10, 175, 120, 12); stripe(g, 382, 10, 337, 120, 12);
  },
  hannya(g) {
    g.fillStyle = '#f6eee2';
    for (const k of [-1, 1]) {
      g.beginPath();
      g.moveTo(CX + k * 38, 250);
      g.bezierCurveTo(CX + k * 110, 230, CX + k * 170, 170, CX + k * 205, 120);
      g.bezierCurveTo(CX + k * 180, 190, CX + k * 120, 252, CX + k * 38, 262);
      g.fill();
      g.beginPath();
      g.moveTo(CX + k * 150, 330);
      g.bezierCurveTo(CX + k * 190, 380, CX + k * 205, 440, CX + k * 190, 520);
      g.bezierCurveTo(CX + k * 182, 445, CX + k * 168, 390, CX + k * 150, 330);
      g.fill();
    }
  },
  nami(g) {
    wave(g, 420, 140, 80, false); wave(g, 470, 210, 55, false);
    wave(g, 90, 560, 80, true); wave(g, 170, 610, 60, true); wave(g, 40, 480, 50, true);
  },
  hotaru(g, e) {
    for (const [x, y, r] of [[256, 172, 11], [112, 396, 10], [150, 470, 9], [400, 396, 10], [362, 470, 9], [256, 214, 6]]) {
      for (const c of [g, e]) {
        const grd = c.createRadialGradient(x, y, 0, x, y, r * 2.4);
        grd.addColorStop(0, '#fff6b0'); grd.addColorStop(0.4, '#ffe066'); grd.addColorStop(1, 'rgba(255,224,102,0)');
        c.fillStyle = grd; c.beginPath(); c.arc(x, y, r * 2.4, 0, 7); c.fill();
      }
    }
  },
  yatagarasu(g, e) {
    const grd = g.createRadialGradient(220, 260, 40, CX, 320, 330);
    grd.addColorStop(0, '#3a2f58'); grd.addColorStop(1, '#141020');
    g.fillStyle = grd; g.fillRect(0, 0, TW, TH);
    for (const c of [g, e]) {
      c.fillStyle = '#f3c650';
      c.beginPath(); c.arc(355, 150, 44, 0, 7); c.fill();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.arc(376, 134, 40, 0, 7); c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    e.strokeStyle = 'rgba(170,110,255,.9)'; e.lineWidth = 26; ellipsePath(e); e.stroke();
  },
  byakko(g, e) {
    g.fillStyle = '#5b92d6';
    for (const [y, l, w] of [[190, 110, 14], [265, 85, 11], [470, 110, 14], [545, 90, 12]]) {
      stripe(g, -10, y, l, y + 22, w); stripe(g, TW + 10, y, TW - l, y + 22, w);
    }
    stripe(g, 205, -10, 222, 92, 12); stripe(g, 307, -10, 290, 92, 12);
    stripe(g, 145, 15, 180, 112, 10); stripe(g, 367, 15, 332, 112, 10);
    e.strokeStyle = 'rgba(130,220,255,.85)'; e.lineWidth = 22; ellipsePath(e); e.stroke();
  },
  kagutsuchi(g, e) {
    const grd = g.createRadialGradient(CX, 300, 60, CX, 320, 340);
    grd.addColorStop(0, '#6e2a22'); grd.addColorStop(1, '#2e100c');
    g.fillStyle = grd; g.fillRect(0, 0, TW, TH);
    const r = rnd(11);
    const crack = (x, y, a, len, w, depth) => {
      let px = x, py = y;
      for (let i = 0; i < len; i++) {
        a += (r() - 0.5) * 0.9;
        const nx = px + Math.cos(a) * 26, ny = py + Math.sin(a) * 26;
        for (const [c, lw, col] of [[g, w + 5, '#ff6a1a'], [g, w, '#ffd27a'], [e, w + 7, '#ff7a24'], [e, w, '#ffe0a0']]) {
          c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
          c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
        }
        if (depth < 2 && r() < 0.22) crack(nx, ny, a + (r() < 0.5 ? 0.9 : -0.9), 3 + (r() * 3 | 0), w * 0.7, depth + 1);
        px = nx; py = ny;
      }
    };
    crack(20, 150, 0.35, 7, 5, 0); crack(500, 230, 2.6, 6, 5, 0);
    crack(80, 560, -0.6, 6, 4, 0); crack(470, 600, -2.3, 6, 4, 0); crack(256, -5, 1.4, 4, 4, 0);
    e.strokeStyle = 'rgba(255,110,30,.7)'; e.lineWidth = 18; ellipsePath(e); e.stroke();
  },
  daruma(g) {
    g.fillStyle = '#f6e7cd';
    g.beginPath();
    g.moveTo(CX - 165, 300);
    g.bezierCurveTo(CX - 170, 190, CX + 170, 190, CX + 165, 300);
    g.bezierCurveTo(CX + 165, 410, CX + 110, 470, CX, 472);
    g.bezierCurveTo(CX - 110, 470, CX - 165, 410, CX - 165, 300);
    g.fill();
    g.strokeStyle = '#e8b54e'; g.lineWidth = 14; g.lineCap = 'round';
    for (const k of [-1, 1]) {
      g.beginPath(); g.moveTo(CX + k * 30, 505); g.quadraticCurveTo(CX + k * 70, 560, CX + k * 58, 610); g.stroke();
      g.beginPath(); g.moveTo(CX + k * 95, 495); g.quadraticCurveTo(CX + k * 140, 540, CX + k * 128, 585); g.stroke();
    }
  },
};

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

function forehead(g, e, kind) {
  const y = 104;
  if (kind === 'white') {
    g.fillStyle = '#fbf3ea'; g.strokeStyle = 'rgba(200,150,140,.6)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(CX, y, 15, 34, 0, 0, 7); g.fill(); g.stroke();
    return;
  }
  const gold = kind === 'gold';
  g.fillStyle = gold ? '#c88a1e' : '#b8281a';
  g.beginPath(); g.ellipse(CX, y, 21, 40, 0, 0, 7); g.fill();
  for (const c of [g, e]) {
    c.fillStyle = gold ? '#ffd65a' : '#ff8a2a';
    c.beginPath(); c.ellipse(CX, y + 2, 13, 29, 0, 0, 7); c.fill();
    c.fillStyle = gold ? '#fff2b0' : '#ffd36a';
    c.beginPath(); c.ellipse(CX, y + 4, 5, 14, 0, 0, 7); c.fill();
  }
}

// Visage du style de l'illustration : yeux fermés souriants, joues roses, petit sourire.
function face(g, skin) {
  const ink = skin.eye || '#3b2418';
  g.lineCap = 'round'; g.strokeStyle = ink;
  for (const k of [-1, 1]) {
    const x = CX + k * 84;
    g.lineWidth = 8;
    g.beginPath(); g.moveTo(x - 46, 306); g.quadraticCurveTo(x, 270, x + 46, 306); g.stroke();
    g.lineWidth = 3.5; g.globalAlpha = 0.7;
    g.beginPath(); g.moveTo(x - 36, 284); g.quadraticCurveTo(x, 258, x + 36, 284); g.stroke();
    g.globalAlpha = 1;
  }
  const blush = skin.blush || 'rgba(232,104,104,0.42)';
  for (const k of [-1, 1]) {
    const x = CX + k * 112, y = 388;
    const grd = g.createRadialGradient(x, y, 0, x, y, 52);
    grd.addColorStop(0, blush); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(x - 60, y - 60, 120, 120);
  }
  g.strokeStyle = skin.eye ? ink : '#8a2a1e'; g.lineWidth = 6;
  g.beginPath(); g.arc(CX, 414, 22, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
}

// Ombrage doux de terre cuite vernie (lumière en haut à gauche, bord plus sombre).
function shade(g) {
  let grd = g.createRadialGradient(190, 190, 10, 220, 240, 300);
  grd.addColorStop(0, 'rgba(255,255,255,.28)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, TW, TH);
  grd = g.createRadialGradient(CX, 320, 200, CX, 320, 330);
  grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,.22)');
  g.fillStyle = grd; g.fillRect(0, 0, TW, TH);
}

// Renvoie { front, back, emissive, emissiveBack } (toiles) pour un masque du catalogue.
export function paintSkin(skin) {
  const [front, g] = canvas(TW, TH), [emissive, e] = canvas(TW, TH);
  e.fillStyle = '#000'; e.fillRect(0, 0, TW, TH);
  // Le masque regarde vers −z : vue de face, la toile apparaît en miroir. On la peint donc retournée
  // pour retrouver l'orientation de l'illustration (lune de Yatagarasu en haut à droite, etc.).
  for (const c of [g, e]) { c.translate(TW, 0); c.scale(-1, 1); }
  g.fillStyle = skin.base; g.fillRect(0, 0, TW, TH);
  PAINT[skin.paint]?.(g, e);
  shade(g);
  forehead(g, e, skin.mark);
  face(g, skin);

  // Revers (le côté que l'on voit pendant la course) : même motif, sans visage, liseré d'or.
  const [back, b] = canvas(256, 320), [emissiveBack, eb] = canvas(256, 320);
  eb.fillStyle = '#000'; eb.fillRect(0, 0, 256, 320);
  b.save(); eb.save();
  for (const c of [b, eb]) { c.translate(256, 0); c.scale(-0.5, 0.5); }
  b.fillStyle = skin.base; b.fillRect(0, 0, TW, TH);
  PAINT[skin.paint]?.(b, eb);
  shade(b);
  b.restore(); eb.restore();
  b.fillStyle = 'rgba(20,10,5,.12)'; b.fillRect(0, 0, 256, 320);
  b.strokeStyle = '#e8b85a'; b.lineWidth = 7;
  b.beginPath(); b.ellipse(128, 160, 123, 155, 0, 0, 7); b.stroke();
  return { front, back, emissive, emissiveBack, glow: !!(skin.fx || skin.paint === 'hotaru') };
}
