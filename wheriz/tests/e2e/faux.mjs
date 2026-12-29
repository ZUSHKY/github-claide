/** Faux services, au format des vrais : les essais ne dépendent d'aucun serveur extérieur. */
const R = 6371000 * Math.PI / 180;
export const dist = (a, b) => Math.hypot((b.lat - a.lat) * R, (b.lon - a.lon) * R * Math.cos(a.lat * Math.PI / 180));
function encoder(l) {
  let out = '', a = 0, b = 0;
  const e = (v) => { let x = v < 0 ? ~(v << 1) : v << 1, r = ''; while (x >= 32) { r += String.fromCharCode((32 | (x & 31)) + 63); x >>= 5; } return r + String.fromCharCode(x + 63); };
  for (const p of l) { const la = Math.round(p.lat * 1e6), lo = Math.round(p.lon * 1e6); out += e(la - a) + e(lo - b); a = la; b = lo; }
  return out;
}
function leg(a, b, sansPeage) {
  const N = 400, bosse = sansPeage ? -0.12 : 0.06, pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t + Math.sin(t * Math.PI) * bosse * Math.min(1, dist(a, b) / 2e5) }; });
  const total = pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0) / 1000, v = sansPeage ? 65 : 108;
  const M = [[0, 1, 'Conduisez vers le sud sur Rue de Rivoli.', ['Rue de Rivoli']], [6, 10, 'Tournez à droite sur Quai de Bercy.', ['Quai de Bercy'], { lanes: [{ directions: 2 }, { directions: 66, active: 64 }, { directions: 64, valid: 64 }] }], [14, 26, 'Au rond-point, prenez la 2e sortie sur D 906.', ['D 906'], { roundabout_exit_count: 2 }], [15, 27, 'Quittez le rond-point sur D 906.', ['D 906']],
    [30, 18, 'Prenez la bretelle à droite vers A 6 : Lyon.', sansPeage ? ['N 7'] : ['A 6', 'E 15'], { sign: { exit_number_elements: [{ text: '12' }], exit_toward_elements: [{ text: 'Lyon' }, { text: 'Évry' }] } }], [380, 21, 'Prenez la sortie à gauche.', ['N 7']], [N, 4, 'Vous êtes arrivé à destination.', []]];
  return { pts, total, s: total / v * 3600, shape: encoder(pts), maneuvers: M.map(([i, type, instruction, street_names, x], k) => { const l = ((M[k + 1]?.[0] ?? N) - i) / N * total; return { type, instruction, street_names, begin_shape_index: i, length: l, time: l / v * 3600, toll: !sansPeage && i === 30, verbal_transition_alert_instruction: instruction, verbal_pre_transition_instruction: instruction, ...x }; }) };
}
export const compteur = { routes: 0, limites: 0, ici: 0, demandes: [] };
export async function brancher(ctx, o = {}) {
  await ctx.route(/^https:\/\//, async (r) => {
    const u = new URL(r.request().url()), json = (x, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) });
    if (u.host === 'tiles.openfreemap.org') return u.pathname === '/planet' ? json({ tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/x/{z}/{x}/{y}.pbf'], maxzoom: 14 }) : r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '' });
    if (u.host === 'valhalla1.openstreetmap.de') {
      if (o.panneRoute?.()) return json({ error: 'non' }, 503);
      if (u.pathname === '/trace_attributes' && JSON.parse(r.request().postData()).shape) { compteur.ici++; return json({ edges: [{ speed_limit: 30, length: 0.1, source_percent_along: 0, target_percent_along: 0.1 }], matched_points: [{ type: 'matched', edge_index: 0, distance_along_edge: 0.1 }] }); }
      if (u.pathname === '/trace_attributes') { compteur.limites++; return json({ edges: [{ speed_limit: 50, begin_shape_index: 0 }, { speed_limit: 80, begin_shape_index: 14 }, { begin_shape_index: 25 }, { speed_limit: 90, begin_shape_index: 30 }] }); }
      const d = JSON.parse(u.searchParams.get('json')); 
      if (u.pathname === '/sources_to_targets' && d.sources.length * d.targets.length > 100) return json({ error: 'trop' }, 400);
      if (u.pathname === '/sources_to_targets') return json({ sources_to_targets: d.sources.map((a) => d.targets.map((b) => { const k = dist(a, b) / 1000 * 1.05; return { distance: k, time: k / 95 * 3600 }; })) });
      compteur.routes++; compteur.demandes.push(d);
      const sp = d.costing_options.auto.use_tolls === 0, legs = d.locations.slice(1).map((p, i) => leg(d.locations[i], p, sp));
      return json({ trip: { legs, summary: { length: legs.reduce((a, l) => a + l.total, 0), time: legs.reduce((a, l) => a + l.s, 0) } } });
    }
    if (u.host === 'data.geopf.fr') {
      if (u.searchParams.get('index') === 'poi') return json({ features: [['Équipement de transport', 48.86, 2.36], ['Parking Rivoli', 48.857, 2.353], ['Parking Lointain', 45, 2.3]].map(([toponym, lat, lon]) => ({ type: 'Feature', geometry: { coordinates: [lon, lat] }, properties: { toponym, category: ['parking', 'transport'], city: ['Paris'], postcode: ['75004'], _type: 'poi' } })) });
      const q = u.searchParams.get('q').toLowerCase(), l = [{ name: 'Lyon', city: 'Lyon', postcode: '69001', context: '69, Rhône, Auvergne-Rhône-Alpes', c: [4.8357, 45.764] }, { name: '12 Rue de Lyon', city: 'Paris', postcode: '75012', context: '75, Paris', c: [2.3705, 48.8478] }, { name: 'Melun', city: 'Melun', postcode: '77000', context: '77, Seine-et-Marne', c: [2.6608, 48.5406] }];
      return json({ features: l.filter((x) => x.name.toLowerCase().includes(q)).map(({ c, ...p }) => ({ type: 'Feature', geometry: { coordinates: c }, properties: p })) });
    }
    if (u.host === 'data.economie.gouv.fr') {
      if (u.pathname.endsWith('/records')) return json({ results: [{ prix: 1.8 }] });
      const t = new Date(Date.now() - 3 * 3600e3).toISOString(), c = u.searchParams.get('select').match(/(\w+)_prix/)[1], st = (id, lat, lon, prix, ville, pop = 'R') => ({ id, geom: { lat, lon }, pop, adresse: 'ROUTE DE PARIS', ville, [`${c}_prix`]: prix, [`${c}_maj`]: t });
      if (u.searchParams.get('select').includes('services_service')) { const s = (id, t, nom, prix, sv) => { const lat = 48.8566 - 3.0926 * t; return { ...st(id, lat, 2.3522 + 2.4835 * t + Math.sin(t * Math.PI) * 0.06, prix, 'NEMOURS', 'A'), adresse: `AUTOROUTE A6 - AIRE DE ${nom}`, services_service: sv }; }; return json([s(11, 0.08, 'LISSES', 1.95, ['Toilettes publiques', 'Boutique alimentaire']), s(12, 0.105, 'NEMOURS', 1.99, ['Toilettes publiques', 'Restauration sur place', 'Espace bébé', 'Boutique alimentaire']), s(13, 0.13, 'VILLIERS', 1.85, ['Toilettes publiques', 'Restauration à emporter']), s(14, 0.6, 'TROP LOIN', 1.5, ['Toilettes publiques'])]); }
      return json([st(1, 47.99, 3.12, 1.899, 'NEMOURS', 'A'), st(2, 47.5, 3.52, 1.629, 'AUXERRE'), st(3, 47.0, 3.95, 1.589, 'AVALLON'), st(4, 46.4, 4.4, 1.659, 'MACON'), st(5, 46.4, 6.4, 1.2, 'TROP LOIN'), st(6, 48.87, 2.37, 1.75, 'PARIS')]);
    }
    return r.abort();
  });
}
