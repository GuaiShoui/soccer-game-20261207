// Pocket Cup — keyboard and mouse. Tracks held keys, one-frame presses and
// canvas clicks, and translates them into a movement axis for the match.

export class InputHandler {
  constructor(canvas, onGesture) {
    this.keys = new Set();
    this.just = new Set();
    this.clicks = [];
    this.canvas = canvas;
    this.onGesture = onGesture ?? null;
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.just.add(e.code);
      this.keys.add(e.code);
      if (this.onGesture) this.onGesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      });
      if (this.onGesture) this.onGesture();
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  isDown(code) {
    return this.keys.has(code);
  }

  justPressed(code) {
    return this.just.has(code);
  }

  takeClick() {
    return this.clicks.shift() ?? null;
  }

  axis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  endFrame() {
    this.just.clear();
  }
}
