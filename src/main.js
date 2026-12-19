// Kõra — boucle principale : course, virages, sauts, glissades, collisions, caméra, écrans.
import * as THREE from 'three';
import { Input } from './input.js';
import { Kora } from './kora.js';
import { Atmosphere, U } from './atmosphere.js';
import { Distant, Petals, DIM_PARTICLES, THEMES, DIM_THEME } from './scenery.js';
import { Track, Storm, LanternLights, W, LANES, DIRS, rightOf, yawOf } from './world.js';
import { Birds, Dragon } from './fauna.js';
import { Sparkles, WindStreaks } from './fx.js';
import { Sound } from './audio.js';
import { Renderer } from './render.js';
import { loadAssets } from './assets.js';
import { texturesLoaded } from './pbr.js';
import { Kitsune } from './kitsune.js';
import { wallet, skinById } from './skins.js';
import { Shop } from './shop.js';
import { RankUI, ordinal } from './rankui.js';
import { POWER, PowerFx } from './pickups.js';
import { Trail } from './trails.js';
import { KITES, LEGENDS, FOX_LORE, ENDING } from './story.js';
import {
  progress, saveProgress, kitesFound, secretUnlocked, missionText, missionList, missionsStartRun, missionEvent,
  missionsEndRun, missionsTryLevelUp, today, dailyBest, dailyRecord, seededRandom,
} from './progress.js';

// ---------- Réglages du gameplay ----------
// Vitesse : part de 11 m/s et monte en douceur vers 23 m/s sans jamais l'atteindre (courbe qui s'aplatit) :
// ≈ 13 m/s à 1000 m, 15 m/s à 2000 m, 17,5 m/s à 4000 m, 20 m/s à 8000 m. Pas d'emballement soudain.
const SPEED_START = 11, SPEED_MAX = 23, SPEED_RAMP = 2470;
const speedAt = (d) => SPEED_START + (SPEED_MAX - SPEED_START) * (1 - Math.exp(-Math.max(0, d) / SPEED_RAMP));
const HOVER = 0.9, SLIDE_Y = 0.4;           // hauteur de vol normale / en glissade
const JUMP_V = 10.5, GRAVITY = 30;
const SLIDE_TIME = 0.65;
const TURN_ZONE = W / 2 + 4.5;              // distance avant le virage où l'on peut tourner
const STUMBLE_TIME = 5;                     // deux chocs dans ce délai = rattrapé par la tempête
const STORM_FAR = 16, STORM_NEAR = 4.2;
const DIM_EVERY = [400, 600];               // un changement de dimension tous les 400 à 600 m (tiré à chaque fois)
const DIM_COUNT = 7;                        // + le Cœur de la Tempête (8e), une fois les 7 cerfs-volants réunis
const FLY_Y = 3.6;                          // hauteur de vol avec le cerf-volant
// Pour tester : index.html?depart=600 démarre la course comme si on avait déjà parcouru 600 m ;
// index.html?dim=3 démarre directement dans la dimension 3 (0 temples, 1 nuages, 2 océan,
// 3 automne, 4 marché nocturne, 5 neige, 6 bambouseraie, 7 Cœur de la Tempête).
const PARAMS = new URLSearchParams(location.search);
const START_DIST = +(PARAMS.get('depart') || 0);
const START_DIM = PARAMS.has('dim') ? Math.max(0, Math.min(DIM_COUNT, +PARAMS.get('dim'))) : null;
// index.html?essai=1 : changements de dimension très rapprochés (tous les 150 m), pour tester.
if (PARAMS.has('essai')) DIM_EVERY.splice(0, 2, 140, 160);

// ---------- Rendu ----------
const canvas = document.getElementById('game');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2200);
const view = new Renderer(canvas, scene, camera);
const renderer = view.renderer;
let baseFov = 72;

function resize() {
  baseFov = innerWidth < innerHeight ? 72 : 58;
  camera.fov = baseFov;
  view.resize();
  // Taille des halos lumineux en pixels
  U.uPointScale.value = innerHeight * view.ratio / (2 * Math.tan(THREE.MathUtils.degToRad(baseFov) / 2));
}
const _viewResize = view.resize.bind(view);
view.resize = () => { _viewResize(); U.uPointScale.value = innerHeight * view.ratio / (2 * Math.tan(THREE.MathUtils.degToRad(baseFov) / 2)); };
addEventListener('resize', resize);

// Grain de papier
(() => {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const g = c.getContext('2d'); const img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 150 + Math.random() * 105;
    img.data[i] = v; img.data[i + 1] = v * 0.97; img.data[i + 2] = v * 0.9; img.data[i + 3] = 40;
  }
  g.putImageData(img, 0, 0);
  document.getElementById('grain').style.background = `url(${c.toDataURL()})`;
})();

// ---------- Chargement des modèles 3D ----------
const playBtn = document.getElementById('btn-play');
playBtn.disabled = true;
{
  let a = 0, b = 0;
  const label = () => { document.getElementById('load-label').textContent = `Chargement ${Math.round((a + b) * 50)} %`; };
  await Promise.all([loadAssets((k) => { a = k; label(); }), texturesLoaded((k) => { b = k; label(); })]);
}
playBtn.disabled = false;
document.getElementById('load-label').classList.add('hidden');

// ---------- Monde ----------
const input = new Input();
const atmosphere = new Atmosphere(scene);
view.attachSun(atmosphere.sun);
view.setupEnvironment(atmosphere.sky);
resize();
const distant = new Distant(scene);
const petals = new Petals(scene);
const lanternLights = new LanternLights(scene);
const track = new Track(scene);
const storm = new Storm(scene);
const kitsune = new Kitsune(storm.group);
const kora = new Kora(scene);
kora.setSkin(skinById(wallet.equipped));
const birds = new Birds(scene);
const dragon = new Dragon(scene);
const powerFx = new PowerFx(scene);
const trail = new Trail(scene, camera, () => view.tier);
trail.set(wallet.trail);
const sparkles = new Sparkles(scene);
scene.add(camera);
const streaks = new WindStreaks(camera);
let shake = 0;
const sound = new Sound();

// ---------- Interface ----------
const $ = (id) => document.getElementById(id);
const ui = {
  hud: $('hud'), dist: $('hud-dist'), threads: $('hud-threads'),
  title: $('screen-title'), pause: $('screen-pause'), over: $('screen-over'),
  vignette: $('storm-vignette'), veil: $('veil'), soundBtn: $('btn-sound'), purse: $('purse'), alert: $('intro-alert'),
  revive: $('screen-revive'), reviveRing: $('revive-ring'), reviveCount: $('revive-count'),
  mult: $('hud-mult'), power: $('hud-power'), toasts: $('toasts'), legends: $('screen-legends'), ending: $('screen-ending'),
};
const show = (el, on) => el.classList.toggle('hidden', !on);
let best = +(localStorage.getItem('kora.best') || 0);
$('title-best').textContent = best;
const vibrate = (ms) => navigator.vibrate?.(ms);

