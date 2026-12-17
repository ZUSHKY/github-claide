// Bac à sable : on guide Kõra du doigt pour régler les sensations de contrôle.
// Le vrai gameplay remplacera cette scène.
import { C, FONT } from '../palette.js';
import { Kora } from '../kora.js';
import { Scenery } from '../scenery.js';

export class SandboxScene {
  enter() {
    this.scenery = new Scenery();
    this.kora = null;
  }

  resize(w, h) {
    this.scenery.resize(w, h);
    const size = Math.min(w, h) * 0.075;
    if (!this.kora) this.kora = new Kora(w / 2, h / 2, size);
    else this.kora.size = size;
  }

  update(dt, eng) {
    const k = this.kora, p = eng.pointer;
    if (p.down) {
      // Ressort amorti vers le doigt (un peu au-dessus, pour ne pas cacher Kõra).
      const ax = (p.x - k.x) * 40 - k.vx * 9;
      const ay = (p.y - 70 - k.y) * 40 - k.vy * 9;
      k.vx += ax * dt; k.vy += ay * dt;
    } else {
      // Sans doigt : il plane et retombe très doucement.
      k.vx *= 1 - dt * 1.5;
      k.vy += (40 - k.vy) * dt * 1.2;
    }
    k.x += k.vx * dt; k.y += k.vy * dt;
    const m = k.size;
    if (k.x < m) { k.x = m; k.vx = 0; }
    if (k.x > eng.w - m) { k.x = eng.w - m; k.vx = 0; }
    if (k.y < m) { k.y = m; k.vy = 0; }
    if (k.y > eng.h - m) { k.y = eng.h - m; k.vy = 0; }
    k.update(dt, eng.time);
    this.scenery.update(dt, 40 + Math.abs(k.vx) * 0.2);
  }

  draw(ctx, eng) {
    this.scenery.draw(ctx, eng.time);
    this.kora.draw(ctx, eng.time);
    ctx.fillStyle = C.inkSoft;
    ctx.textAlign = 'center';
    ctx.font = `${Math.round(Math.min(eng.w * 0.04, 18))}px ${FONT}`;
    ctx.fillText('Glissez le doigt pour guider Kõra', eng.w / 2, 40 + (eng.h > 700 ? 20 : 0));
  }
}
