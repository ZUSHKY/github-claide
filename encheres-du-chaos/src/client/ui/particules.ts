/** Confettis, pièces et étincelles, dessinés sur un seul canevas qui dort quand il n'y a rien à montrer. */
type Kind = 'confetti' | 'piece' | 'etoile' | 'braise' | 'larme';
interface P { k: Kind; x: number; y: number; vx: number; vy: number; r: number; a: number; va: number; life: number; max: number; c: string }
const COLORS = ['#7950F2', '#FFC83D', '#FF6333', '#F9F1DF', '#A58BFF', '#FF9A73'];
let cv: HTMLCanvasElement | null = null, g: CanvasRenderingContext2D | null = null, raf = 0, last = 0;
let ps: P[] = [];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function ready() {
  if (cv) return;
  cv = document.createElement('canvas'); cv.className = 'particules'; cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv); g = cv.getContext('2d');
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); cv!.width = innerWidth * d; cv!.height = innerHeight * d; g!.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener('resize', size);
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const color = () => COLORS[Math.floor(Math.random() * COLORS.length)]!;
function go() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

function frame(t: number) {
  const dt = Math.min(0.04, (t - last) / 1000); last = t;
  g!.clearRect(0, 0, innerWidth, innerHeight);
  ps = ps.filter((p) => (p.life += dt) < p.max && p.y < innerHeight + 60);
  g!.lineWidth = 2.4; g!.strokeStyle = '#170A38'; g!.lineJoin = 'round';
  for (const p of ps) {
    const grav = p.k === 'confetti' ? 420 : p.k === 'braise' ? -160 : 1250;
    p.vy += grav * dt; if (p.k === 'confetti') { p.vx *= 1 - 1.6 * dt; p.vy = Math.min(p.vy, 230); }
    p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
    g!.save(); g!.translate(p.x, p.y); g!.globalAlpha = Math.min(1, (p.max - p.life) * 3); g!.fillStyle = p.c;
    if (p.k === 'confetti') { g!.rotate(p.a); g!.scale(1, Math.cos(p.a * 1.7)); g!.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); }
    else if (p.k === 'piece') {
      g!.rotate(0.3); const w = Math.max(0.18, Math.abs(Math.cos(p.a)));
      g!.beginPath(); g!.ellipse(2, 2, p.r * w + 2, p.r, 0, 0, 7); g!.fillStyle = '#E0921A'; g!.fill(); g!.stroke();
      g!.beginPath(); g!.ellipse(0, 0, p.r * w, p.r, 0, 0, 7); g!.fillStyle = '#FFC83D'; g!.fill(); g!.stroke();
      g!.beginPath(); g!.ellipse(0, 0, p.r * w * 0.6, p.r * 0.6, 0, 0, 7); g!.strokeStyle = '#E0921A'; g!.stroke(); g!.strokeStyle = '#170A38';
    } else if (p.k === 'etoile') {
      g!.rotate(p.a); g!.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? p.r * 0.36 : p.r, a = (i * Math.PI) / 4; g!.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g!.closePath(); g!.fill(); g!.stroke();
    } else { g!.beginPath(); g!.arc(0, 0, p.r, 0, 7); g!.fill(); if (p.k === 'larme') g!.stroke(); }
    g!.restore();
  }
  raf = ps.length ? requestAnimationFrame(frame) : 0;
  if (!raf) g!.clearRect(0, 0, innerWidth, innerHeight);
}

export function gerbe(k: Kind, n: number, x = innerWidth / 2, y = innerHeight / 2, force = 1) {
  if (calm()) return;
  ready();
  for (let i = 0; i < n && ps.length < 420; i++) {
    const a = rnd(-Math.PI, 0), v = rnd(220, 780) * force;
    ps.push({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: k === 'piece' ? rnd(9, 16) : k === 'etoile' ? rnd(8, 18) : rnd(4, 8), a: rnd(0, 6), va: rnd(-9, 9), life: 0, max: rnd(0.9, 2), c: k === 'larme' ? '#A58BFF' : k === 'braise' ? COLORS[1 + (i % 2)]! : color() });
  }
  go();
}
export function pluie(k: 'confetti' | 'piece', n: number) {
  if (calm()) return;
  ready();
  for (let i = 0; i < n && ps.length < 420; i++) ps.push({ k, x: rnd(0, innerWidth), y: rnd(-innerHeight * 0.8, -20), vx: rnd(-40, 40), vy: rnd(0, 160), r: k === 'piece' ? rnd(10, 18) : rnd(5, 9), a: rnd(0, 6), va: rnd(-7, 7), life: 0, max: 6, c: color() });
  go();
}
