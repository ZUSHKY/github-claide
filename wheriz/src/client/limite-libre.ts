/** La limitation quand on roule sans destination. On n'interroge le service qu'en changeant de tronçon, jamais à chaque seconde. */
import { distance } from './geo.ts';
import type { Fix } from './guidage.ts';
import type { Troncon } from './itineraire.ts';

const PAUSE = 5000, PAUSE_ERREUR = 20_000;
const ecartCap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

export class LimiteLibre {
  /** Limitation affichable, 0 si on ne sait pas. */ kmh = 0;
  /** Change à chaque nouvelle zone : sert à n'annoncer un excès qu'une fois. */ zone = 0;
  private pts: Fix[] = [];
  private parcouru = 0;
  private connu: { a: number; reste: number; cap: number | null } | null = null;
  private enCours = false;
  private pasAvant = 0;
  private tour = 0;
  constructor(private chercher: (p: Fix[]) => Promise<Troncon | null>, private suite: () => void) {}
  oublier() { this.tour++; this.enCours = false; this.pts = []; this.connu = null; this.kmh = 0; }

  noter(f: Fix): void {
    const d = this.pts.at(-1);
    if (f.precision > 40) return;
    if (d) {
      const m = distance(d, f);
      if (m > 500 || f.t - d.t > 60_000) { this.oublier(); this.pts = [f]; return; }
      if (m < 10) return;
      this.parcouru += m;
    }
    this.pts = [...this.pts, f].slice(-8);
    const c = this.connu, depuis = c ? this.parcouru - c.a : Infinity;
    const tourne = !!c && c.cap !== null && f.cap !== null && ecartCap(c.cap, f.cap) > 40 && depuis > 25;
    // Mieux vaut ne rien afficher qu'une limitation d'une autre rue.
    if (c && (depuis > c.reste + 80 || (tourne && depuis > 60)) && this.kmh) { this.kmh = 0; this.suite(); }
    if (this.pts.length < 3 || this.enCours || f.t < this.pasAvant || !(!c || tourne || depuis > c.reste + 12)) return;
    void this.demander(f);
  }
  private async demander(f: Fix) {
    const tour = this.tour, a = this.parcouru;
    this.enCours = true; this.pasAvant = f.t + PAUSE;
    try {
      const r = await this.chercher(this.pts);
      if (tour !== this.tour) return;
      this.connu = { a, reste: r ? r.reste : 60, cap: f.cap };
      const kmh = r?.kmh ?? 0;
      if (kmh !== this.kmh) { this.kmh = kmh; this.zone++; this.suite(); }
    } catch { if (tour === this.tour) this.pasAvant = f.t + PAUSE_ERREUR; } finally { if (tour === this.tour) this.enCours = false; }
  }
}
