import { TEAMS } from '../../shared/config.ts';
import type { PlayerView, RoomView } from '../../shared/protocol.ts';
import { Avatar } from '../art/Avatar.tsx';
import { Icone } from '../art/Icone.tsx';

/** Un camp : une équipe et sa cagnotte, ou un joueur seul. Les classements affichent des camps. */
export interface Camp { id: string; nom: string; balance: number; rank: number; team: number | null; membres: PlayerView[] }

export const enEquipes = (room: RoomView) => room.settings.mode === 'equipes';
export const allie = (room: RoomView, a: PlayerView | undefined, b: PlayerView | undefined): boolean =>
  !!a && !!b && (a.id === b.id || (enEquipes(room) && a.team !== null && a.team === b.team));

export function camps(room: RoomView): Camp[] {
  const tous = room.players;
  const l: Camp[] = enEquipes(room)
    ? TEAMS.map((t, i) => ({ t, i, m: tous.filter((p) => p.team === i) })).filter((x) => x.m.length)
      .map(({ t, i, m }) => ({ id: `equipe-${i}`, nom: t.label, balance: m[0]!.balance, rank: m[0]!.rank, team: i, membres: m }))
    : tous.map((p) => ({ id: p.id, nom: p.name, balance: p.balance, rank: p.rank, team: null, membres: [p] }));
  return l.sort((a, b) => a.rank - b.rank);
}

export const Blason = ({ team, className = '' }: { team: number | null; className?: string }) =>
  (team === null || !TEAMS[team] ? null : <span className={`blason ton-${TEAMS[team].color} ${className}`}><Icone id={TEAMS[team].icon} /></span>);

/** Le visage d'un camp : l'avatar du joueur, ou le blason suivi des coéquipiers. */
export function TeteCamp({ c, max = 4 }: { c: Camp; max?: number }) {
  if (c.team === null) return <Avatar id={c.membres[0]!.avatar} />;
  return <span className="tete-camp"><Blason team={c.team} /><span className="grappe">{c.membres.slice(0, max).map((p) => <Avatar key={p.id} id={p.avatar} />)}{c.membres.length > max && <em>+{c.membres.length - max}</em>}</span></span>;
}
