// Gestes : glissements (haut, bas, gauche, droite) détectés dès que le doigt a assez bougé,
// pour une réponse immédiate. Flèches / WASD / espace au clavier pour tester sur ordinateur.

const THRESHOLD = 26; // pixels

export class Input {
  constructor() {
    this.queue = [];
    this.start = null;

    addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input, form')) return;
      this.start = { x: e.clientX, y: e.clientY, fired: false };
    });
    addEventListener('pointermove', (e) => {
      const s = this.start;
      if (!s || s.fired) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      s.fired = true;
      if (Math.abs(dx) > Math.abs(dy)) this.queue.push(dx > 0 ? 'right' : 'left');
      else this.queue.push(dy > 0 ? 'down' : 'up');
    });
    const end = () => { this.start = null; };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);

    const keys = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up', Space: 'up', ArrowDown: 'down', KeyS: 'down',
    };
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea')) return;   // saisie du nom : on laisse taper
      if (keys[e.code] && !e.repeat) { this.queue.push(keys[e.code]); e.preventDefault(); }
    });
  }

  take() { return this.queue.shift(); }
  clear() { this.queue.length = 0; }
}
