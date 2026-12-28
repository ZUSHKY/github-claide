/** D'où vient la position : le GPS du téléphone, ou un trajet simulé pour essayer l'app dans son canapé. */
import { auMetre, cap, distance } from './geo.ts';
import type { Fix } from './guidage.ts';
import type { Route } from './itineraire.ts';
type Suite = (f: Fix) => void;
export class Position {
  dernier: Fix | null = null;
  refusee = false;
  private reel: Fix | null = null;
  simulation: { facteur: number; s: number } | null = null;
  private veille: number | null = null;
  private horloge: number | undefined;
  constructor(private suite: Suite, private souci: (refus: boolean) => void) {}
  demarrer(): void {
    if (this.veille !== null || !navigator.geolocation) { if (!navigator.geolocation) this.souci(true); return; }
    this.veille = navigator.geolocation.watchPosition((p) => {
      this.refusee = false;
      const c = p.coords, a = this.reel;
      const f: Fix = { lat: c.latitude, lon: c.longitude, precision: c.accuracy, vitesse: c.speed, cap: c.heading !== null && !Number.isNaN(c.heading) ? c.heading : null, t: p.timestamp };
      // Certains téléphones ne donnent ni vitesse ni cap : on les déduit du déplacement.
      if (a && f.t > a.t) {
        const d = distance(a, f), dt = (f.t - a.t) / 1000;
        if (f.vitesse === null && dt < 10 && f.precision < 50) f.vitesse = d / dt;
        if (f.cap === null) f.cap = d > 8 ? cap(a, f) : a.cap;
      }
      this.reel = f;
      if (this.simulation) return;
      this.dernier = f; this.suite(f);
    }, (e) => {
      this.refusee = e.code === e.PERMISSION_DENIED;
      if (this.refusee) { if (this.veille !== null) navigator.geolocation.clearWatch(this.veille); this.veille = null; }
      this.souci(this.refusee);
    }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20_000 });
  }
  simuler(r: Route, facteur = 5): void {
    this.arreterSimulation();
    const sim = (this.simulation = { facteur, s: 0 });
    let t = Date.now();
    const pas = () => {
      const n = Date.now(), dt = Math.min(2000, n - t) / 1000; t = n;
      let m = r.manoeuvres[0];
      for (const x of r.manoeuvres) if (x.s <= sim.s) m = x;
      const v = Math.max(5, Math.min(36, m.temps > 0 ? m.longueur / m.temps : 8));
      sim.s = Math.min(r.longueur, sim.s + v * dt * sim.facteur);
      const p = auMetre(r.ligne, r.cumul, sim.s);
      this.dernier = { ...p, vitesse: sim.s >= r.longueur ? 0 : v, precision: 5, t: n }; this.suite(this.dernier);
    };
    pas(); this.horloge = window.setInterval(pas, 500);
  }
  arreterSimulation(): void { clearInterval(this.horloge); if (this.simulation) { this.simulation = null; this.dernier = this.reel; } }
}
