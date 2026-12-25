/**
 * Fabrique les effets sonores du jeu à partir de Mixkit (https://mixkit.co/license/#sfxFree).
 * La licence permet de les utiliser dans un jeu, mais pas de les redistribuer tels quels avec le code source :
 * ils sont donc téléchargés ici, assemblés en une seule piste, et exclus du dépôt. Sans eux, le jeu joue ses sons synthétisés.
 *   npm run sons      (ffmpeg requis)
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** nom dans le jeu : [numéro Mixkit, titre, durée maximale en secondes] */
const SONS = {
  clic: [2364, 'Hard pop click', 0.2],
  mise: [1993, 'Clinking coins', 0.8],
  piece: [2069, 'Winning a coin, video game', 0.7],
  pieces: [1989, 'Money bag drop', 0.6],
  passe: [2575, 'Software interface back', 0.7],
  refus: [950, 'Game show wrong answer buzz', 0.5],
  depart: [3090, 'Game show buzz in', 0.6],
  bois: [2182, 'Wood hard hit', 0.4],
  grave: [2299, 'Short bass hit', 0.9],
  niveau: [2059, 'Game level completed', 3.1],
  bravo: [523, 'Animated small group applause', 3.6],
  trombone: [744, 'Trombone disappoint', 2.5],
  fanfare: [2992, 'Jubilant fanfare music tones', 1.6],
  magie: [2350, 'Magic sparkle whoosh', 1.9],
  carte: [2002, 'Poker card flick', 0.4],
  etoile: [216, 'Arcade game jump coin', 0.2],
  juste: [2870, 'Correct answer tone', 1],
  boum: [2759, 'Arcade game explosion', 1.1],
  tambours: [555, 'Achievement win drums', 4.3],
  foule: [531, 'Birthday crowd party cheer', 5],
  fusee: [2994, 'Clear firework explosions', 2],
  bulle: [2358, 'Long pop', 0.5],
  splat: [2889, 'Funny cartoon fast splat', 0.6],
  rire: [2874, 'Funny cartoon laugh', 0.4],
  claps: [475, 'Small group clapping', 1.6],
  oh: [967, 'Cartoon surprise gasp', 0.4],
  photo: [1430, 'Camera shutter hard click', 0.5],
  chute: [395, 'Cartoon falling whistle', 2.4],
  jackpot: [1928, 'Slot machine win', 3.3],
  boing: [2894, 'Boing hit sound', 0.6],
  metal: [2895, 'Metallic boing hit', 0.6],
  roulement: [566, 'Drum Roll', 5],
};

const tmp = mkdtempSync(join(tmpdir(), 'edc-sons-')), RATE = 44100, BLANC = 0.18;
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 28 });
const morceaux = [], clips = {};
let t = 0.1;
morceaux.push(Buffer.alloc(Math.round(t * RATE) * 2));
for (const [nom, [id, titre, max]] of Object.entries(SONS)) {
  const wav = join(tmp, `${id}.wav`);
  execFileSync('curl', ['-sSf', '--retry', '3', '-o', wav, `https://assets.mixkit.co/active_storage/sfx/${id}/${id}.wav`]);
  const pcm = ff(['-i', wav, '-ac', '1', '-ar', String(RATE), '-af', 'silenceremove=start_periods=1:start_threshold=-42dB', '-f', 's16le', '-']);
  let s = new Int16Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + (pcm.length & ~1)));
  let fin = s.length; while (fin > 1 && Math.abs(s[fin - 1]) < 180) fin--;
  s = s.slice(0, Math.min(fin, Math.round(max * RATE)));
  // Même force perçue pour tous : on vise un niveau moyen commun sur la partie la plus forte, sans saturer.
  const w = Math.min(s.length, Math.round(0.15 * RATE)); let fort = 1, somme = 0, crete = 1;
  for (let i = 0; i < s.length; i++) { somme += s[i] ** 2; if (i >= w) somme -= s[i - w] ** 2; fort = Math.max(fort, somme / w); crete = Math.max(crete, Math.abs(s[i])); }
  const gain = Math.min((32768 * 0.2) / Math.sqrt(fort), (32768 * 0.86) / crete), fondu = Math.min(Math.round(0.06 * RATE), s.length >> 2);
  for (let i = 0; i < s.length; i++) s[i] = Math.round(s[i] * gain * Math.min(1, (s.length - i) / fondu));
  clips[nom] = [+t.toFixed(3), +(s.length / RATE).toFixed(3)];
  morceaux.push(Buffer.from(s.buffer, s.byteOffset, s.byteLength), Buffer.alloc(Math.round(BLANC * RATE) * 2));
  t += s.length / RATE + Math.round(BLANC * RATE) / RATE;
  console.log(`${nom.padEnd(10)} ${String(id).padEnd(5)} ${(s.length / RATE).toFixed(2)} s  gain ×${gain.toFixed(2)}  ${titre}`);
}
const brut = join(tmp, 'tout.raw'), dossier = 'public/sons', sortie = join(tmp, 'effets.mp3');
writeFileSync(brut, Buffer.concat(morceaux));
ff(['-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', brut, '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', sortie]);
const data = readFileSync(sortie), nom = `effets-${createHash('sha1').update(data).digest('hex').slice(0, 8)}.mp3`;
if (!existsSync(dossier)) mkdirSync(dossier, { recursive: true });
for (const f of readdirSync(dossier)) if (/^effets-.*\.mp3$/.test(f)) unlinkSync(join(dossier, f));
writeFileSync(join(dossier, nom), data);
writeFileSync('src/client/sons.json', JSON.stringify({ url: `/sons/${nom}`, clips }, null, 1) + '\n');
console.log(`\n${dossier}/${nom} : ${(data.length / 1024).toFixed(0)} ko, ${t.toFixed(1)} s`);
