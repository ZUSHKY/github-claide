/** Ce que les deux hébergements ont en commun : lecture prudente du réseau et limites contre les abus. */
import { ETAPES, REGLES } from '../shared/config.ts';
import type { C2S } from '../shared/protocol.ts';

export function decode(brut: unknown): C2S | null {
  if (typeof brut !== 'string' || brut.length > 4096) return null;
  try {
    const m = JSON.parse(brut) as C2S;
    return m && typeof m === 'object' && typeof m.t === 'string' ? m : null;
  } catch { return null; }
}

/** Seau à jetons : 15 messages par seconde en régime, 40 en pointe. */
export class Debit {
  private jetons = 40; private dernier = 0;
  ok(t: number): boolean {
    this.jetons = Math.min(40, this.jetons + ((t - (this.dernier || t)) / 1000) * 15);
    this.dernier = t;
    if (this.jetons < 1) return false;
    this.jetons--;
    return true;
  }
}

/** Compte les événements récents d'une adresse : codes erronés, salons créés. */
export class Compteur {
  private l: number[] = [];
  private recents(t: number) { return (this.l = this.l.filter((x) => t - x < REGLES.essaisFenetreMs)); }
  bloque(t: number) { return this.recents(t).length >= REGLES.essaisMax; }
  ajoute(t: number) { if (this.l.length < 1000) this.l.push(t); }
  vide(t: number) { return !this.recents(t).length; }
}

export const PING = 'ping', PONG = 'pong';
export const MESSAGES = {
  introuvable: 'Aucun salon avec ce code. Vérifie les 4 chiffres.',
  bloque: 'Trop d’essais. Attends quelques minutes avant de réessayer.',
  plein: 'Impossible de créer un salon pour l’instant, réessaie.',
};
export const codeAuHasard = (h: () => number) => String(Math.floor(h() * 10_000)).padStart(4, '0');
/** Pour les tests : raccourcit les étapes animées (CADENCE=0.3), jamais le temps de vote. Une seule fois par processus. */
let accelere = false;
export function cadencer(c: number): void {
  if (accelere || !(c > 0 && c < 1)) return;
  accelere = true;
  for (const k of Object.keys(ETAPES) as (keyof typeof ETAPES)[]) ETAPES[k] *= c;
}
/** L'adresse publique imposée, sans barre finale. */
export const baseFixe = (v: string | undefined) => (v && /^https?:\/\/[^\s/]+/.test(v.trim()) ? v.trim().replace(/\/+$/, '') : null);
