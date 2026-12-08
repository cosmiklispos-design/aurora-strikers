// Aurora Strikers — keyboard + mouse input. Reads the keys and the pointer
// and turns them into the {x, y, sprint, shoot, shootX, shootY} vector the
// world consumes; the world never touches the DOM.
import { FIELD } from './config.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: FIELD.width / 2, y: FIELD.height / 2, down: false, clicked: false };
    this.scale = 1;
    this.ox = 0;
    this.oy = 0;
    this.onPause = null;
    this.onRestart = null;
    this.onStart = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key.toLowerCase() === 'p' && this.onPause) this.onPause();
      if (e.key.toLowerCase() === 'r' && this.onRestart) this.onRestart();
      if (e.key === 'Enter' && this.onStart) this.onStart();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left - this.ox) / this.scale;
      this.mouse.y = (e.clientY - rect.top - this.oy) / this.scale;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left - this.ox) / this.scale;
      this.mouse.y = (e.clientY - rect.top - this.oy) / this.scale;
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('pointerup', () => {
      this.mouse.down = false;
    });
  }

  // Tell the input where the field sits on screen (set every frame by main).
  setView(ox, oy, scale) {
    this.ox = ox;
    this.oy = oy;
    this.scale = scale;
  }

  read() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    const shoot = k.has(' ') || this.mouse.clicked;
    this.mouse.clicked = false;
    return {
      x,
      y,
      sprint: k.has('shift'),
      shoot,
      shootX: this.mouse.x,
      shootY: this.mouse.y,
    };
  }
}
