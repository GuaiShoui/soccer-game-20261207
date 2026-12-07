// Pocket Cup — keyboard and mouse state. The game reads this one object, so
// the autopilot in shots.js can drive the same controls a human uses.
export class Input {
  constructor(canvas, logicalWidth = 960, logicalHeight = 600) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;
    this.anyKey = false;
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
      if (!event.repeat) {
        this.pressed.add(event.key.toLowerCase());
        this.anyKey = true;
      }
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    const toLogical = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * this.logicalWidth,
        y: ((event.clientY - rect.top) / rect.height) * this.logicalHeight,
      };
    };
    canvas.addEventListener('pointermove', (event) => {
      const p = toLogical(event);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const p = toLogical(event);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.clicked = true;
      this.mouse.clickX = p.x;
      this.mouse.clickY = p.y;
      this.anyKey = true;
    });
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  /** True only on the frame the key went down. */
  hit(...names) {
    return names.some((n) => this.pressed.has(n));
  }

  /** Movement vector from WASD or the arrow keys, normalised. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('a', 'arrowleft')) x -= 1;
    if (this.down('d', 'arrowright')) x += 1;
    if (this.down('w', 'arrowup')) y -= 1;
    if (this.down('s', 'arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.sqrt(2);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  /** Consume one-frame state after the world has read it. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  /** Drive the controls from code (the screenshot autopilot uses this). */
  drive(keys, mouseClick) {
    this.keys = new Set(keys.map((k) => k.toLowerCase()));
    this.pressed = new Set(keys.map((k) => k.toLowerCase()));
    if (mouseClick) {
      this.mouse.clicked = true;
      this.mouse.clickX = mouseClick.x;
      this.mouse.clickY = mouseClick.y;
      this.mouse.x = mouseClick.x;
      this.mouse.y = mouseClick.y;
    }
  }
}
