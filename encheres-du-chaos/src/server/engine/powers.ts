import { POWER_IDS, RULES, type PowerId } from '../../shared/config.ts';
import type { Room } from './room.ts';
import type { Game, Player } from './state.ts';
import { CHALLENGES } from '../../shared/challenges/index.ts';
import { isDuel } from '../../shared/challenge.ts';
import { halve } from './games.ts';
import { pick, type Rng } from './rng.ts';

interface Ctx { room: Room; g: Game; p: Player; target: Player | null; now: number }
interface Effect {
  /** Carte jouée contre quelqu'un : un Miroir peut la retourner. Renvoie la victime. */
  victim?(c: Ctx): Player | null;
  /** Ce qui se passe quand un Miroir la retourne. Par défaut, l'effet frappe celui qui l'a jouée. */
  mirrored?(c: Ctx): void;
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
        : g.bonusMs >= RULES.timeBonusMs ? 'Ce défi a déjà été rallongé.' : null,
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
    victim: ({ target }) => target,
    refuse: ({ room, g, p, target }) => {
      if (room.s.phase !== 'auction' || !g.auction) return 'Cette carte se joue pendant les enchères.';
      if (g.auction.blind) return 'Impossible pendant des enchères à l’aveugle.';
      if (!target || room.sameTeam(target, p)) return 'Choisis un adversaire.';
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
  vol: {
    victim: ({ target }) => target,
    // Jamais pendant les enchères : la mise en tête doit toujours pouvoir être payée.
    refuse: ({ room, p, target }) =>
      !['reveal', 'ready', 'ranks'].includes(room.s.phase) ? 'Cette carte se joue à la présentation d’un défi, pendant la préparation ou au classement.'
        : !target || room.sameTeam(target, p) ? 'Choisis un adversaire.' : target.balance <= 0 ? `${target.name} n’a plus rien à voler.` : null,
    apply: ({ room, p, target }) => {
      const n = Math.min(RULES.stealCoins, target!.balance);
      room.credit(target!, -n); room.credit(p, n);
    },
  },
  sabotage: {
    victim: ({ room, g }) => room.player(g.performerId),
    refuse: ({ room, g, p, now }) => {
      const who = room.player(g.performerId);
      if (!['ready', 'challenge'].includes(room.s.phase) || !who || room.sameTeam(who, p)) return 'Cette carte se joue contre le candidat, pendant sa préparation ou son défi.';
      if (isDuel(g.challenge!.body)) return 'Impossible de saboter un duel.';
      if (g.sabotaged) return 'Ce défi est déjà saboté.';
      if (room.s.phase === 'challenge' && (room.s.phaseEndsAt! - now < 6000)) return 'Trop tard, c’est presque fini.';
      return null;
    },
    apply: ({ room, g }) => { g.sabotaged = true; room.addTime(-Math.round(g.challenge!.seconds * 1000 * RULES.sabotageRate)); },
    // Retourné, le sabotage offre au candidat le temps qu'il devait lui prendre.
    mirrored: ({ room, g }) => { g.sabotaged = true; room.addTime(Math.round(g.challenge!.seconds * 1000 * RULES.sabotageRate)); },
  },
  miroir: {
    refuse: () => 'Garde-la en main : elle se déclenche toute seule quand on te vise.',
    apply: () => {},
  },
  moitie: {
    refuse: ({ room, g, p }) => {
      const d = g.sessions[p.id]?.data;
      if (room.s.phase !== 'challenge' || g.performerId !== p.id || d?.game !== 'quiz') return 'Cette carte se joue pendant ton propre quiz.';
      return d.qs[d.idx]?.out ? 'Deux réponses sont déjà rayées.' : g.sessions[p.id]!.done ? 'Le quiz est terminé.' : null;
    },
    apply: ({ room, g, p }) => { halve(g.sessions[p.id]!, room.rng); },
  },
  pactole: {
    refuse: ({ room, g }) =>
      !['reveal', 'auction'].includes(room.s.phase) || !g.challenge ? 'Cette carte se joue quand un défi est présenté ou aux enchères.'
        : g.bonanza ? 'La récompense est déjà gonflée.' : null,
    apply: ({ g }) => { g.bonanza = true; g.reward += Math.round((g.baseReward * RULES.bonanzaRate) / 5) * 5; },
  },
};

/** Tire une carte utile dans cette partie. */
export function drawPower(room: Room, rng: Rng): PowerId {
  const cats = room.s.settings.categories;
  const quiz = CHALLENGES.some((c) => c.body.kind === 'quiz' && cats.includes(c.category));
  return pick(rng, POWER_IDS.filter((p) => (p !== 'espion' || cats.includes('mystere')) && (p !== 'moitie' || quiz)));
}
