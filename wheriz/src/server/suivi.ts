/** « Suis-moi » : une personne publie sa position, les autres regardent. Tout reste en mémoire. */
import { codeSuivi, COULEURS, OUBLI_MS, type EtatSuivi, type SuiviC2S, type SuiviS2C } from '../shared/protocole.ts';
import { nombre, ouNul, texte } from './convoi.ts';

const MAX_PROCHES = 30;
function lireEtat(v: unknown): EtatSuivi | null {
  const e = v as EtatSuivi | null, coord = (p: { lat: unknown; lon: unknown } | null | undefined) => !!p && nombre(p.lat, -90, 90) && nombre(p.lon, -180, 180);
  if (!e || typeof e !== 'object' || !coord(e) || !coord(e.but) || !nombre(e.arrivee, 0, 1e14) || !nombre(e.reste, 0, 2e7)) return null;
  return { lat: e.lat, lon: e.lon, cap: ouNul(e.cap, 0, 360), ville: texte(e.ville, 60), but: { lat: e.but.lat, lon: e.but.lon }, arrivee: e.arrivee, reste: e.reste, simule: e.simule === true, couleur: nombre(e.couleur, 0, COULEURS - 1) ? Math.floor(e.couleur) : 1, fait: ouNul(e.fait, 0, 2e7) ?? 0 };
}
export class Suivi {
  private meneur: string | null = null;
  private proches = new Map<string, number>();
  private nom = '';
  private etat: EtatSuivi | null = null;
  private trace = '';
  private version = 0;
  private fini: 'arrive' | 'arrete' | null = null;
  private vu = 0;
  constructor(private code: string, private o: { envoyer(cx: string, m: SuiviS2C): void; fermer(cx: string): void; maintenant(): number }) {}

  get vide(): boolean { return !this.meneur && !this.proches.size; }
  private effacer() { this.etat = null; this.trace = ''; this.version++; }
  menage(): boolean {
    if (this.meneur || (!this.etat && !this.trace) || this.o.maintenant() - this.vu < OUBLI_MS) return false;
    this.effacer(); return true;
  }
  async recevoir(cx: string, m: SuiviC2S): Promise<boolean> {
    if (m.t === 'voir') {
      if (cx === this.meneur || this.proches.has(cx)) return false;
      if (this.proches.size >= MAX_PROCHES) { this.o.envoyer(cx, { t: 'fin' }); this.o.fermer(cx); return false; }
      this.proches.set(cx, -1); return true;
    }
    if (m.t === 'meneur') {
      if (typeof m.jeton !== 'string' || !/^[0-9a-f]{32}$/.test(m.jeton) || (await codeSuivi(m.jeton)) !== this.code) { this.o.envoyer(cx, { t: 'fin' }); this.o.fermer(cx); return false; }
      const ancien = this.meneur; this.meneur = cx; this.proches.delete(cx);
      if (ancien && ancien !== cx) this.o.fermer(ancien);
      this.nom = texte(m.nom, 16) || 'Ton proche'; this.fini = null; this.vu = this.o.maintenant();
      return true;
    }
    if (cx !== this.meneur) return false;
    this.vu = this.o.maintenant();
    switch (m.t) {
      case 'etat': { const e = lireEtat(m.e); if (!e || this.fini) return false; this.etat = e; return true; }
      case 'trace': if (typeof m.trace !== 'string' || !/^[?-~]{0,6000}$/.test(m.trace) || this.fini) return false; this.trace = m.trace; this.version++; return true;
      // Trajet terminé : la position et le tracé disparaissent aussitôt.
      case 'fini': this.fini = m.arrive === true ? 'arrive' : 'arrete'; this.effacer(); return true;
      default: return false;
    }
  }
  couper(cx: string): boolean {
    if (cx === this.meneur) { this.meneur = null; this.vu = this.o.maintenant(); return true; }
    return this.proches.delete(cx);
  }
  diffuser(): void {
    if (this.meneur) this.o.envoyer(this.meneur, { t: 'spectateurs', n: this.proches.size });
    for (const [cx, vue] of this.proches) {
      this.o.envoyer(cx, { t: 'suivi', v: { nom: this.nom, enLigne: !!this.meneur, vu: this.vu, maintenant: this.o.maintenant(), etat: this.etat, fini: this.fini, ...(vue !== this.version ? { trace: this.trace } : {}) } });
      this.proches.set(cx, this.version);
    }
  }
}
