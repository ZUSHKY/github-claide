/** Fabrique, avec le vrai moteur, une situation de chaque écran du jeu. Sert à la galerie visuelle. */
import { writeFileSync } from 'node:fs';
import { Table } from '../unit/table.ts';
import { CHALLENGES } from '../../src/shared/challenges/index.ts';
import { validationOf } from '../../src/shared/challenge.ts';
import type { EventId } from '../../src/shared/config.ts';

const NOMS = ['Léa', 'Malik', 'Zoé', 'Tom', 'Inès'];
const out: { nom: string; vues: unknown[] }[] = [];
const defi = (id: string) => CHALLENGES.find((c) => c.id === id)!;
function table(n = 5, seed = 7) { const t = new Table(seed); NOMS.slice(0, n).forEach((x) => t.join(x)); t.room.connect('tv', { t: 'hello', role: 'screen', token: 'x'.repeat(30) }); return t; }
function photo(nom: string, t: Table, joueurs = ['Léa', 'Malik', 'tv']) { t.room.push(false); out.push({ nom, vues: joueurs.map((j) => t.view(j)) }); }
function jusqua(id: string, seed = 7) {
  const t = table(5, seed); t.say('Léa', { t: 'settings', patch: { events: false } }).say('Léa', { t: 'start' });
  t.p('Malik').balance = 1450; t.p('Tom').balance = 80; t.p('Léa').powers = ['assurance', 'double', 'temps']; t.p('Malik').powers = ['blocage'];
  t.next(defi(id)); return t;
}
const gagne = (t: Table) => t.bid('Zoé', 50).bid('Malik', 100).bid('Léa', 200).until('ready');
{
  const t = table(3); photo('salon', t); t.join('Tom').join('Inès'); for (const n of NOMS.slice(1, 4)) t.say(n, { t: 'ready', v: true }); photo('salon-plein', t);
  for (let i = 0; i < 11; i++) t.join(`Joueur ${i}`, `p${i}`); photo('salon-16', t); t.say('Léa', { t: 'start' }).until('auction'); t.bid('Malik', 150); photo('encheres-16', t); t.until('ranks'); t.wait(1800); photo('classement-16', t);
}
for (const e of ['inflation', 'aveugle', 'bonus', 'interdit', 'jackpot', 'battle'] as EventId[]) {
  const t = jusqua('geo-02'); t.until('hammer'); t.g.nextEventRound = t.g.round + 1; t.g.eventBag = [e]; t.s.settings.events = true; t.until('event'); t.wait(1800); photo(`evenement-${e}`, t);
  if (e === 'aveugle') { t.until('auction'); t.bid('Malik', 250); photo('encheres-aveugle', t); }
  if (e === 'interdit') { t.until('auction'); photo('encheres-interdit', t); }
  if (e === 'battle') { t.until('challenge'); t.wait(5000); photo('battle', t); t.until('result'); photo('battle-resultat', t); }
}
{ const t = jusqua('mystere-08'); t.g.auction = null; t.s.phase = 'reveal'; photo('annonce-mystere', t); }
{ const t = jusqua('humour-02'); t.g.auction = null; t.s.phase = 'reveal'; photo('annonce', t); }
{ const t = jusqua('cinema-02'); t.wait(3000); photo('encheres-vides', t); t.bid('Léa', 100).bid('Malik', 200); t.wait(800); photo('encheres', t); t.say('Malik', { t: 'power', power: 'blocage', target: t.id('Léa') }); photo('encheres-bloque', t); t.wait(3500).bid('Léa', 300); photo('encheres-tete', t); t.until('hammer'); t.wait(1500); photo('adjuge', t); }
{ const t = jusqua('sport-04'); t.wait(20_100); photo('personne', t); }
for (const [nom, id] of [['quiz', 'cinema-02'], ['texte', 'logique-05'], ['estimation', 'estim-03'], ['ordre', 'musique-07'], ['cibles', 'rapide-02'], ['reflexe', 'rapide-04'], ['sequence', 'memoire-02'], ['calcul', 'logique-02'], ['taps', 'rapide-06'], ['paires', 'memoire-06'], ['paires-petit', 'memoire-04'], ['oral', 'humour-04'], ['dessin', 'dessin-02'], ['dessin-libre', 'dessin-06'], ['consensus', 'amis-01'], ['duel', 'duel-03'], ['duel-oral', 'duel-07']] as const) {
  const t = gagne(jusqua(id)); photo(`pret-${nom}`, t);
  if (nom === 'duel') { t.say('Léa', { t: 'opponent', id: t.id('Malik') }); photo('pret-duel-choisi', t); }
  if (nom === 'oral') { t.say('Léa', { t: 'power', power: 'double' }).say('Léa', { t: 'power', power: 'assurance' }); photo('pret-pouvoirs', t); }
  t.say('Léa', { t: 'go' }).until('challenge'); t.wait(nom === 'cibles' || nom === 'reflexe' ? 6200 : nom === 'sequence' ? 3700 : 5000);
  if (nom === 'dessin') t.say('Malik', { t: 'guess', text: 'licorne' }).say('Tom', { t: 'guess', text: 'un camion' });
  if (nom === 'taps') t.say('Léa', { t: 'input', d: { game: 'taps', count: 31 } });
  photo(`defi-${nom}`, t);
  if (nom === 'quiz') { t.say('Léa', { t: 'input', d: { game: 'quiz', idx: 0, choice: 1 } }); photo('defi-quiz-reponse', t); }
  if (validationOf(t.g.challenge!.body) === 'vote') { t.until('vote'); photo(`vote-${nom}`, t); if (nom === 'oral') { t.say('Malik', { t: 'vote', ok: true }).say('Zoé', { t: 'vote', ok: false }).say('Tom', { t: 'vote', ok: true }).say('Inès', { t: 'vote', ok: false }).until('judge'); photo('egalite', t); } }
  t.until('result'); photo(`resultat-${nom}`, t);
  if (nom === 'oral') { t.until('ranks'); t.wait(2000); photo('classement', t); t.g.paused = true; photo('pause', t); t.say('Léa', { t: 'end' }); photo('podium', t); }
}
{ const t = gagne(jusqua('humour-01')); t.say('Léa', { t: 'go' }).until('vote'); for (const n of NOMS.slice(1)) t.say(n, { t: 'vote', ok: true }); t.g.challenge!.difficulty = 3; t.p('Léa').powers = []; t.until('result'); photo('resultat-gagne', t); }
for (const teams of [2, 4]) {
  const t = table(teams === 2 ? 5 : 5); for (let i = 0; i < teams; i++) t.join(`Ami ${i}`, `m${i}`);
  t.say('Léa', { t: 'settings', patch: { mode: 'equipes', teams, events: false } }); photo(`equipes-salon-${teams}`, t);
  t.say('Léa', { t: 'start' }).wait(2500); photo(`equipes-intro-${teams}`, t);
  t.p('Léa').powers = ['vol', 'miroir', 'sabotage']; t.next(defi('dessin-01')); t.bid('Zoé', 100).bid('Malik', 200); photo(`equipes-encheres-${teams}`, t);
  t.until('ready'); photo(`equipes-pret-${teams}`, t); t.say('Malik', { t: 'go' }).wait(5000); photo(`equipes-dessin-${teams}`, t);
  t.until('ranks').wait(1800); photo(`equipes-classement-${teams}`, t); t.say('Léa', { t: 'end' }).wait(4000); photo(`equipes-missions-${teams}`, t); t.until('podium'); photo(`equipes-podium-${teams}`, t);
}
{ const t = gagne(jusqua('cinema-02')); t.p('Léa').powers = ['moitie', 'temps', 'miroir']; t.say('Léa', { t: 'go' }).wait(4000).say('Léa', { t: 'power', power: 'moitie' }); photo('quiz-moitie', t); }
{ const t = gagne(jusqua('humour-04')); t.p('Malik').powers = ['sabotage', 'vol']; photo('pret-sabotage', t); t.say('Léa', { t: 'end' }).wait(5000); photo('missions', t); }
{ const t = jusqua('geo-01'); t.wait(500); for (const p of t.s.players) if (p.name !== 'Tom') p.photo = 1; photo('selfies-encheres', t); t.bid('Malik', 150); photo('selfies-encheres-2', t); t.until('ranks').wait(1800); photo('selfies-classement', t); t.say('Léa', { t: 'end' }).until('podium'); photo('selfies-podium', t); }
{ const t = table(5); for (const p of t.s.players) if (p.name !== 'Tom') p.photo = 1; photo('selfies-salon', t); }
{ const t = jusqua('cinema-02'); t.g.round = t.g.totalRounds / 2; t.until('cap'); t.wait(1800); photo('cap', t); t.g.round = t.g.totalRounds; t.next(defi('geo-13')); photo('corse-vides', t); t.bid('Malik', 250); photo('corse', t); }
for (const [n, id] of [['taps', 'rapide-06'], ['reflexe', 'rapide-04'], ['suite', 'memoire-02'], ['duel', 'duel-03'], ['mystere', 'mystere-08']] as const) { const t = jusqua(id); t.bid('Malik', 150); photo(`gain-${n}`, t); }
{ const t = jusqua('humour-02'); t.g.reward = 800; t.p('Léa').balance = 800; t.p('Malik').balance = 3000; t.bid('Malik', 150); photo('cher', t); t.wait(200); t.g.auction!.leaderId = t.id('Zoé'); t.bid('Malik', 790); photo('cher-tout', t); }
{ const t = jusqua('humour-02'); t.p('Léa').balance = 0; t.g.auction!.blind = true; t.g.event = 'aveugle'; photo('cher-aveugle', t); }
{ const t = jusqua('humour-02'); t.g.reward = 800; t.p('Léa').balance = 800; t.bid('Malik', 100).bid('Léa', 250); photo('gain-800', t); }
{ const t = jusqua('humour-02'); t.g.auction!.blind = true; t.g.event = 'aveugle'; t.bid('Léa', 250); photo('aveugle-scelle', t); }
writeFileSync(process.argv[2]!, JSON.stringify(out));
