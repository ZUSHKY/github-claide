/** « Suis-moi », côté conducteur : publie la position tant que le direct est actif. */
import { codeSuivi, type EtatSuivi, type SuiviC2S, type SuiviS2C } from '../shared/protocole.ts';
import { alleger, encoder, type Point } from './geo.ts';
import { Prise } from './prise.ts';

export class Meneur {
  code: string | null = null;
  proches = 0;
  private prise: Prise | null = null;
  private jeton = '';
  private dernier: EtatSuivi | null = null;
  private trace = '';
  private envoi = 0;
  constructor(private nom: () => string, private change: () => void) {}
  get actif() { return this.code !== null; }
  /** Prépare le lien ; la position ne part qu'une fois le guidage lancé. */
  async ouvrir(): Promise<string> {
    if (this.code) return this.code;
    this.jeton = [...crypto.getRandomValues(new Uint8Array(16))].map((o) => o.toString(16).padStart(2, '0')).join('');
    const code = await codeSuivi(this.jeton); this.code = code;
    this.prise = new Prise(`/ws/s/${code}`, {
      ouverte: () => { this.dire({ t: 'meneur', jeton: this.jeton, nom: this.nom() }); if (this.trace) this.dire({ t: 'trace', trace: this.trace }); if (this.dernier) this.dire({ t: 'etat', e: this.dernier }); },
      recu: (m) => { const x = m as SuiviS2C; if (x.t === 'spectateurs' && x.n !== this.proches) { this.proches = x.n; this.change(); } },
      perdue: () => undefined,
    });
    this.change();
    return code;
  }
  private dire(m: SuiviC2S) { return this.prise?.envoyer(m) ?? false; }
  tracer(l: Point[]) { if (!this.actif) return; this.trace = encoder(alleger(l)); this.dire({ t: 'trace', trace: this.trace }); }
  publier(e: EtatSuivi) { if (!this.actif) return; this.dernier = e; if (Date.now() - this.envoi < 2500) return; this.envoi = Date.now(); this.dire({ t: 'etat', e }); }
  finir(arrive: boolean) { if (!this.actif) return; this.dire({ t: 'fini', arrive }); this.prise?.fermer(); this.prise = null; this.code = null; this.proches = 0; this.dernier = null; this.trace = ''; this.envoi = 0; this.change(); }
}
