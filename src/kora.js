// Kõra : un masque de papier flottant, avec deux rubans vermillon qui suivent le vent.
import { C } from './palette.js';

class Ribbon {
  constructor(n, seg) {
    this.seg = seg;
    this.pts = Array.from({ length: n }, () => ({ x: 0, y: 0, px: 0, py: 0 }));
  }
  reset(x, y) {
    for (const p of this.pts) { p.x = p.px = x; p.y = p.py = y; }
  }
  // Petite simulation "verlet" : chaque point garde son inertie et reste à distance du précédent.
  update(ax, ay, wind, t, phase) {
    const pts = this.pts;
    pts[0].x = ax; pts[0].y = ay;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      const vx = (p.x - p.px) * 0.9;
      const vy = (p.y - p.py) * 0.9;
      p.px = p.x; p.py = p.y;
      p.x += vx + wind * 0.6 + Math.sin(t * 3 + i * 0.6 + phase) * 0.35;
      p.y += vy + 0.25;
    }
    for (let k = 0; k < 3; k++) {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const diff = (d - this.seg) / d;
        b.x -= dx * diff; b.y -= dy * diff;
      }
    }
  }
  draw(ctx, width) {
    const pts = this.pts;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.strokeStyle = C.vermilion;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export class Kora {
  constructor(x = 0, y = 0, size = 34) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.size = size;          // demi-hauteur du masque
    this.tilt = 0;
    this.blink = 0;
    this.ribbons = [new Ribbon(14, size * 0.28), new Ribbon(12, size * 0.26)];
    this.ribbons.forEach((r) => r.reset(x, y));
  }

  update(dt, t) {
    // Inclinaison selon la vitesse horizontale : il "penche" dans le vent.
    const target = Math.max(-0.5, Math.min(0.5, this.vx * 0.0018));
    this.tilt += (target - this.tilt) * Math.min(1, dt * 8);
    // Clignement aléatoire.
    this.blink = Math.max(0, this.blink - dt);
    if (Math.random() < dt * 0.35) this.blink = 0.14;
    const s = this.size;
    const wind = -this.vx * 0.004;
    const cos = Math.cos(this.tilt), sin = Math.sin(this.tilt);
    // Attache des rubans sur les côtés, en haut du masque.
    const attach = (ox, oy) => [this.x + ox * cos - oy * sin, this.y + ox * sin + oy * cos];
    const [lx, ly] = attach(-s * 0.62, -s * 0.15);
    const [rx, ry] = attach(s * 0.62, -s * 0.15);
    this.ribbons[0].update(lx, ly, wind - 0.3, t, 0);
    this.ribbons[1].update(rx, ry, wind + 0.3, t, 1.7);
  }

  draw(ctx, t) {
    const s = this.size;
    this.ribbons[0].draw(ctx, s * 0.16);
    this.ribbons[1].draw(ctx, s * 0.13);

    ctx.save();
    ctx.translate(this.x, this.y + Math.sin(t * 2.2) * 2);
    ctx.rotate(this.tilt);

    // Ombre portée douce
    ctx.fillStyle = 'rgba(29,26,23,0.12)';
    ctx.beginPath();
    ctx.ellipse(s * 0.08, s * 0.1, s * 0.72, s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Masque en papier
    ctx.fillStyle = C.mask;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.7, s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pli du papier
    ctx.strokeStyle = C.inkFaint;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.95);
    ctx.lineTo(0, s * 0.95);
    ctx.stroke();

    // Marque vermillon sur le front
    ctx.fillStyle = C.vermilion;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.55, s * 0.09, s * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();

    // Yeux en fente (encre)
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = s * 0.11;
    ctx.lineCap = 'round';
    const open = this.blink > 0 ? 0 : 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * s * 0.15, -s * 0.12);
      ctx.quadraticCurveTo(side * s * 0.3, -s * (0.12 + 0.12 * open), side * s * 0.45, -s * 0.06);
      ctx.stroke();
    }

    // Joues vermillon
    ctx.fillStyle = 'rgba(210,58,38,0.35)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * s * 0.38, s * 0.22, s * 0.12, s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Petite bouche
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = s * 0.06;
    ctx.beginPath();
    ctx.arc(0, s * 0.42, s * 0.08, 0.2, Math.PI - 0.2);
    ctx.stroke();

    ctx.restore();
  }
}