// ---------- État ----------
let state = 'title';   // title | shop | rank | legends | intro | play | pause | dying | revive | over
const idle = () => state === 'title' || state === 'shop' || state === 'rank' || state === 'legends';
let banked = false;    // pièces de la partie déjà versées dans la bourse
// Scène d'ouverture : les kitsune surgissent de la tempête dans le dos de Kõra, il sursaute,
// regarde derrière lui, puis détale ; la caméra passe de face à derrière lui et la partie commence.
const INTRO = { alert: 1.05, dash: 1.95, end: 3.15 };
const INTRO_OFF = PARAMS.get('intro') === '0';
let introT = 0, introSide = 1, introSnap = false, introCue = 0, runIn = 1;
const p = {};
let speed, distance, threads, stormDist, camYaw, koraYaw, deathTimer, deathKind, camK;
let veil = 0, skyAt = 0, combo = 0, lastCoin = -9, dragonTimer = 0, ground = 0;
// Dimensions : on passe de dimFrom à dimTo (blend : 0 → 1). schedule : ordre tiré au sort pour la partie.
let dimFrom = 0, dimTo = 0, blend = 1, baseY = 0, schedule = [];
// Bonus en cours : éventail (secondes), omamori (bouclier), envol (secondes), grace : invincible après un envol ou un bouclier brisé.
const pw = { fan: 0, shield: false, fly: 0, grace: 0 };
let daily = false;          // partie du défi du jour (parcours identique pour tout le monde)
const REVIVE_COST = 150;   // seconde chance : prix en pièces (une fois par partie)
let reviveUsed = false, reviveOffered = false, reviveT = 0, nextMile = 1000, fearCd = 0;
let runDims = 0, cleanFrom = 0, missionAt = 0, foundThisRun = 0, scrollThisRun = false, endingPending = false;

// Chaque partie a son propre enchaînement : on part toujours du monde des temples, puis on change
// de dimension au bout d'une distance tirée entre 350 et 800 m, à chaque fois. On puise dans un « sac »
// qui contient toutes les autres dimensions : on les voit toutes avant d'en revoir une, jamais deux fois
// de suite. On rejoint les nuages par le grand escalier tant que la passerelle est encore au sol,
// ensuite par un portail comme les autres.
function makeSchedule() {
  const list = [];
  let at = -36, cur = 0, raised = false;   // -36 m : longueur du portail, pour arriver dans la nouvelle dimension entre 400 et 600 m
  if (START_DIM !== null && START_DIM !== 0) {
    list.push({ at: -1, dim: START_DIM, kind: START_DIM === 1 ? 'stairs' : 'portal' });
    cur = START_DIM; raised = START_DIM === 1;
  }
  let bag = [];
  for (let i = 0; i < 80; i++) {
    at += DIM_EVERY[0] + Math.random() * (DIM_EVERY[1] - DIM_EVERY[0]);
    if (!bag.length) bag = [...Array(daily || !secretUnlocked() ? DIM_COUNT : DIM_COUNT + 1).keys()].filter((d) => d !== cur).sort(() => Math.random() - 0.5);
    let d = bag.shift();
    if (d === cur) { bag.push(d); d = bag.shift(); }
    const kind = d === 1 && !raised ? 'stairs' : 'portal';
    if (kind === 'stairs') raised = true;
    list.push({ at, dim: d, kind });
    cur = d;
  }
  return list;
}

function setDim(d) {
  if (d === dimTo) return;
  dimFrom = blend > 0.5 ? dimTo : dimFrom; dimTo = d; blend = 0;
}
const curDim = () => (blend > 0.5 ? dimTo : dimFrom);

// Couleur du voile pendant le passage, selon la dimension d'arrivée.
const VEILS = [
  'radial-gradient(ellipse at center, #fff6ea 0%, #fbe8dc 60%, #f0dccf 100%)',
  'radial-gradient(ellipse at center, #fffaf3 0%, #fbeff0 60%, #f3e6ef 100%)',
  'radial-gradient(ellipse at center, #bff4ff 0%, #3aa6c4 55%, #0f4f78 100%)',
  'radial-gradient(ellipse at center, #ffe2b0 0%, #f2964a 55%, #b8442a 100%)',
  'radial-gradient(ellipse at center, #ffb080 0%, #b83a3a 55%, #2a1230 100%)',
  'radial-gradient(ellipse at center, #ffffff 0%, #eef4fb 60%, #d8e4f2 100%)',
  'radial-gradient(ellipse at center, #e8f4ff 0%, #3a6a78 55%, #0c1c38 100%)',
  'radial-gradient(ellipse at center, #fff0c0 0%, #7a4ab8 50%, #160c2a 100%)',
];
const visualOffset = new THREE.Vector3();
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

function reset() {
  distance = START_DIST;
  // Défi du jour : tout le hasard du parcours (dimensions, obstacles, bonus) suit une graine commune.
  const rng = daily ? seededRandom(`kora-${today()}`) : null;
  const saved = Math.random;
  if (rng) Math.random = rng;
  try { schedule = makeSchedule(); } finally { Math.random = saved; }
  skyAt = schedule.find((c) => c.at >= 0)?.at ?? 0;   // premier changement de dimension
  track.reset(difficulty(), START_DIST, schedule, { kites: progress.kites, scrolls: Math.min(2, LEGENDS.length - progress.scrolls) }, rng);
  dimFrom = dimTo = track.startDim; blend = 1; veil = 0;
  baseY = track.baseY;
  dragon.hide(); dragonTimer = 25 + Math.random() * 20;
  Object.assign(p, { seg: 0, s: 2, lx: 0, lane: 1, y: HOVER, vy: 0, air: false, slide: 0, stumble: 0, slow: 0, roll: 0, onIce: false, slipT: 0 });
  speed = speedAt(START_DIST); threads = 0; recordCheered = false; banked = false;
  stormDist = STORM_FAR; runIn = 1; camYaw = koraYaw = 0; deathTimer = 0; camK = 2; deathKind = null;
  visualOffset.set(0, 0, 0);
  Object.assign(pw, { fan: 0, shield: false, fly: 0, grace: 0 });
  runDims = 0; cleanFrom = START_DIST; missionAt = 0; foundThisRun = 0; scrollThisRun = false;
  missionsStartRun();
  reviveUsed = reviveOffered = false; fearCd = 0;
  nextMile = (Math.floor(START_DIST / 1000) + 1) * 1000;
  kora.calm();
  placeKora();
  kora.reset();
}

function worldPos(seg, s, lx, out) {
  out.copy(seg.start).addScaledVector(DIRS[seg.dir], s).addScaledVector(rightOf(seg.dir), lx);
  out.y = seg.groundAt(s);
  return out;
}

function placeKora() {
  const seg = track.segs[p.seg];
  worldPos(seg, p.s, p.lx, tmp);
  ground = tmp.y;
  tmp.add(visualOffset);
  kora.root.position.set(tmp.x, ground + p.y, tmp.z);
  kora.root.rotation.y = koraYaw;
}

