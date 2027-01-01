/**
 * Menu minceur à deux — serveur Cloudflare.
 * Un foyer = un Durable Object, unique au monde, avec son propre stockage durable.
 * Son nom est l'empreinte SHA-256 du code foyer (calculée sur le téléphone) : sans le code, pas d'accès.
 */
import { DurableObject } from 'cloudflare:workers';

const EMPREINTE = /^[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CORPS = 16_000;

const json = (d, status = 200) => new Response(JSON.stringify(d), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nombre = (v, min, max) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Math.round(Number(v) * 10) / 10;
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
};
const dateOk = (v) => typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v + 'T12:00:00Z'));
const estLundi = (v) => dateOk(v) && new Date(v + 'T12:00:00Z').getUTCDay() === 1;

export class Foyer extends DurableObject {
  async etat() {
    const meta = await this.ctx.storage.get('meta');
    if (!meta) return null;
    const coches = (await this.ctx.storage.get('coches')) ?? {};
    const liste = await this.ctx.storage.list({ prefix: 'pesee:' });
    const pesees = [...liste.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.cree - b.cree));
    return { ...meta, coches, pesees };
  }

  async creer(c) {
    if (await this.ctx.storage.get('meta')) return { erreur: 'existe' };
    if (!estLundi(c?.debut)) return { erreur: 'debut' };
    const noms = Array.isArray(c?.noms) ? c.noms : [];
    await this.ctx.storage.put('meta', {
      v: 1, cree: Date.now(), debut: c.debut,
      profils: [
        { id: 'a', nom: texte(noms[0], 30) || 'Toi', depart: null, objectif: null },
        { id: 'b', nom: texte(noms[1], 30) || 'Elle', depart: null, objectif: null },
      ],
    });
    return { ok: true };
  }

  async agir(a) {
    const meta = await this.ctx.storage.get('meta');
    if (!meta) return { erreur: 'inconnu' };
    switch (a?.t) {
      case 'coche': {
        const id = texte(a.id, 80);
        if (!id || typeof a.on !== 'boolean') return { erreur: 'coche' };
        const coches = (await this.ctx.storage.get('coches')) ?? {};
        if (a.on) coches[id] = 1; else delete coches[id];
        // On oublie les coches des semaines de plus de 8 semaines.
        const limite = new Date(Date.now() - 56 * 864e5).toISOString().slice(0, 10);
        for (const k of Object.keys(coches)) if (DATE.test(k.slice(0, 10)) && k.slice(0, 10) < limite) delete coches[k];
        await this.ctx.storage.put('coches', coches);
        return { ok: true };
      }
      case 'decocher': {
        const prefixe = texte(a.prefixe, 20);
        if (!prefixe) return { erreur: 'decocher' };
        const coches = (await this.ctx.storage.get('coches')) ?? {};
        for (const k of Object.keys(coches)) if (k.startsWith(prefixe)) delete coches[k];
        await this.ctx.storage.put('coches', coches);
        return { ok: true };
      }
      case 'pesee': {
        const id = texte(a.id, 40);
        const kg = nombre(a.kg, 30, 300), taille = nombre(a.taille, 40, 250);
        if (!/^[a-z0-9-]{6,40}$/i.test(id) || !['a', 'b'].includes(a.p) || !dateOk(a.date) || kg === null || kg === undefined || taille === undefined) return { erreur: 'pesee' };
        const avant = await this.ctx.storage.get('pesee:' + id);
        await this.ctx.storage.put('pesee:' + id, { id, p: a.p, date: a.date, kg, taille, note: texte(a.note, 200), cree: avant?.cree ?? Date.now() });
        return { ok: true };
      }
      case 'supprimer': {
        const id = texte(a.id, 40);
        if (!id) return { erreur: 'supprimer' };
        await this.ctx.storage.delete('pesee:' + id);
        return { ok: true };
      }
      case 'profil': {
        const p = meta.profils.find((x) => x.id === a.id);
        const depart = nombre(a.depart, 30, 300), objectif = nombre(a.objectif, 30, 300);
        if (!p || depart === undefined || objectif === undefined) return { erreur: 'profil' };
        p.nom = texte(a.nom, 30) || p.nom; p.depart = depart; p.objectif = objectif;
        await this.ctx.storage.put('meta', meta);
        return { ok: true };
      }
      case 'debut': {
        if (!estLundi(a.date)) return { erreur: 'debut' };
        meta.debut = a.date;
        await this.ctx.storage.put('meta', meta);
        return { ok: true };
      }
      default: return { erreur: 'action' };
    }
  }
}

async function corps(req) {
  const t = await req.text();
  if (t.length > MAX_CORPS) return null;
  try { return JSON.parse(t); } catch { return null; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/healthz') return new Response('ok');
    const m = url.pathname.match(/^\/api\/foyer\/([^/]+)(?:\/(creer|action))?$/);
    if (!m) {
      if (url.pathname.startsWith('/api/')) return json({ erreur: 'introuvable' }, 404);
      return env.ASSETS.fetch(req);
    }
    const [, empreinte, quoi] = m;
    if (!EMPREINTE.test(empreinte)) return json({ erreur: 'code' }, 400);
    const foyer = env.FOYERS.get(env.FOYERS.idFromName(empreinte));
    if (!quoi) {
      if (req.method !== 'GET') return json({ erreur: 'methode' }, 405);
      const e = await foyer.etat();
      return e ? json(e) : json({ erreur: 'inconnu' }, 404);
    }
    if (req.method !== 'POST') return json({ erreur: 'methode' }, 405);
    const c = await corps(req);
    if (!c) return json({ erreur: 'corps' }, 400);
    const r = quoi === 'creer' ? await foyer.creer(c) : await foyer.agir(c);
    if (r.erreur) return json(r, r.erreur === 'inconnu' ? 404 : r.erreur === 'existe' ? 409 : 400);
    return json(await foyer.etat());
  },
};
