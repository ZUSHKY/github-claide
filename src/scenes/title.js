// Écran titre.
import { C, FONT } from '../palette.js';
import { Kora } from '../kora.js';
import { Scenery } from '../scenery.js';
import { SandboxScene } from './sandbox.js';

export class TitleScene {
  enter() {
    this.scenery = new Scenery();
    this.kora = null;
  }

  resize(w, h) {
    this.scenery.resize(w, h);
    const size = Math.min(w, h) * 0.11;
    this.kora = new Kora(w / 2, h * 0.47, size);
  }

  update(dt, eng) {
    this.scenery.update(dt, 25);
    const k = this.kora;
    // Il dérive doucement dans le vent.
    const tx = eng.w / 2 + Math.sin(eng.time * 0.7) * eng.w * 0.08;
    k.vx = (tx - k.x) * 3;
    k.x += k.vx * dt;
    k.y = eng.h * 0.47 + Math.sin(eng.time * 1.3) * 8;
    k.update(dt, eng.time);
    if (eng.pointer.justDown) eng.go(new SandboxScene());
  }

  draw(ctx, eng) {
    const { w, h, time } = eng;
    this.scenery.draw(ctx, time);
    this.kora.draw(ctx, time);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Titre
    ctx.fillStyle = C.ink;
    ctx.font = `700 ${Math.round(Math.min(w * 0.2, 96))}px ${FONT}`;
    ctx.fillText('Kõra', w / 2, h * 0.18);
    ctx.fillStyle = C.vermilionDark;
    ctx.font = `${Math.round(Math.min(w * 0.045, 22))}px ${FONT}`;
    ctx.fillText("l'esprit du vent", w / 2, h * 0.18 + Math.min(w * 0.13, 64));

    // Invitation qui "respire"
    ctx.globalAlpha = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(time * 3));
    ctx.fillStyle = C.mask;
    ctx.font = `${Math.round(Math.min(w * 0.05, 22))}px ${FONT}`;
    ctx.fillText('Touchez pour commencer', w / 2, h * 0.92);
    ctx.globalAlpha = 1;
  }
}
