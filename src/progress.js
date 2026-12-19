// Progression gardée sur le téléphone : cerfs-volants sacrés, rouleaux de légende, secrets des renards,
// missions et multiplicateur de score, défi du jour.
const KEY = 'kora.progress';

const fresh = () => ({
  kites: [false, false, false, false, false, false, false],
  ending: false,        // fin de l'histoire déjà vue (et monde secret débloqué)
  scrolls: 0,           // nombre de fragments de légende trouvés (dans l'ordre)
  lore: 0,              // secrets des renards déjà révélés
  mult: 1,              // multiplicateur de score (monte avec les missions)
  level: 0,             // séries de missions terminées
  missions: null,       // [{ id, n, have, done }]
  totals: {},           // compteurs cumulés (pièces, sauts, glissades…)
  daily: { date: '', best: 0 },
});

function load() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return fresh(); }
}

export const progress = load();
export function saveProgress() {
  try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* stockage indisponible */ }
}

export const kitesFound = () => progress.kites.filter(Boolean).length;
export const secretUnlocked = () => progress.ending;

// ---------- Missions ----------
// run : à réussir en une seule partie ; sinon le compteur s'additionne de partie en partie.
const MISSIONS = {
  run: { run: true, txt: (n) => `Parcours ${n} m en une partie`, steps: [400, 700, 1000, 1400, 1800, 2300, 2800, 3500] },
  coins: { run: true, txt: (n) => `Ramasse ${n} pièces en une partie`, steps: [25, 40, 60, 85, 110, 140, 180, 230] },
  coinsTotal: { txt: (n) => `Ramasse ${n} pièces au total`, steps: [100, 200, 350, 550, 800, 1100, 1500, 2000] },
  jump: { txt: (n) => `Saute par-dessus ${n} obstacles`, steps: [8, 15, 25, 40, 55, 75, 100, 130] },
  slide: { txt: (n) => `Glisse sous ${n} obstacles`, steps: [4, 8, 14, 22, 32, 45, 60, 80] },
  fence: { txt: (n) => `Saute ${n} barrières de bambou`, steps: [3, 5, 8, 12, 16, 20, 25, 30] },
  dims: { run: true, txt: (n) => `Traverse ${n} dimension${n > 1 ? 's' : ''} en une partie`, steps: [1, 2, 2, 3, 3, 4, 5, 6] },
  power: { txt: (n) => `Attrape ${n} bonus`, steps: [2, 4, 6, 9, 12, 15, 20, 25] },
  clean: { run: true, txt: (n) => `Parcours ${n} m sans trébucher`, steps: [250, 400, 600, 850, 1100, 1400, 1800, 2200] },
  turns: { txt: (n) => `Prends ${n} virages`, steps: [15, 30, 50, 75, 100, 140, 180, 240] },
};
export const MULT_MAX = 30;

function target(id) {
  const s = MISSIONS[id].steps;
  const l = progress.level;
  return l < s.length ? s[l] : Math.round(s[s.length - 1] * (1 + (l - s.length + 1) * 0.25));
}

function newSet() {
  const ids = Object.keys(MISSIONS).sort(() => Math.random() - 0.5).slice(0, 3);
  progress.missions = ids.map((id) => ({ id, n: target(id), have: 0, done: false }));
  saveProgress();
}
if (!progress.missions) newSet();

export const missionText = (m) => MISSIONS[m.id].txt(m.n);
export const missionList = () => progress.missions;

// Suivi pendant une partie : on remet à zéro les compteurs « en une partie » au départ.
const runStats = {};
export function missionsStartRun() {
  for (const k of Object.keys(MISSIONS)) runStats[k] = 0;
}
missionsStartRun();

// Signale une avancée. mode 'add' : ajoute v ; mode 'set' : valeur atteinte (distance, dimensions…).
// Renvoie la liste des missions terminées à l'instant (pour les annoncer).
export function missionEvent(id, v = 1, mode = 'add') {
  const done = [];
  if (!MISSIONS[id]) return done;
  runStats[id] = mode === 'set' ? Math.max(runStats[id], v) : runStats[id] + v;
  if (!MISSIONS[id].run) progress.totals[id] = (progress.totals[id] || 0) + (mode === 'set' ? 0 : v);
  for (const m of progress.missions) {
    if (m.id !== id || m.done) continue;
    m.have = MISSIONS[id].run ? Math.max(m.have, runStats[id]) : m.have + v;
    if (m.have >= m.n) { m.have = m.n; m.done = true; done.push(m); }
  }
  if (done.length) saveProgress();
  return done;
}

// Dans les missions « en une partie », la progression affichée repart de zéro à chaque partie.
export function missionsEndRun() {
  for (const m of progress.missions) if (!m.done && MISSIONS[m.id].run) m.have = 0;
  saveProgress();
}

// Toutes les missions de la série réussies : le multiplicateur monte et une nouvelle série commence.
// Renvoie le nouveau multiplicateur, ou 0 si la série n'est pas terminée.
export function missionsTryLevelUp() {
  if (!progress.missions.every((m) => m.done)) return 0;
  progress.mult = Math.min(MULT_MAX, progress.mult + 1);
  progress.level++;
  newSet();
  return progress.mult;
}

// ---------- Défi du jour ----------
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export function dailyBest() { return progress.daily.date === today() ? progress.daily.best : 0; }
export function dailyRecord(score) {
  if (progress.daily.date !== today()) progress.daily = { date: today(), best: 0 };
  const rec = score > progress.daily.best;
  if (rec) progress.daily.best = score;
  saveProgress();
  return rec;
}
// Générateur de nombres pseudo-aléatoires reproductible (le même parcours pour tout le monde).
export function seededRandom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
