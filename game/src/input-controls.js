// Bellward Atlas — keyboard and mouse input. Movement keys are held state; E/F/M/Q/P/N are
// edge-triggered actions the main loop drains each frame. The mouse sets route pins, aims the
// interaction prompt, and zooms the camera with the wheel.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.actions = [];
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    this.zoomDelta = 0;
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (event.repeat) return;
      this.keys.add(key);
      if (key === 'e') this.actions.push('interact');
      if (key === 'f') this.actions.push('vehicle');
      if (key === 'm' || key === 'tab') { event.preventDefault(); this.actions.push('map'); }
      if (key === 'q') this.actions.push('toll');
      if (key === 'p' || key === 'escape') this.actions.push('pause');
      if (key === 'n') this.actions.push('music');
      if (key === 'h') this.actions.push('help');
      if (key === ' ' || key === 'enter') this.actions.push('confirm');
      if (key === '1') this.actions.push('buy1');
      if (key === '2') this.actions.push('buy2');
      if (key === '3') this.actions.push('buy3');
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    });
    canvas.addEventListener('mousedown', () => { this.mouse.down = true; this.mouse.clicked = true; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.zoomDelta += event.deltaY < 0 ? 1 : -1;
    }, { passive: false });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Movement intent as a unit-ish vector: x right, y down. */
  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  get sprinting() { return this.keys.has('shift'); }
  get interactHeld() { return this.keys.has('e'); }

  takeActions() {
    const taken = this.actions;
    this.actions = [];
    return taken;
  }

  takeClick() {
    const clicked = this.mouse.clicked;
    this.mouse.clicked = false;
    return clicked;
  }

  takeZoom() {
    const delta = this.zoomDelta;
    this.zoomDelta = 0;
    return delta;
  }
}
