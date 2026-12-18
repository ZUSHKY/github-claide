// Écrans du classement : choix du nom (une seule fois) et liste des meilleurs scores, avec le masque de chacun.
import { leaderboard as lb, cleanName, nameError } from './leaderboard.js';
import { skinById } from './skins.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('fr-FR');
export const ordinal = (n) => (n === 1 ? '1er' : `${n}ᵉ`);
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export class RankUI {
  // getBest() : meilleur score du téléphone ; getSkin() : masque porté ; onClose : retour au menu.
  constructor({ sound, getBest, getSkin, onClose }) {
    Object.assign(this, { sound, getBest, getSkin, onClose });
    this.enabled = lb.enabled;
    if (!this.enabled) return;
    $('btn-rank').classList.remove('hidden');
    $('rank-back').onclick = () => { this.sound.click(); this.close(); };
    const input = $('name-input');
    $('name-form').onsubmit = (e) => { e.preventDefault(); this.submitName(); };
    input.oninput = () => { $('name-error').textContent = ''; };
    $('name-later').onclick = () => { this.sound.click(); this.hideName(); };
    this.showName();
  }

  refreshTitle() {
    const n = $('title-name');
    n.textContent = lb.name;
    n.classList.toggle('hidden', !lb.hasName);
  }

  // ---------- Nom ----------
  askName() {
    if (!this.enabled || lb.hasName) return false;
    $('screen-name').classList.remove('hidden');
    $('name-error').textContent = '';
    return true;
  }
  hideName() { $('screen-name').classList.add('hidden'); $('name-input').blur(); this.afterName?.(); this.afterName = null; }

  async submitName() {
    const input = $('name-input'), err = $('name-error'), ok = $('name-ok');
    const name = cleanName(input.value);
    const show = (m) => { err.textContent = m; err.classList.remove('shake'); void err.offsetWidth; err.classList.add('shake'); this.sound.denied(); };
    const local = nameError(name);
    if (local) return show(local);
    ok.disabled = true; ok.textContent = 'Un instant…';
    const res = await lb.register(name, this.getBest(), this.getSkin());
    ok.disabled = false; ok.textContent = 'Valider';
    if (res) return show(res);
    this.sound.equip();
    this.refreshTitle();
    this.hideName();
  }

  // ---------- Classement ----------
  get isOpen() { return !$('screen-rank').classList.contains('hidden'); }

  async open() {
    this.sound.shopOpen();
    $('screen-rank').classList.remove('hidden');
    document.body.classList.add('rank-open');
    const list = $('rank-list');
    list.innerHTML = '<li class="rank-empty">Chargement du classement…</li>';
    $('rank-me').textContent = '';
    await lb.submit(this.getBest(), this.getSkin());
    const rows = await lb.fetch();
    if (!this.isOpen) return;
    this.render(rows);
  }

  render(rows) {
    const list = $('rank-list'), me = $('rank-me');
    if (!rows) {
      list.innerHTML = '<li class="rank-empty">Pas de connexion.<br>Le classement s\'affichera dès le retour du réseau.<br><button class="btn ghost" id="rank-retry">Réessayer</button></li>';
      $('rank-retry').onclick = () => { this.sound.click(); this.open(); };
      return;
    }
    if (!rows.length) { list.innerHTML = '<li class="rank-empty">Personne n\'a encore joué.<br>Sois le premier esprit du classement !</li>'; }
    else {
      list.innerHTML = rows.map((p, i) => {
        const mine = p.uid === lb.s.uid, sk = skinById(p.skin);
        return `<li class="rank-row${mine ? ' me' : ''}" style="--i:${i}">
          <span class="rank-pos">${i + 1}</span>
          <img src="assets/skins/${sk.id}.webp" alt="${sk.name}" loading="lazy">
          <span class="rank-name">${esc(p.name)}${mine ? '<small>C\'est toi</small>' : ''}</span>
          <span class="rank-score">${fmt(p.best)}</span></li>`;
      }).join('');
    }
    const r = lb.myRank(rows);
    if (r) {
      me.innerHTML = `Tu es <b>${ordinal(r.rank)}</b> sur ${r.total}`;
      list.querySelector('.me')?.scrollIntoView({ block: 'center' });
    } else if (!lb.hasName) {
      me.innerHTML = '<button class="shop-btn" id="rank-join">Choisir mon nom</button>';
      $('rank-join').onclick = () => {
        this.sound.click();
        this.afterName = () => { if (this.isOpen) this.open(); };
        this.askName();
      };
    } else me.textContent = '';
  }

  close() {
    $('screen-rank').classList.add('hidden');
    document.body.classList.remove('rank-open');
    this.onClose();
  }

  showName() { this.refreshTitle(); this.askName(); }

  // Après une partie : envoie le score puis renvoie { rank, total } (ou null hors connexion).
  async afterGame() {
    if (!this.enabled || !lb.hasName) return null;
    await lb.submit(this.getBest(), this.getSkin());
    const rows = await lb.fetch();
    return lb.myRank(rows);
  }

  sync() { if (this.enabled) lb.submit(this.getBest(), this.getSkin()); }
}
