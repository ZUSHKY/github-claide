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
    const produits = (await this.ctx.storage.get('produits')) ?? {};
    return { ...meta, coches, pesees, produits };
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
      case 'produit': {
        // Le foyer retient quel article de la liste correspond à un code-barres scanné.
        const ean = texte(a.ean, 14), item = texte(a.item, 80), kcal = nombre(a.kcal100, 0, 1000);
        if (!/^\d{8,14}$/.test(ean) || kcal === undefined) return { erreur: 'produit' };
        const produits = (await this.ctx.storage.get('produits')) ?? {};
        if (item) produits[ean] = { item, nom: texte(a.nom, 80), kcal100: kcal, le: Date.now() };
        else delete produits[ean];
        const cles = Object.keys(produits);
        if (cles.length > 600) cles.sort((x, y) => produits[x].le - produits[y].le).slice(0, cles.length - 600).forEach((k) => delete produits[k]);
        await this.ctx.storage.put('produits', produits);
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

/** Fiche produit depuis Open Food Facts, réduite à ce que l'appli affiche, gardée 7 jours en cache. */
async function produit(ean, ctx) {
  const cache = caches.default, cle = new Request('https://cache.poids-chiche/produit/v2/' + ean) // changer v2 quand le format de la fiche change;
  const deja = await cache.match(cle);
  if (deja) return deja;
  const champs = 'product_name,product_name_fr,generic_name_fr,brands,quantity,nutriscore_grade,categories_tags,nutriments,image_front_small_url';
  let r;
  try {
    r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=${champs}`, {
      headers: { 'user-agent': 'PoidsChiche/1.0 (https://poids-chiche.zushky.workers.dev)' },
    });
  } catch { return json({ erreur: 'off' }, 502); }
  if (!r.ok && r.status !== 404) return json({ erreur: 'off' }, 502);
  const d = await r.json().catch(() => ({}));
  const p = d.status === 1 ? d.product ?? {} : null, n = p?.nutriments ?? {};
  const kcal = Number(n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : NaN));
  const corpsRep = p ? {
    ean, trouve: true,
    nom: texte(p.product_name_fr || p.product_name, 120), generique: texte(p.generic_name_fr, 120),
    marque: texte(p.brands, 80), quantite: texte(p.quantity, 40),
    kcal100: Number.isFinite(kcal) ? Math.round(kcal) : null,
    prot100: Number.isFinite(Number(n.proteins_100g)) ? Math.round(Number(n.proteins_100g) * 10) / 10 : null,
    nutriscore: /^[a-e]$/.test(p.nutriscore_grade ?? '') ? p.nutriscore_grade : null,
    image: /^https:\/\/images\.openfoodfacts\.org\/[\w./-]+$/.test(p.image_front_small_url ?? '') ? p.image_front_small_url : null,
    categories: (p.categories_tags ?? []).filter((c) => /^(en|fr):/.test(c)).slice(0, 30).map((c) => c.slice(3).replaceAll('-', ' ')).join(', '),
  } : { ean, trouve: false };
  const rep = json(corpsRep);
  rep.headers.set('cache-control', 'public, max-age=604800');
  ctx.waitUntil(cache.put(cle, rep.clone()));
  rep.headers.set('cache-control', 'no-store');
  return rep;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/healthz') return new Response('ok');
    const pr = url.pathname.match(/^\/api\/produit\/(\d{8,14})$/);
    if (pr) return req.method === 'GET' ? produit(pr[1], ctx) : json({ erreur: 'methode' }, 405);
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
