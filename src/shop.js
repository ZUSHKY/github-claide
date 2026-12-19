// Boutique de masques : catalogue filtrable, aperçu 3D (Kõra tourne sur lui-même dans le décor),
// achat avec les pièces ramassées en course, équipement gratuit des masques possédés.
import { SKINS, TRAILS, RARITY, wallet, skinById, itemById } from './skins.js';

const $ = (id) => document.getElementById(id);
const COIN = '<img src="assets/ui-coin.webp" alt="">';
const fmt = (n) => n.toLocaleString('fr-FR');
const LOCK = '<svg class="lock" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
// Couleur du kanji d'une vignette de traînée : sombre sur les teintes claires, blanc sinon.
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
// Vignette animée d'une traînée (filets de couleur qui défilent derrière l'idéogramme).
export const trailThumb = (s, cls = 'thumb trail-thumb') =>
  `<span class="${cls}" style="--c1:${s.c1};--c2:${s.c2};--ink:${(lum(s.c1) + lum(s.c2)) / 2 > 0.62 ? '#3b2414' : '#fff'}"><i></i><i></i><b>${s.k || s.jp}</b></span>`;

export class Shop {
  // kora : personnage (aperçu) ; sound : bruitages ; onClose : retour au menu.
  // onTrail(id) : aperçu de la traînée sur Kõra.
  constructor({ kora, sound, onClose, onTrail }) {
    this.kora = kora; this.sound = sound; this.onClose = onClose; this.onTrail = onTrail || (() => {});
    this.el = $('screen-shop');
    this.grid = $('shop-grid');
    this.btn = $('shop-buy');
    this.cat = 'mask';     // rayon : 'mask' (masques) ou 'trail' (traînées)
    this.filter = 'all';   // rareté affichée dans le rayon
    this.selected = wallet.equipped;
    this.confirmTimer = 0;
    this.spinFrom = 0;   // instant où l'aperçu a commencé à tourner (de face)

    $('shop-back').onclick = () => { this.sound.click(); this.close(); };
    $('shop-cats').onclick = (e) => {
      const b = e.target.closest('button'); if (!b || b.dataset.c === this.cat) return;
      this.sound.click();
      this.setCat(b.dataset.c);
    };
    $('shop-filters').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      this.sound.click();
      this.filter = b.dataset.f;
      for (const x of $('shop-filters').children) x.classList.toggle('on', x === b);
      this.renderGrid();
    };
    this.grid.onclick = (e) => {
      const c = e.target.closest('.skin-card'); if (!c) return;
      this.select(c.dataset.id);
    };
    this.btn.onclick = () => this.action();
    $('unlock').onclick = () => this.closeUnlock();
    this.updatePurse();
  }

  get isOpen() { return !this.el.classList.contains('hidden'); }

  open() {
    this.sound.shopOpen();
    document.body.classList.add('shop-open');
    this.el.classList.remove('hidden');
    this.setCat('mask');
    this.grid.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  }

  close() {
    this.closeUnlock(true);
    this.el.classList.add('hidden');
    document.body.classList.remove('shop-open');
    this.kora.setSkin(skinById(wallet.equipped));   // l'aperçu redevient le masque et la traînée équipés
    this.onTrail(wallet.trail);
    this.onClose();
  }

  // fx : 'gain' (pièces gagnées) ou 'spend' (achat) pour une petite animation.
  updatePurse(fx) {
    $('purse-coins').textContent = fmt(wallet.coins);
    const p = $('purse');
    p.classList.remove('pop', 'spend'); void p.offsetWidth;
    if (fx) p.classList.add('pop');
    if (fx === 'spend') p.classList.add('spend');
  }

  // Change de rayon : on revient à « Tous » et on sélectionne l'objet porté de ce rayon.
  setCat(cat) {
    this.cat = cat; this.filter = 'all';
    this.cancelConfirm();
    for (const x of $('shop-cats').children) x.classList.toggle('on', x.dataset.c === cat);
    // Seules les raretés présentes dans ce rayon sont proposées.
    const items = this.items();
    for (const x of $('shop-filters').children) {
      const f = x.dataset.f;
      x.classList.toggle('on', f === 'all');
      x.classList.toggle('hidden', f !== 'all' && !items.some((s) => this.matches(s, f)));
    }
    this.selected = cat === 'trail' ? wallet.trail : wallet.equipped;
    this.renderGrid();
    this.renderInfo();
    this.grid.scrollTop = 0;
  }

  items() { return this.cat === 'trail' ? TRAILS : SKINS; }
  matches(s, f) { return f === 'all' || s.rarity === f || (f === 'common' && s.rarity === 'origin'); }

  // still : met à jour les cartes sans rejouer leur animation d'entrée.
  renderGrid(still = false) {
    this.grid.classList.toggle('still', still);
    const list = this.items().filter((s) => this.matches(s, this.filter));
    this.grid.innerHTML = list.map((s, i) => {
      const own = wallet.owned.has(s.id), eq = this.isEquipped(s);
      const price = own ? `<span class="pr own">${eq ? 'Équipé' : 'Possédé'}</span>`
        : `<span class="pr${wallet.coins < s.price ? ' poor' : ''}">${COIN}${fmt(s.price)}</span>`;
      return `<button class="skin-card r-${s.rarity}${s.id === this.selected ? ' sel' : ''}" data-id="${s.id}" style="--i:${i}" aria-label="${s.name}">
        ${eq ? '<span class="badge">✓</span>' : own ? '' : LOCK}
        ${s.trail ? trailThumb(s)
          : `<span class="thumb"><img class="mask" src="assets/skins/${s.id}.webp" alt="" loading="lazy" decoding="async"></span>`}
        <span class="nm">${s.name}</span>${price}</button>`;
    }).join('');
  }

  isEquipped(s) { return s.trail ? wallet.trail === s.id : wallet.equipped === s.id; }

  refreshCards() {
    for (const c of this.grid.children) c.classList.toggle('sel', c.dataset.id === this.selected);
  }

  select(id) {
    if (id === this.selected) return;
    const s = itemById(id);
    this.selected = id;
    this.cancelConfirm();
    this.sound.select(RARITY[s.rarity].order);
    this.refreshCards();
    this.renderInfo();
  }

  renderInfo() {
    const s = itemById(this.selected);
    // Une traînée s'essaie avec le masque porté ; un masque, avec la traînée portée.
    this.kora.setSkin(s.trail ? skinById(wallet.equipped) : s);
    this.onTrail(s.trail ? s.id : wallet.trail);
    this.spinFrom = performance.now() / 1000;
    $('shop-jp').textContent = s.jp;
    $('shop-name').textContent = s.name;
    const tag = $('shop-rarity');
    tag.textContent = RARITY[s.rarity].label;
    tag.className = `rarity-tag r-${s.rarity}`;
    $('shop-desc').textContent = s.desc;
    const info = $('shop-info');
    info.classList.remove('swap'); void info.offsetWidth; info.classList.add('swap');
    this.renderButton();
  }

  renderButton() {
    const s = itemById(this.selected), b = this.btn;
    b.className = 'shop-btn';
    if (this.isEquipped(s) && s.trail && s.id !== 'notrail') { b.classList.add('unequip'); b.innerHTML = 'Équipée ✓ · Retirer'; }
    else if (this.isEquipped(s)) { b.classList.add('done'); b.innerHTML = s.trail ? 'Aucune traînée ✓' : 'Équipé ✓'; }
    else if (wallet.owned.has(s.id)) { b.classList.add('equip'); b.innerHTML = 'Équiper'; }
    else if (wallet.coins < s.price) {
      b.classList.add('poor');
      b.innerHTML = `Il manque <span class="price">${COIN}${fmt(s.price - wallet.coins)}</span>`;
    } else if (this.confirmTimer) {
      b.classList.add('confirm'); b.innerHTML = `Confirmer l'achat <span class="price">${COIN}${fmt(s.price)}</span>`;
    } else b.innerHTML = `Acheter <span class="price">${COIN}${fmt(s.price)}</span>`;
  }

  cancelConfirm() { clearTimeout(this.confirmTimer); this.confirmTimer = 0; }

  action() {
    const s = itemById(this.selected);
    // Une traînée portée se retire d'un appui (Kõra garde son masque).
    if (this.isEquipped(s) && s.trail && s.id !== 'notrail') {
      wallet.unequipTrail();
      this.sound.click();
      this.renderGrid(true); this.renderButton();
      return;
    }
    if (this.isEquipped(s)) { this.sound.click(); return; }
    if (wallet.owned.has(s.id)) {
      wallet.equip(s.id);
      this.sound.equip();
      this.renderGrid(true); this.renderButton();
      return;
    }
    if (wallet.coins < s.price) {
      this.sound.denied();
      this.btn.classList.remove('shake'); void this.btn.offsetWidth; this.btn.classList.add('shake');
      return;
    }
    // Premier appui : demande de confirmation (évite les achats par erreur).
    if (!this.confirmTimer) {
      this.sound.click();
      this.confirmTimer = setTimeout(() => { this.confirmTimer = 0; this.renderButton(); }, 3000);
      this.renderButton();
      return;
    }
    this.cancelConfirm();
    if (wallet.buy(s.id) !== 'ok') { this.renderButton(); return; }
    wallet.equip(s.id);   // un masque (ou une traînée) tout juste acheté est porté aussitôt
    this.updatePurse('spend');
    this.renderGrid(true); this.renderButton();
    if (s.rarity === 'legendary') this.showUnlock(s);
    else {
      this.sound.buy();
      const st = $('stamp'); st.classList.remove('go'); void st.offsetWidth; st.classList.add('go');
    }
    this.kora.celebrate();
  }

  showUnlock(s) {
    this.sound.legendary();
    const u = $('unlock');
    u.style.setProperty('--aura', s.trail ? s.c1 : s.aura);
    $('unlock-kicker').textContent = s.trail ? 'Traînée légendaire' : 'Masque légendaire';
    $('unlock-img').classList.toggle('hidden', !!s.trail);
    $('unlock-trail').innerHTML = s.trail ? trailThumb(s, 'trail-thumb unlock-trail') : '';
    if (!s.trail) $('unlock-img').src = `assets/skins/${s.id}.webp`;
    $('unlock-jp').textContent = s.jp;
    $('unlock-name').textContent = s.name;
    const sp = $('unlock-sparks');
    sp.innerHTML = Array.from({ length: 28 }, (_, i) => {
      const a = i / 28 * Math.PI * 2, d = 120 + Math.random() * 220;
      return `<i style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d).toFixed(0)}px;animation-delay:${(0.9 + Math.random() * 0.5).toFixed(2)}s"></i>`;
    }).join('');
    u.classList.remove('hidden');
    this.unlockAt = performance.now();
  }

  closeUnlock(force = false) {
    const u = $('unlock');
    if (u.classList.contains('hidden')) return;
    if (!force && performance.now() - this.unlockAt < 1200) return;   // laisse l'animation se jouer
    u.classList.add('hidden');
    if (!force) this.sound.click();
  }
}
