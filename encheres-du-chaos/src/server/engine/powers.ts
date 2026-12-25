import { POWER_IDS, RULES, type PowerId } from '../../shared/config.ts';
import type { Room } from './room.ts';
import type { Game, Player } from './state.ts';
import { pick, type Rng } from './rng.ts';

interface Ctx { room: Room; g: Game; p: Player; target: Player | null; now: number }
interface Effect {
  /** Raison du refus, ou null si la carte peut être jouée maintenant. */
  refuse(c: Ctx): string | null;
  apply(c: Ctx): void;
}

const beforeStart = ({ room, g, p }: Ctx) =>
  room.s.phase !== 'ready' || g.performerId !== p.id ? 'Cette carte se joue après avoir remporté un défi, avant de commencer.' : null;

/** L'effet de chaque carte. Une nouvelle carte = une entrée ici et une dans shared/config.ts. */
export const POWER_EFFECTS: Record<PowerId, Effect> = {
  assurance: {
    refuse: (c) => beforeStart(c) ?? (c.g.insured ? 'Ce défi est déjà assuré.' : null),
    apply: ({ g }) => { g.insured = true; },
  },
  temps: {
    refuse: ({ room, g, p }) =>
      g.performerId !== p.id || !['ready', 'challenge'].includes(room.s.phase) ? 'Cette carte se joue avant ou pendant ton propre défi.'
        : g.bonusMs > 0 ? 'Ce défi a déjà été rallongé.' : null,
    apply: ({ room }) => room.addTime(RULES.timeBonusMs),
  },
  double: {
    refuse: (c) => beforeStart(c) ?? (c.g.doubled ? 'C’est déjà double ou rien.' : c.g.event === 'jackpot' ? 'Impossible de doubler un jackpot.' : null),
    apply: ({ g }) => { g.doubled = true; },
  },
  change: {
    refuse: (c) => beforeStart(c) ?? (c.g.event === 'jackpot' ? 'Impossible d’échanger un jackpot.' : null),
    apply: ({ room }) => room.swapChallenge(),
  },
  espion: {
    refuse: ({ room, g, p }) =>
      !['reveal', 'auction'].includes(room.s.phase) || g.challenge?.category !== 'mystere' ? 'Cette carte se joue quand un défi mystère est présenté.'
        : g.spies.includes(p.id) ? 'Tu connais déjà ce défi.' : null,
    apply: ({ g, p }) => { g.spies.push(p.id); },
  },
  blocage: {
    refuse: ({ room, g, p, target }) => {
      if (room.s.phase !== 'auction' || !g.auction) return 'Cette carte se joue pendant les enchères.';
      if (g.auction.blind) return 'Impossible pendant des enchères à l’aveugle.';
      if (!target || target.id === p.id) return 'Choisis un adversaire.';
      if (g.auction.blockedOnce.includes(target.id)) return `${target.name} a déjà été bloqué pendant cette manche.`;
      if (g.auction.passed.includes(target.id) || !g.auction.eligible.includes(target.id)) return `${target.name} ne participe pas à cette enchère.`;
      return null;
    },
    apply: ({ room, g, target, now }) => {
      g.auction!.blocked[target!.id] = now + RULES.blockMs;
      g.auction!.blockedOnce.push(target!.id);
      // Le joueur bloqué garde toujours une seconde pour répondre, si le plafond de prolongation le permet.
      room.extendAuction(now + RULES.blockMs + 1500);
    },
  },
};

/** Tire une carte utile dans cette partie. */
export function drawPower(room: Room, rng: Rng): PowerId {
  const mystery = room.s.settings.categories.includes('mystere');
  return pick(rng, POWER_IDS.filter((p) => p !== 'espion' || mystery));
}
