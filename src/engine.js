// Mini moteur : canvas plein écran net (retina), boucle de jeu, entrées tactiles, scènes.

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.w = 0; this.h = 0; this.dpr = 1;
    this.time = 0;
    this.scene = null;
    this.pointer = { x: 0, y: 0, down: false, justDown: false, justUp: false };
    this._resize();
    addEventListener('resize', () => this._resize());
    this._bindInput();
  }

  _resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.scene?.resize?.(this.w, this.h);
  }

  _bindInput() {
    const p = this.pointer;
    const pos = (e) => { p.x = e.clientX; p.y = e.clientY; };
    this.canvas.addEventListener('pointerdown', (e) => {
      pos(e); p.down = true; p.justDown = true;
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => pos(e));
    const up = (e) => { pos(e); p.down = false; p.justUp = true; };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
  }

  go(scene) {
    this.scene = scene;
    scene.enter?.(this);
    scene.resize?.(this.w, this.h);
  }

  start() {
    let last = performance.now();
    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 20); // évite les sauts après une pause
      last = now;
      this.time += dt;
      const { ctx } = this;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.scene?.update?.(dt, this);
      this.scene?.draw?.(ctx, this);
      this.pointer.justDown = false;
      this.pointer.justUp = false;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