const rotY = (x, y, z, a, out) => out.set(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a));
const angleTo = (from, to) => ((to - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

// ---------- Actions ----------
function act(a) {
  const seg = track.segs[p.seg];
  if (seg.transition) return;   // Kõra se laisse porter (escalier, portail)
  if (a === 'left' || a === 'right') {
    const sign = a === 'right' ? 1 : -1;
    if (seg.turn !== 0 && p.s > seg.len - TURN_ZONE && sign === seg.turn) { turn(); sound.turn(sign); }
    else if (p.onIce || !seg.canSwitch(p.s, p.lane, p.lane + sign)) { sound.slip(); p.slipT = 0.35; }   // glace, bifurcation : impossible de changer de voie
    else if (p.lane + sign >= 0 && p.lane + sign <= 2) { p.lane += sign; sound.lane(sign); }
  } else if (pw.fly > 0) {
    // En vol : ni saut ni glissade
  } else if (a === 'up') {
    if (!p.air) { p.air = true; p.vy = JUMP_V; p.slide = 0; sound.jump(); }
  } else if (a === 'down') {
    if (p.air) p.vy = Math.min(p.vy, -18);  // retombe vite
    else sparkles.dust(tmp2.copy(kora.root.position).setY(ground + 0.1), 0.6);
    p.slide = SLIDE_TIME;
    sound.slide();
  }
}

function turn() {
  const seg = track.segs[p.seg], next = track.segs[p.seg + 1];
  const before = worldPos(seg, p.s, p.lx, new THREE.Vector3());
  const rel = tmp2.copy(before).sub(next.start);
  const s = rel.dot(DIRS[next.dir]);
  const lx = Math.max(LANES[0], Math.min(LANES[2], rel.dot(rightOf(next.dir))));
  p.lane = LANES.reduce((best, v, i) => (Math.abs(v - lx) < Math.abs(LANES[best] - lx) ? i : best), 1);
  p.seg++; p.s = s; p.lx = lx;
  // Lisse le "saut" visuel dû au recalage sur la nouvelle ligne droite.
  visualOffset.add(before.sub(worldPos(next, s, lx, tmp)));
  p.seg -= track.ensure(p.seg, difficulty());
  announce(missionEvent('turns'));
}

// Éclats et bruitages propres à l'obstacle heurté.
function hitFx(o) {
  const at = tmp2.copy(kora.root.position);
  if (o.type === 'shoji' || o.type === 'flylant') { sound.tear(); sparkles.puff(at.setY(at.y + 0.6), 0xfff1d8, 12); }
  else if (o.type === 'fence' || o.type === 'barrel' || o.type === 'bamboo') { sound.crack(); sparkles.puff(at, 0xd8c070, 10); }
  else if (o.type === 'pile') { sound.leaves(); sparkles.puff(at.setY(ground + 0.3), 0xf08a3a, 14); }
  else if (o.type === 'fish') sparkles.puff(at, 0xffb070, 10);
  else if (o.type === 'bolt') { sound.thunder(0.8); sparkles.burst(at); }
}

function stumble() {
  vibrate(60);
  sound.stumble();
  shake = 0.5;
  cleanFrom = distance;
  kora.express('dizzy', 1.4);
  if (p.stumble > 0) return die('storm');
  p.stumble = STUMBLE_TIME; p.slow = 0.6;
}

function die(kind) {
  if (state !== 'play' && state !== 'intro') return;
  show(ui.alert, false); runIn = 1;
  state = 'dying'; deathKind = kind; deathTimer = 0;
  kora.express(kind === 'storm' ? 'fear' : 'dizzy', 3);
  vibrate([80, 40, 120]);
  sound.death();
  if (kind === 'rope') p.vy = 5;
}

// Record battu en pleine course : petite fanfare (une seule fois par partie).
let recordCheered = false;
function checkRecord() {
  if (recordCheered || best <= 0) return;
  if (!daily && score() > best) { recordCheered = true; sound.record(); }
}
// Score : (mètres + 10 par pièce) × multiplicateur des missions.
const score = () => Math.floor((Math.floor(distance) + threads * 10) * progress.mult);

// Densité et variété des obstacles : monte lentement (≈ 0,27 à 1000 m, 0,46 à 2000 m, 0,71 à 4000 m).
const difficulty = () => 1 - Math.exp(-Math.max(0, distance) / 1800);

// ---------- Mise à jour ----------
function updatePlay(dt) {
  let a; while ((a = input.take())) act(a);
  let seg = track.segs[p.seg];

  speed = speedAt(distance);
  p.slow = Math.max(0, p.slow - dt);
  const v = speed * (p.slow > 0 ? 0.7 : 1) * runIn;
  p.s += v * dt; distance += v * dt;
  checkRecord();
  if (distance >= nextMile) { milestone(nextMile); nextMile += 1000; }

  // Segment qui continue tout droit : on passe au suivant sans virage.
  if (seg.turn === 0 && p.s >= seg.len) {
    p.s -= seg.len; p.seg++;
    p.seg -= track.ensure(p.seg, difficulty());
    seg = track.segs[p.seg];
    if (seg.transition) {
      sound.setDimension(seg.spec.to); input.clear();
      ui.veil.style.background = VEILS[seg.spec.to];
      runDims++;
      announce(missionEvent('dims', runDims, 'set'));
    }
  }
  // Envol : Kõra prend automatiquement les virages, porté par son cerf-volant.
  if (pw.fly > 0 && seg.turn !== 0 && p.s > seg.len - 1.2 && !seg.transition) { turn(); seg = track.segs[p.seg]; }

  // Escalier ou portail : Kõra se recentre, un voile couvre l'écran et le monde change dessous.
  if (seg.transition) {
    p.lane = 1;
    const k = seg.stairsProgress(p.s);
    if (k > (seg.kind === 'stairs' ? 0.68 : 0.5)) setDim(seg.spec.to);
  }

  // Latéral
  const prevLx = p.lx;
  p.lx += (seg.laneX(p.lane, p.s) - p.lx) * damp(14, dt);   // les voies bougent sur les ponts suspendus
  p.roll = Math.max(-0.5, Math.min(0.5, -(p.lx - prevLx) / dt * 0.05));

  // Vertical
  p.slide = Math.max(0, p.slide - dt);
  p.slipT = Math.max(0, (p.slipT || 0) - dt);
  if (pw.fly > 0) {
    // Porté par le cerf-volant : on reste en l'air, au-dessus des obstacles et des trous.
    p.air = true; p.vy = 0; p.slide = 0;
    p.y += (FLY_Y + Math.sin(performance.now() / 300) * 0.12 - p.y) * damp(3.5, dt);
    pw.fly -= dt;
    // On ne lâche pas le cerf-volant au-dessus d'un trou.
    if (pw.fly <= 0 && [0, 4, 8, 12].some((k) => seg.onGap(p.s + k, seg.laneX(p.lane, p.s + k)))) pw.fly = 0.05;
    if (pw.fly <= 0) { pw.fly = 0; pw.grace = 1.2; sound.powerEnd(); }
  } else if (p.air) {
    p.vy -= GRAVITY * dt; p.y += p.vy * dt;
    if (p.y <= HOVER && !seg.onGap(p.s, p.lx)) {
      p.y = HOVER; p.vy = 0; p.air = false;
      sound.land();
      sparkles.dust(tmp2.copy(kora.root.position).setY(ground + 0.15));
    }
  } else {
    p.y += ((p.slide > 0 ? SLIDE_Y : HOVER) - p.y) * damp(18, dt);
  }

  // Chutes
  if (!p.air && seg.onGap(p.s, p.lx)) return die('fall');
  if (p.air && p.y < -0.5) return die('fall');
  if (seg.turn !== 0 && p.s > seg.len + W / 2 - 0.3) return die('fall');

  // Obstacles
  const bottom = p.y - 0.6;
  const flying = pw.fly > 0, ghost = flying || pw.grace > 0;
  pw.grace = Math.max(0, pw.grace - dt);
  pw.fan = Math.max(0, pw.fan - dt);
  p.onIce = false;
  for (const o of seg.obstacles) {
    if (o.hit || o.off || o.type === 'gap') continue;
    // Obstacle franchi : il compte pour les missions (saut, glissade, barrières).
    if (!o.passed && p.s > o.s + o.half + 0.35) {
      o.passed = true;
      if (o.how === 'jump') { announce(missionEvent('jump')); if (o.type === 'fence') announce(missionEvent('fence')); }
      else if (o.how === 'slide') announce(missionEvent('slide'));
    }
    if (Math.abs(p.s - o.s) > o.half + 0.35) continue;
    if (o.lanes && !o.lanes.some((l) => Math.abs(p.lx - LANES[l]) < 1.05)) continue;
    if (o.ice) { if (!flying) p.onIce = p.s > o.s - o.half && p.s < o.s + o.half; continue; }
    if (ghost) { o.how = null; continue; }    // en vol ou juste après : on passe au travers
    if (o.slide && p.slide > 0) { o.how ??= 'slide'; continue; }   // on passe dessous en glissant
    if (bottom >= o.top) { o.how ??= 'jump'; continue; }          // on passe par-dessus en sautant
    o.hit = true;
    if (pw.shield) {
      // L'omamori absorbe le choc (même un choc fatal) puis se brise.
      pw.shield = false; pw.grace = 1;
      sound.shieldBreak(); vibrate(40); shake = 0.3;
      sparkles.puff(tmp2.copy(kora.root.position), 0xff8a5a, 18);
      continue;
    }
    if (o.kill) return die(o.kill);
    hitFx(o);
    if (!o.soft) stumble();
  }

  // Pièces (l'éventail les attire vers Kõra ; en vol, on les attrape à n'importe quelle hauteur)
  for (const it of seg.items) {
    if (it.taken) continue;
    if (pw.fan > 0 && it.s > p.s - 1 && it.s < p.s + 15) {
      const k = damp(7, dt);
      it.s += (p.s + 0.2 - it.s) * k; it.lx += (p.lx - it.lx) * k; it.y += (p.y - it.y) * k;
    }
    if (Math.abs(p.s - it.s) < 0.9 && Math.abs(p.lx - it.lx) < 0.95 && (flying || Math.abs(p.y - it.y) < 1.0)) {
      it.taken = true; threads++;
      const now = performance.now() / 1000;
      combo = now - lastCoin < 1.2 ? combo + 1 : 0; lastCoin = now;
      sound.coin(combo);
      if (combo === 4 || combo === 10) kora.express('joy');
      checkRecord();
      sparkles.burst(seg.worldOf(it.lx, it.y, it.s));
      announce(missionEvent('coins', threads, 'set'));
      announce(missionEvent('coinsTotal'));
    }
  }

  // Bonus, cerfs-volants sacrés et rouleaux de légende
  for (const it of seg.pickups) {
    if (!it.taken && Math.abs(p.s - it.s) < 1.1 && Math.abs(p.lx - it.lx) < 1.0 && (flying || Math.abs(p.y - it.y) < 1.15)) {
      it.taken = true;
      takePickup(it, seg);
    }
  }

  // Kõra a peur quand un obstacle arrive droit sur lui (ou quand les renards sont sur ses talons).
  fearCd -= dt;
  if (fearCd <= 0 && !kora.feeling && !p.air && p.slide <= 0 && !ghost) {
    const near = (d) => d > 0 && d < speed * 0.42;
    const threat = p.stumble > 0 || seg.gaps.some(([a]) => near(a - p.s))
      || seg.obstacles.some((o) => !o.hit && !o.off && !o.ice && !o.soft && o.type !== 'gap' && near(o.s - o.half - p.s) && (!o.lanes || o.lanes.includes(p.lane)));
    if (threat) { kora.express('fear', 0.75); fearCd = 2.2; }
  }

  // Missions de distance (tous les 10 m)
  if (distance - missionAt >= 10) {
    missionAt = distance;
    announce(missionEvent('run', Math.floor(distance - START_DIST), 'set'));
    announce(missionEvent('clean', Math.floor(distance - cleanFrom), 'set'));
  }

  // Tempête
  p.stumble = Math.max(0, p.stumble - dt);
  const target = p.stumble > 0 ? STORM_NEAR : STORM_FAR;
  stormDist += (target - stormDist) * damp(p.stumble > 0 ? 4 : 0.8, dt);
}

function takePickup(it, seg) {
  const at = seg.worldOf(it.lx, it.y, it.s);
  if (it.kind === 'fan' || it.kind === 'omamori' || it.kind === 'kite') {
    sparkles.burst(at);
    announce(missionEvent('power'));
    kora.express('joy');
    if (it.kind === 'fan') { pw.fan = POWER.fan.time; sound.powerUp(); }
    else if (it.kind === 'omamori') { pw.shield = true; sound.powerUp(); }
    else { pw.fly = POWER.kite.time; p.air = true; p.slide = 0; sound.fly(); }
    toast(`<b>${POWER[it.kind].jp}</b> ${POWER[it.kind].name}`, 'power');
  } else if (it.kind === 'sacred') {
    progress.kites[it.dim] = true; saveProgress(); foundThisRun++;
    sparkles.burst(at); sparkles.burst(at); shake = 0.25; vibrate([30, 30, 60]);
    sound.sacred();
    kora.express('wow', 1.8);
    const k = KITES[it.dim], n = kitesFound();
    toast(`<b style="color:#${k.color.toString(16).padStart(6, '0')}">${k.jp}</b> ${k.name}<small>Cerfs-volants sacrés : ${n} / 7</small>`, 'big');
    if (n === 7 && !progress.ending) { endingPending = true; setTimeout(() => toast('Les sept cerfs-volants sont réunis…', 'big'), 2600); }
  } else if (it.kind === 'scroll') {
    sparkles.burst(at); sound.scroll(); kora.express('wow');
    if (progress.scrolls < LEGENDS.length) {
      const l = LEGENDS[progress.scrolls++]; saveProgress(); scrollThisRun = true;
      toast(`<b>巻</b> Fragment de légende : « ${l.title} »<small>À lire dans le livre des légendes</small>`, 'big');
    }
  }
}

// ---------- Messages en jeu, missions ----------
function toast(html, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = html;
  ui.toasts.append(el);
  while (ui.toasts.children.length > 3) ui.toasts.firstChild.remove();
  setTimeout(() => el.classList.add('out'), kind === 'big' ? 3200 : 2200);
  setTimeout(() => el.remove(), kind === 'big' ? 3700 : 2700);
}
// Missions réussies : on les annonce ; si toute la série est faite, le multiplicateur monte.
function announce(done) {
  if (!done.length) return;
  for (const m of done) toast(`<b>任</b> Mission réussie<small>${missionText(m)}</small>`, 'mission');
  sound.mission(false);
  const mult = missionsTryLevelUp();
  if (mult) {
    setTimeout(() => { toast(`Multiplicateur <b>×${mult}</b>`, 'big'); sound.mission(true); }, 900);
    refreshMult();
  }
}
function refreshMult() {
  ui.mult.textContent = `×${progress.mult}`;
  show(ui.mult, progress.mult > 1);
}

// Pastilles des bonus en cours (avec le temps restant)
let powerKey = '';
function updatePowerHud() {
  const list = [];
  if (pw.fan > 0) list.push(['fan', pw.fan / POWER.fan.time]);
  if (pw.shield) list.push(['omamori', 1]);
  if (pw.fly > 0) list.push(['kite', pw.fly / POWER.kite.time]);
  const key = list.map((l) => l[0]).join();
  if (key !== powerKey) {
    powerKey = key;
    ui.power.innerHTML = list.map(([k]) => `<div class="chip ${k}"><b>${POWER[k].jp}</b><i><u></u></i></div>`).join('');
  }
  list.forEach(([, f], i) => { ui.power.children[i].querySelector('u').style.transform = `scaleX(${f.toFixed(3)})`; });
}

function updateDying(dt) {
  deathTimer += dt;
  if (deathKind === 'fall') {
    p.s += speed * 0.6 * dt * Math.max(0, 1 - deathTimer);
    p.vy -= GRAVITY * dt; p.y += p.vy * dt;
    p.roll += dt * 4;
  } else if (deathKind === 'rope') {
    p.s -= 4 * dt * Math.max(0, 1 - deathTimer * 2);
    p.vy -= GRAVITY * dt; p.y = Math.max(HOVER, p.y + p.vy * dt);
  }
  if (deathKind !== 'fall') stormDist += (1.5 - stormDist) * damp(2.5, dt);
  if (deathTimer > 0.9 && !reviveOffered && !reviveUsed && wallet.coins + threads >= REVIVE_COST) return offerRevive();
  if (deathTimer > 1.4) gameOver();
}

// ---------- Seconde chance ----------
// Une fois par partie, contre des pièces (prises dans la bourse, puis dans celles de la partie) :
// un cerf-volant tire Kõra de là et l'emporte quelques secondes, au-dessus de tout.
function offerRevive() {
  reviveOffered = true;
  state = 'revive'; reviveT = 5;
  $('revive-yes').innerHTML = `Continuer <span class="price"><img src="assets/ui-coin.webp" alt="">${REVIVE_COST}</span>`;
  show(ui.revive, true);
}
function updateRevive(dt) {
  reviveT -= dt;
  ui.reviveRing.style.setProperty('--k', Math.max(0, reviveT / 5).toFixed(3));
  const n = String(Math.max(1, Math.ceil(reviveT)));
  if (ui.reviveCount.textContent !== n) ui.reviveCount.textContent = n;
  if (reviveT <= 0) declineRevive();
}
function declineRevive() {
  if (state !== 'revive') return;
  show(ui.revive, false);
  gameOver();
}
function revive() {
  if (state !== 'revive') return;
  const fromPurse = Math.min(wallet.coins, REVIVE_COST);
  wallet.spend(fromPurse); threads -= REVIVE_COST - fromPurse;
  reviveUsed = true;
  show(ui.revive, false);
  state = 'play'; deathKind = null; deathTimer = 0;
  Object.assign(p, { y: Math.max(p.y, HOVER), vy: 0, air: true, slide: 0, stumble: 0, slow: 0, roll: 0 });
  pw.fly = 2.6; pw.grace = 0;
  stormDist = STORM_FAR;
  input.clear();
  sound.unlock(); sound.revive(); sound.setMode('play'); sound.setDimension(curDim(), false);
  toast('<b>凧</b> Seconde chance !', 'big');
  kora.express('joy', 1.5);
}
$('revive-yes').onclick = revive;
$('revive-no').onclick = () => { sound.click(); declineRevive(); };

// ---------- Paliers (1 000 m, 2 000 m…) : gong, pluie de pétales ----------
const KAN = ['', '', '二', '三', '四', '五', '六', '七', '八', '九'];
let petalTimer = 0;
function milestone(m) {
  const n = m / 1000;
  const jp = n < 10 ? `${KAN[n]}千` : n % 10 === 0 && n < 100 ? `${KAN[n / 10]}万` : '万';
  toast(`<b>${jp}</b> ${m.toLocaleString('fr-FR')} m`, 'milestone');
  sound.milestone();
  kora.express('wow', 1.6);
  sparkles.burst(tmp2.copy(kora.root.position).setY(kora.root.position.y + 1));
  const el = $('petal-rain');
  el.innerHTML = Array.from({ length: 48 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;--d:${(2.4 + Math.random() * 1.8).toFixed(2)}s;--w:${(Math.random() * 1.2).toFixed(2)}s;--x:${(Math.random() * 120 - 60).toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg"></i>`).join('');
  clearTimeout(petalTimer);
  petalTimer = setTimeout(() => { el.innerHTML = ''; }, 5500);
}

let viewShift = 0;
const CAM_LATERAL_LAG = 0.45;   // part du déplacement latéral que la caméra ne suit pas
const camShift = new THREE.Vector3(), camShiftTarget = new THREE.Vector3();
function updateCamera(dt) {
  const seg = track.segs[p.seg];
  const yawTarget = yawOf(seg.dir);
  camYaw += angleTo(camYaw, yawTarget) * damp(state === 'play' ? 7 : 3, dt);
  koraYaw += angleTo(koraYaw, yawTarget) * damp(14, dt);
  visualOffset.multiplyScalar(1 - damp(8, dt));
  placeKora();

  const k = kora.root.position;
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  if (state === 'shop') {
    // Boutique : gros plan de face, Kõra tourne lentement sur lui-même au-dessus du catalogue.
    rotY(0, 0.2, -5.1, camYaw, eye).add(k);
    look.copy(k).add(new THREE.Vector3(0, 0.05, 0));
    camK = 3;
  } else if (state === 'title' || state === 'rank' || state === 'legends') {
    const t = performance.now() / 1000;
    rotY(Math.sin(t * 0.4) * 1.5, 1.4, -4.6, camYaw, eye).add(k);
    look.copy(k).add(new THREE.Vector3(0, 0.6, 0));
    camK = 2;
  } else if (state === 'intro') {
    // De face (trois quarts, la tempête dans le dos de Kõra) → derrière lui, à la place de la caméra de jeu.
    const ss = THREE.MathUtils.smoothstep, t = introT;
    const e = ss(t, INTRO.dash - 0.15, INTRO.end);
    const th = 0.45 + 0.15 * ss(t, 0, INTRO.dash) + (Math.PI - 0.6) * e;
    // Trajectoire en ellipse étroite : la caméra reste au-dessus de la passerelle (ni rambarde ni torii).
    const rz = 3.9 + 2.1 * e;
    rotY(introSide * Math.sin(th) * 2.1, 0, -Math.cos(th) * rz, camYaw, eye).add(k);
    eye.y = THREE.MathUtils.lerp(ground + 1.2 + 0.15 * ss(t, 0, INTRO.dash), seg.groundAt(p.s - 6) + 3.3, e) + Math.sin(Math.PI * e) * 0.6;
    const front = rotY(0, 0.35, 1.1, camYaw, new THREE.Vector3()).add(k);   // un peu derrière lui : on voit venir les renards
    rotY(0, 0, -7, camYaw, look).add(k);
    look.y = (ground + seg.groundAt(p.s + 7)) / 2 + 1.0;
    look.lerpVectors(front, look, ss(t, INTRO.dash + 0.4, INTRO.end));   // le regard ne quitte Kõra qu'une fois la caméra dans son dos
    camK = Math.min(10, camK + dt * 5);
    camShiftTarget.set(0, 0, 0);
  } else {
    const lift = deathKind === 'fall' && state !== 'play' ? 0 : Math.max(0, p.y - HOVER);
    rotY(0, 0, 6.0, camYaw, eye).add(k);
    eye.y = seg.groundAt(p.s - 6) + 3.3 + lift * 0.35;   // hauteur du sol sous la caméra (escalier)
    rotY(0, 0, -7, camYaw, look).add(k);
    look.y = (ground + seg.groundAt(p.s + 7)) / 2 + 1.0 + lift * 0.5;
    camK = Math.min(10, camK + dt * 6);
    // Changement de voie : la caméra ne suit qu'une partie du déplacement latéral, en douceur,
    // sans pivoter : c'est Kõra qui glisse à l'écran plutôt que tout le décor.
    camShiftTarget.copy(rightOf(seg.dir)).multiplyScalar(-p.lx * CAM_LATERAL_LAG);
  }
  if (idle()) camShiftTarget.set(0, 0, 0);
  camShift.lerp(camShiftTarget, damp(4.5, dt));
  eye.add(camShift); look.add(camShift);
  if (!camera.userData.look || introSnap) camera.userData.look = look.clone();
  if (introSnap) { camera.position.copy(eye); introSnap = false; }   // Rejouer : on repart directement au départ
  camera.position.lerp(eye, damp(camK, dt));
  camera.userData.look.lerp(look, damp(camK * 1.2, dt));
  camera.lookAt(camera.userData.look);
  // Dans la boutique, l'image est décalée vers le bas : Kõra apparaît dans le haut de l'écran,
  // au-dessus du catalogue.
  viewShift += ((state === 'shop' ? 0.27 : state === 'title' ? 0.08 : 0) - viewShift) * damp(5, dt);
  if (viewShift > 0.002) {
    const w = innerWidth, h = innerHeight;
    camera.setViewOffset(w, h, 0, h * viewShift, w, h);
  } else if (camera.view?.enabled) camera.clearViewOffset();
  // Sensation de vitesse : l'angle de vue s'ouvre quand Kõra accélère ; secousse au choc ;
  // légère inclinaison quand il change de voie.
  const run = state === 'play' ? (speed - SPEED_START) / (SPEED_MAX - SPEED_START) : 0;
  const fov = baseFov + run * 8;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * damp(2, dt); camera.updateProjectionMatrix(); }
  shake = Math.max(0, shake - dt * 1.6);
  const t = performance.now() / 1000;
  camera.rotateZ(p.roll * 0.06 + Math.sin(t * 47) * shake * 0.05);
  camera.rotateX(Math.sin(t * 61) * shake * 0.04);
}

const events = [];
function updateWorld(dt, time) {
  for (const seg of track.segs) { seg.coins?.update(time); seg.pickupView?.update(time); }
  // Obstacles animés (tonneaux, éclairs, bambous, poissons, tourbillons) et leurs événements
  const pathPos = track.segs[p.seg].at + p.s;
  for (const seg of track.segs) seg.updateActors(dt, time, pathPos, events);
  if (idle()) events.length = 0;
  for (const e of events) {
    const near = e.at.distanceTo(kora.root.position) < 60;
    if (!near) continue;
    if (e.kind === 'barrel') sound.barrel();
    else if (e.kind === 'strike') { sound.lightning(); sparkles.burst(e.at); shake = Math.max(shake, 0.18); }
    else if (e.kind === 'creak') sound.creak();
    else if (e.kind === 'thud') { sound.crack(); sparkles.dust(e.at, 1.2); }
  }
  events.length = 0;
  storm.groundY = ground;
  storm.update(dt, time, kora.root.position, camYaw, stormDist);
  kitsune.update(dt, time, idle() ? 0 : Math.min(1, Math.max(0, (STORM_FAR - 1 - stormDist) / (STORM_FAR - 1 - STORM_NEAR))), state === 'play' || state === 'intro' ? Math.max(4, speed * runIn) : 4);
  blend += (1 - blend) * damp(3, dt);
  baseY += (ground - baseY) * damp(2, dt);
  atmosphere.update(time, idle() ? 0 : distance, camera, dimFrom, dimTo, blend, baseY);
  view.followShadow(rotY(0, 0, -9, camYaw, tmp2).add(kora.root.position), U.uSunDir.value);
  const ph = ((idle() ? 0 : distance) / 650) % 4;
  view.setGrade(U.uNight.value, Math.max(0, 1 - Math.abs(ph - 1)), atmosphere.palette);
  const dim = curDim();
  petals.setMode(DIM_PARTICLES[dim]);
  lanternLights.setColor(THEMES[DIM_THEME[dim]].fireGlow);
  const fwd = rotY(0, 0, -1, camYaw, new THREE.Vector3());
  birds.fish = dim === 2;   // sous l'eau, les oiseaux deviennent des carpes koï
  birds.update(dt, time, camera.position, fwd);
  if (state === 'play' && !track.segs[p.seg].transition && (dragonTimer -= dt) <= 0) {
    if (dragon.launch(camera.position, fwd)) sound.roar();
    dragonTimer = 40 + Math.random() * 35;
  }
  dragon.update(dt, time);
  powerFx.update(time, kora.root.position, koraYaw, state === 'play' || state === 'pause' ? { fan: pw.fan, shield: pw.shield, fly: pw.fly } : {});
  if (state === 'play') updatePowerHud();
  // Traînée : suit Kõra en course, tourne autour de lui dans les menus, se fige en pause, s'efface à la chute.
  const trailMode = state === 'play' || state === 'intro' ? 'run' : state === 'pause' ? 'frozen'
    : state === 'dying' || state === 'revive' || state === 'over' ? 'stop' : 'idle';
  trail.update(dt, time, kora.root.position, koraYaw, trailMode === 'run' ? speed * runIn : 0, trailMode);
  sparkles.update(dt);
  streaks.update(dt, state === 'play' ? speed : 0, state === 'play' ? 0.25 + 0.75 * Math.min(1, Math.max(0, (speed - 13) / 9)) : 0, atmosphere.palette.streak);

  // Voile pendant la montée de l'escalier ou la traversée d'un portail
  const cur = track.segs[p.seg], ss = THREE.MathUtils.smoothstep;
  const veilTarget = cur.kind === 'stairs' ? ss(cur.stairsProgress(p.s), 0.3, 0.75) * 0.95
    : cur.kind === 'portal' ? ss(cur.stairsProgress(p.s), 0.2, 0.48) * (1 - ss(cur.stairsProgress(p.s), 0.62, 0.95)) * 0.97 : 0;
  veil += (veilTarget - veil) * damp(veilTarget > veil ? 6 : 1.6, dt);
  ui.veil.style.opacity = veil.toFixed(3);

  sound.intensity = state === 'play' ? 0.3 + 0.7 * (speed - SPEED_START) / (SPEED_MAX - SPEED_START) : 0;
  sound.night = U.uNight.value;
  distant.update(camera, time, atmosphere.palette, baseY);
  petals.update(dt, time, kora.root.position);
  lanternLights.update(track, rotY(0, 1, -6, camYaw, tmp2).add(kora.root.position));

  const seg = track.segs[p.seg];
  const overGap = seg.onGap(p.s, p.lx) || (seg.turn !== 0 && p.s > seg.len + W / 2);
  kora.setShadow(kora.root.position.x, kora.root.position.z, !overGap && p.y > 0, p.y - HOVER, ground);
  const dying = state === 'dying' || state === 'revive' || state === 'over';
  const scared = state === 'intro' && introT > INTRO.alert && introT < INTRO.dash;   // il tremble en regardant derrière lui
  kora.update(dt, time, {
    roll: p.roll + (scared ? Math.sin(time * 38) * 0.05 : 0) + (p.onIce ? Math.sin(time * 6) * 0.08 : 0) + (p.slipT > 0 ? Math.sin(time * 40) * 0.12 : 0),
    pitch: p.slide > 0 ? -0.9 : (p.slow > 0 ? 0.35 * Math.sin(time * 30) : 0),
    squash: p.slide > 0 ? 0.7 : scared ? 0.93 + Math.sin(time * 45) * 0.04 : 1,
    faceCamera: dying && deathKind !== 'fall',
    speed: state === 'play' || state === 'intro' ? speed * runIn : 0,
    spin: state === 'shop' ? (time - shop.spinFrom) * 0.6   // aperçu : part de face, tourne lentement
      : state === 'intro' ? (introT > INTRO.alert + 0.12 && introT < INTRO.dash ? -introSide * 2.15 : 0) : null,
  });
  if (state === 'intro') placeAlert();
  storm.group.visible = !idle();

  ui.vignette.style.opacity = Math.max(0, Math.min(0.85, (11 - stormDist) / 7));
  const d = Math.floor(distance);
  if (ui.dist.textContent != d) ui.dist.textContent = d;
  if (ui.threads.textContent != threads) {
    ui.threads.textContent = threads;
    const box = ui.threads.parentElement; box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
  }
}

// ---------- Écrans ----------
function startGame(mode) {
  sound.unlock(); sound.click();
  const fromTitle = state === 'title';
  if (fromTitle) daily = mode === 'daily';
  if (!fromTitle || daily) reset();
  ui.hud.classList.toggle('daily', daily);
  refreshMult();
  sound.setDimension(curDim(), false);
  input.clear();
  show(ui.title, false); show(ui.over, false); show(ui.pause, false); show(ui.purse, false);
  if (INTRO_OFF) return beginPlay();
  state = 'intro'; introT = 0; introCue = 0; runIn = 0; skipIntro = false;
  introSide = Math.sin(performance.now() / 1000 * 0.4) >= 0 ? 1 : -1;   // du côté où se trouvait la caméra du titre
  introSnap = !fromTitle || daily;
  show(ui.hud, false);
}

function beginPlay() {
  state = 'play'; runIn = 1;
  sound.setMode('play');
  show(ui.hud, true); show(ui.alert, false);
}

// ---------- Scène d'ouverture ----------
let skipIntro = false;
addEventListener('pointerdown', (e) => { if (state === 'intro' && !e.target.closest('button')) skipIntro = true; });
function updateIntro(dt) {
  introT += dt;
  const t = introT, ss = THREE.MathUtils.smoothstep;
  // Toucher l'écran (ou un geste) : on passe directement à la course. Le geste reste en file pour le jeu.
  if (skipIntro || input.queue.length) {
    skipIntro = false;
    if (introCue < 3) sound.introDash();
    return beginPlay();
  }
  if (t < INTRO.dash) {
    // Les renards sortent de la tempête et se rapprochent de son dos.
    stormDist = THREE.MathUtils.lerp(STORM_FAR, 3.7, ss(t, 0.05, INTRO.alert));
    if (introCue === 0 && t > 0.1) { introCue = 1; sound.introApproach(); }
    if (introCue === 1 && t > INTRO.alert) { introCue = 2; sound.introAlert(); vibrate(30); show(ui.alert, true); }
    // Sursaut : petit bond sur place
    const u = (t - INTRO.alert) / 0.34;
    p.y = HOVER + (u > 0 && u < 1 ? Math.sin(Math.PI * u) * 0.45 : 0);
    if (t > INTRO.dash - 0.25) show(ui.alert, false);
  } else {
    if (introCue < 3) { introCue = 3; sound.introDash(); sound.setMode('play'); show(ui.hud, true); }
    runIn = ss(t, INTRO.dash, INTRO.dash + 0.75);
    input.clear();
    updatePlay(dt);
    if (state === 'intro' && t >= INTRO.end) beginPlay();
  }
}

// Le « ! » de surprise flotte au-dessus de la tête de Kõra.
const alertPos = new THREE.Vector3();
function placeAlert() {
  if (ui.alert.classList.contains('hidden')) return;
  alertPos.copy(kora.root.position).y += 1.25;
  alertPos.project(camera);
  ui.alert.style.transform = `translate(${((alertPos.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - alertPos.y) / 2 * innerHeight).toFixed(1)}px)`;
}

// Les pièces ramassées pendant la partie rejoignent la bourse (une seule fois par partie).
function bankRun() {
  if (banked) return;
  banked = true;
  wallet.add(threads);
}

function gameOver() {
  state = 'over';
  bankRun();
  missionsEndRun();
  const d = Math.floor(distance), sc = score();
  let record, bestText;
  if (daily) {
    // Défi du jour : record du jour, classement du jour ; le record général n'est pas touché.
    record = dailyRecord(sc);
    bestText = record ? 'Record du jour !' : `Record du jour : ${dailyBest()}`;
    rankUI.afterDaily(dailyBest()).then((r) => {
      if (r && state === 'over') $('over-best').textContent = `${bestText} · ${ordinal(r.rank)} sur ${r.total}`;
    });
  } else {
    record = sc > best;
    if (record) { best = sc; localStorage.setItem('kora.best', best); }
    bestText = record ? 'Nouveau record !' : `Record : ${best}`;
    // Rang dans le classement des amis, dès que le score est envoyé.
    rankUI.afterGame().then((r) => {
      if (r && state === 'over') $('over-best').textContent = `${bestText} · ${ordinal(r.rank)} sur ${r.total}`;
    });
  }
  $('over-title').textContent = {
    storm: "Les kitsune de l'orage t'ont rattrapé", fall: 'Emporté dans les nuages', rope: 'Pris dans la corde sacrée',
  }[deathKind];
  $('over-dist').textContent = d;
  $('over-threads').textContent = threads;
  $('over-score').textContent = sc;
  $('over-best').textContent = bestText;
  $('over-best').classList.toggle('record', record);
  $('title-best').textContent = best;
  overLore();
  show(ui.hud, false); show(ui.over, true); show(ui.purse, true);
  shop.updatePurse(threads > 0 ? 'gain' : null);
  sound.gameOver(record);
  // Les sept cerfs-volants réunis : la fin de l'histoire, puis le monde secret s'ouvre.
  if (endingPending) { endingPending = false; setTimeout(showEnding, 900); }
}

// Sous le parchemin de fin : un secret des renards (rattrapé par eux), sinon les cerfs-volants trouvés.
function overLore() {
  const el = $('over-lore');
  let html;
  if (deathKind === 'storm' && progress.lore < FOX_LORE.length) {
    html = `<b>狐 Secret des renards ${progress.lore + 1} / ${FOX_LORE.length}</b>${FOX_LORE[progress.lore]}`;
    progress.lore++; saveProgress();
  } else if (foundThisRun) {
    html = `<b>凧 Cerf-volant sacré trouvé !</b>${kitesFound()} / 7 cerfs-volants réunis.`;
  } else if (scrollThisRun) {
    html = `<b>巻 Nouveau fragment de légende</b>À lire dans le livre des légendes, depuis le menu.`;
  } else if (kitesFound() < 7) {
    const k = KITES[progress.kites.indexOf(false)];
    html = `<b>凧 Cerfs-volants sacrés : ${kitesFound()} / 7</b>L'un d'eux flotte quelque part dans ${k.place}, en hauteur : saute pour l'attraper.`;
  } else {
    const m = missionList().find((x) => !x.done);
    html = m ? `<b>任 Mission</b>${missionText(m)} (${m.have} / ${m.n})` : '';
  }
  el.innerHTML = html;
  show(el, !!html);
}

function showEnding() {
  progress.ending = true; saveProgress();
  $('ending-kicker').textContent = ENDING.kicker;
  $('ending-title').textContent = ENDING.title;
  $('ending-text').innerHTML = ENDING.text.map((t) => `<p>${t}</p>`).join('');
  $('ending-unlock').textContent = ENDING.unlock;
  $('ending-kites').innerHTML = KITES.map((k, i) => `<span style="--c:#${k.color.toString(16).padStart(6, '0')};--i:${i}">${k.jp}</span>`).join('');
  sound.sacred();
  show(ui.ending, true);
}
$('ending-ok').onclick = () => { sound.click(); show(ui.ending, false); };

function toTitle() {
  sound.click();
  if (state === 'pause') { bankRun(); missionsEndRun(); }
  daily = false;
  reset();
  state = 'title';
  refreshTitle();
  sound.setDimension(0, false);
  sound.setMode('menu');
  show(ui.over, false); show(ui.pause, false); show(ui.hud, false); show(ui.title, true); show(ui.purse, true);
  shop.updatePurse();
}

// ---------- Boutique ----------
const shop = new Shop({
  kora, sound, onTrail: (id) => trail.set(id),
  onClose: () => { state = 'title'; show(ui.title, true); rankUI.sync(); },
});

// ---------- Classement entre amis ----------
const rankUI = new RankUI({
  sound,
  getBest: () => best,
  getSkin: () => wallet.equipped,
  getDailyBest: () => dailyBest(),
  onClose: () => { state = 'title'; show(ui.title, true); show(ui.purse, true); },
});
rankUI.sync();   // envoie un score resté en attente (hors connexion la dernière fois)
$('btn-rank').onclick = () => {
  if (state !== 'title') return;
  sound.unlock();
  state = 'rank';
  show(ui.title, false); show(ui.purse, false);
  rankUI.open();
};
function openShop() {
  if (state !== 'title') return;
  sound.unlock();
  state = 'shop';
  show(ui.title, false);
  shop.open();
}
$('btn-shop').onclick = openShop;

function pause(on) {
  if (on && state === 'play') { state = 'pause'; show(ui.pause, true); sound.pause(true); }
  else if (!on && state === 'pause') { state = 'play'; input.clear(); show(ui.pause, false); sound.unlock(); sound.pause(false); }
}

$('btn-play').onclick = () => startGame();
$('btn-retry').onclick = () => startGame();
$('btn-daily').onclick = () => { if (state === 'title') startGame('daily'); };

// ---------- Écran titre : missions, défi du jour ----------
function refreshTitle() {
  const box = $('missions');
  if (best > 0 || progress.level > 0) {
    box.innerHTML = `<p class="m-head"><b>任務 · Missions</b><span>Multiplicateur <b>×${progress.mult}</b></span></p>`
      + missionList().map((m) => `<div class="m-row${m.done ? ' done' : ''}"><span>${missionText(m)}</span>`
        + `<i><u style="transform:scaleX(${(m.have / m.n).toFixed(3)})"></u></i><small>${m.done ? '✓' : `${m.have} / ${m.n}`}</small></div>`).join('');
    show(box, true); show($('help'), false);
  } else { show(box, false); show($('help'), true); }
  const db = dailyBest();
  $('daily-best').textContent = db ? `Record du jour : ${db}` : 'Le même parcours pour tous';
  $('legends-count').textContent = `${kitesFound()} / 7`;
}
refreshTitle();

// ---------- Livre des légendes ----------
function openLegends() {
  if (state !== 'title') return;
  sound.unlock(); sound.shopOpen();
  state = 'legends';
  show(ui.title, false); show(ui.purse, false);
  const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
  const kites = KITES.map((k, i) => progress.kites[i]
    ? `<div class="kite-tile found" style="--c:${hex(k.color)}"><b>${k.jp}</b><span>${k.name.replace('Cerf-volant ', '')}</span></div>`
    : `<div class="kite-tile"><b>?</b><span>Caché dans ${k.place}</span></div>`).join('')
    + (progress.ending
      ? '<div class="kite-tile found secret" style="--c:#b080ff"><b>嵐</b><span>Cœur de la Tempête : ouvert</span></div>'
      : '<div class="kite-tile secret"><b>嵐</b><span>Monde secret : réunis les sept</span></div>');
  const legends = LEGENDS.map((l, i) => i < progress.scrolls
    ? `<article class="leg"><h4><small>${i + 1}</small>${l.title}</h4><p>${l.text}</p></article>`
    : `<article class="leg lost"><h4><small>${i + 1}</small>Fragment perdu</h4><p>Un rouleau de légende t'attend quelque part sur la passerelle.</p></article>`).join('');
  const lore = FOX_LORE.map((t, i) => (i < progress.lore ? `<li>${t}</li>` : '<li class="lost">Les kitsune de l\'orage gardent encore ce secret…</li>')).join('');
  $('legends-body').innerHTML = `
    <h3>凧 Cerfs-volants sacrés <span>${kitesFound()} / 7</span></h3>
    <div class="kite-grid">${kites}</div>
    ${progress.ending ? '<button class="shop-btn" id="ending-again">Revoir la fin de l\'histoire</button>' : ''}
    <h3>巻 La légende de Kõra <span>${progress.scrolls} / ${LEGENDS.length}</span></h3>${legends}
    <h3>狐 Secrets des renards <span>${progress.lore} / ${FOX_LORE.length}</span></h3><ul class="lore">${lore}</ul>`;
  $('legends-body').scrollTop = 0;
  const again = $('ending-again');
  if (again) again.onclick = () => { sound.click(); showEnding(); };
  show(ui.legends, true);
}
$('btn-legends').onclick = openLegends;
$('legends-back').onclick = () => {
  sound.click();
  show(ui.legends, false);
  state = 'title'; show(ui.title, true); show(ui.purse, true);
};
$('btn-menu').onclick = toTitle;
$('btn-quit').onclick = toTitle;
$('btn-pause').onclick = () => { sound.click(); pause(true); };
$('btn-resume').onclick = () => { pause(false); sound.click(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pause(true); sound.pause(true); }
  else if (state !== 'pause') sound.pause(false);
});
// Le son ne peut démarrer qu'après un geste de l'utilisateur (règle des navigateurs mobiles).
for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, () => sound.unlock(), { passive: true });
const soundLabel = () => ui.soundBtn.classList.toggle('muted', sound.muted);
ui.soundBtn.onclick = () => { sound.unlock(); sound.setMuted(!sound.muted); soundLabel(); sound.click(); };
soundLabel();


// ---------- Boucle ----------
reset();
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  const time = now / 1000;
  if (state === 'play') { if (!window.__freeze) updatePlay(dt); }   // __freeze : figer Kõra (tests)
  else if (state === 'intro') updateIntro(dt);
  else if (state === 'dying') updateDying(dt);
  else if (state === 'revive') { input.clear(); updateRevive(dt); }
  else input.clear();
  if (state !== 'pause') {
    updateCamera(dt);
    updateWorld(dt, time);
  }
  view.render(dt);
  view.adapt(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Accès pour les tests automatisés et le débogage.
window.__kora = { trail, pw, progress, get daily() { return daily; }, takePickup, kora, wallet, shop, rankUI, view, renderer, camera, dragon, birds, get deathKind() { return deathKind; }, sound, get world() { return { from: dimFrom, to: dimTo, blend, dim: curDim() }; }, get schedule() { return schedule; }, get skyAt() { return skyAt; }, get state() { return state; }, get introT() { return introT; }, p, act, get distance() { return distance; }, get threads() { return threads; }, track };
