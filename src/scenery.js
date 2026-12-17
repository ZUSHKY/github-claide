// Décor : papier de riz, soleil vermillon, montagnes à l'encre en parallaxe, brins de vent.
import { C } from './palette.js';

// Bruit simple et déterministe pour des crêtes de montagnes "peintes".
function ridge(x, seed, scale) {
  return (
    Math.sin(x * 0.006 * scale + seed) * 0.5 +
    Math.sin(x * 0.013 * scale + seed * 2.1) * 0.3 +
    Math.sin(x * 0.031 * scale + seed * 3.7) * 0.2
  );
}

export class Scenery {
  constructor() {
    this.scroll = 0;
    this.gusts = [];
    this.w = 0; this.h = 0;
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.gusts = Array.from({ length: 14 }, () => this._gust(true));
    this.grain = this._makeGrain(w, h);
  }

  _gust(anywhere) {
    return {
      x: anywhere ? Math.random() * this.w : this.w + Math.random() * 80,
      y: Math.random() * this.h * 0.85,
      len: 30 + Math.random() * 70,
      speed: 60 + Math.random() * 120,
      a: 0.15 + Math.random() * 0.25,
    };
  }

  // Texture de grain de papier, calculée une seule fois.
  _makeGrain(w, h) {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 160;
    const g = c.getContext('2d');
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 10;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  update(dt, speed = 30) {
    this.scroll += speed * dt;
    for (const g of this.gusts) {
      g.x -= g.speed * dt;
      if (g.x + g.len < 0) Object.assign(g, this._gust(false));
    }
  }

  draw(ctx, t) {
    const { w, h } = this;
    // Papier
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, C.paper);
    bg.addColorStop(1, C.paperDark);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soleil
    ctx.fillStyle = C.vermilion;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.2, Math.min(w, h) * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Trois couches de montagnes (de la plus lointaine à la plus proche)
    const layers = [
      { base: 0.62, amp: 0.12, alpha: 0.12, par: 0.15, seed: 1.3, scale: 0.7 },
      { base: 0.72, amp: 0.1, alpha: 0.22, par: 0.35, seed: 4.1, scale: 1.0 },
      { base: 0.84, amp: 0.08, alpha: 0.55, par: 0.7, seed: 7.9, scale: 1.4 },
    ];
    for (const L of layers) {
      const off = this.scroll * L.par;
      ctx.fillStyle = `rgba(29,26,23,${L.alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) {
        ctx.lineTo(x, h * L.base - ridge(x + off, L.seed, L.scale) * h * L.amp);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    }

    // Brins de vent
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.5;
    for (const g of this.gusts) {
      ctx.strokeStyle = `rgba(29,26,23,${g.a})`;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.bezierCurveTo(
        g.x + g.len * 0.33, g.y - 6,
        g.x + g.len * 0.66, g.y + 6,
        g.x + g.len, g.y
      );
      ctx.stroke();
    }

    // Grain
    if (this.grain) {
      ctx.fillStyle = ctx.createPattern(this.grain, 'repeat');
      ctx.fillRect(0, 0, w, h);
    }
  }
}
