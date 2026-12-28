/** Géométrie sur la carte : distances, tracé d'un itinéraire, position le long de ce tracé. */
export interface Point { lat: number; lon: number }
export interface Projection { s: number; ecart: number; i: number; cap: number; lat: number; lon: number }

const R = 6_371_000, RAD = Math.PI / 180;

export function distance(a: Point, b: Point): number {
  const dl = (b.lat - a.lat) * RAD, dn = (b.lon - a.lon) * RAD;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dn / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Cap en degrés, 0 = nord, 90 = est. */
export function cap(a: Point, b: Point): number {
  const y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}
/** Tracé compressé de Valhalla (6 décimales). */
export function decoder(texte: string, decimales = 6): Point[] {
  const f = 10 ** decimales, out: Point[] = [];
  let i = 0, lat = 0, lon = 0;
  const lire = () => { let r = 0, d = 0, b: number; do { b = texte.charCodeAt(i++) - 63; r |= (b & 31) << d; d += 5; } while (b >= 32 && i < texte.length); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < texte.length) { lat += lire(); lon += lire(); out.push({ lat: lat / f, lon: lon / f }); }
  return out;
}
/** Distance parcourue depuis le départ, pour chaque point du tracé. */
export function cumuler(l: Point[]): number[] {
  const c = [0];
  for (let i = 1; i < l.length; i++) c.push(c[i - 1] + distance(l[i - 1], l[i]));
  return c;
}
/** Premier indice dont la distance cumulée dépasse s. */
function indice(c: number[], s: number): number {
  let a = 0, b = c.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (c[m] < s) a = m + 1; else b = m; }
  return a;
}
/** Point du tracé situé à s mètres du départ. */
export function auMetre(l: Point[], c: number[], s: number): Point & { cap: number } {
  const i = Math.max(1, Math.min(l.length - 1, indice(c, s))), a = l[i - 1], b = l[i] ?? a, d = c[i] - c[i - 1];
  const t = d > 0 ? Math.max(0, Math.min(1, (s - c[i - 1]) / d)) : 0;
  return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, cap: cap(a, b) };
}
/** Point du tracé le plus proche de p, cherché entre les distances de et a. */
export function projeter(p: Point, l: Point[], c: number[], de = 0, a = Infinity): Projection {
  const kx = Math.cos(p.lat * RAD) * R * RAD, ky = R * RAD;
  let best: Projection = { s: 0, ecart: Infinity, i: 0, cap: 0, lat: l[0].lat, lon: l[0].lon };
  for (let i = Math.max(1, indice(c, de)); i < l.length && c[i - 1] <= a; i++) {
    const A = l[i - 1], B = l[i];
    const ax = (A.lon - p.lon) * kx, ay = (A.lat - p.lat) * ky, dx = (B.lon - A.lon) * kx, dy = (B.lat - A.lat) * ky;
    const n = dx * dx + dy * dy, t = n > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / n)) : 0;
    const e = Math.hypot(ax + dx * t, ay + dy * t);
    if (e < best.ecart) best = { s: c[i - 1] + (c[i] - c[i - 1]) * t, ecart: e, i, cap: 0, lat: A.lat + (B.lat - A.lat) * t, lon: A.lon + (B.lon - A.lon) * t };
  }
  if (best.i) best.cap = cap(l[best.i - 1], l[best.i]);
  return best;
}
/** Boîtes [sud, ouest, nord, est] qui couvrent le tracé avec une marge : une par tronçon. */
export function boites(l: Point[], c: number[], troncon: number, marge: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  let debut = 0;
  while (debut < l.length - 1) {
    let i = debut, s = 90, n = -90, o = 180, e = -180;
    for (; i < l.length; i++) {
      const p = l[i];
      s = Math.min(s, p.lat); n = Math.max(n, p.lat); o = Math.min(o, p.lon); e = Math.max(e, p.lon);
      if (i > debut && c[i] - c[debut] >= troncon) break;
    }
    const my = marge / (R * RAD), mx = my / Math.cos(((s + n) / 2) * RAD);
    out.push([s - my, o - mx, n + my, e + mx]);
    debut = Math.min(i, l.length - 1);
  }
  return out;
}
/** Tracé compressé, l'inverse de `decoder`. */
export function encoder(l: Point[], decimales = 5): string {
  const f = 10 ** decimales; let out = '', a = 0, b = 0;
  const e = (v: number) => { let x = v < 0 ? ~(v << 1) : v << 1, r = ''; while (x >= 32) { r += String.fromCharCode((32 | (x & 31)) + 63); x >>= 5; } return r + String.fromCharCode(x + 63); };
  for (const p of l) { const la = Math.round(p.lat * f), lo = Math.round(p.lon * f); out += e(la - a) + e(lo - b); a = la; b = lo; }
  return out;
}
/** Allège un tracé (Douglas-Peucker) jusqu'à `max` points, en gardant sa forme. */
export function alleger(l: Point[], max = 300): Point[] {
  if (l.length <= max) return l;
  for (let tolerance = 15; ; tolerance *= 1.8) {
    const garde = new Uint8Array(l.length), pile: [number, number][] = [[0, l.length - 1]]; garde[0] = garde[l.length - 1] = 1;
    while (pile.length) {
      const [i, j] = pile.pop()!, A = l[i], B = l[j], kx = Math.cos(A.lat * RAD) * R * RAD, ky = R * RAD, dx = (B.lon - A.lon) * kx, dy = (B.lat - A.lat) * ky, n = dx * dx + dy * dy;
      let pire = 0, k = -1;
      for (let m = i + 1; m < j; m++) { const x = (l[m].lon - A.lon) * kx, y = (l[m].lat - A.lat) * ky, t = n ? Math.max(0, Math.min(1, (x * dx + y * dy) / n)) : 0, d = Math.hypot(x - dx * t, y - dy * t); if (d > pire) { pire = d; k = m; } }
      if (pire > tolerance) { garde[k] = 1; pile.push([i, k], [k, j]); }
    }
    const out = l.filter((_, i) => garde[i]); if (out.length <= max) return out;
  }
}
