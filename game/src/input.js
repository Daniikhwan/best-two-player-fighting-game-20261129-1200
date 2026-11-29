// Keyboard input: one shared listener, two independent control maps.
// P1 (Ember, left): WASD to move, F light, G heavy.
// P2 (Frost, right): arrows to move, K light, L heavy.
// Specials are direction + attack: Down+Light = projectile, Up+Light =
// uppercut, Forward+Heavy = dash strike. Holding Away blocks.
// Enter starts, R rematches, M mutes, H toggles the help card, Esc pauses.

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  light: 'KeyF', heavy: 'KeyG',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  light: 'KeyK', heavy: 'KeyL',
};

export class Input {
  constructor() {
    this.held = new Set();
    // Edge-triggered presses consumed once by the game loop.
    this.pressed = new Set();
    // When each key last went down, so a direction tapped in the same
    // instant as an attack still counts as its modifier (input buffering:
    // a Down+Light tapped inside one frame must still throw a fireball).
    this.pressedAt = new Map();
    this.onKeyDown = null; // (code) => void, for menus / UI keys
    this.onAnyKey = null;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.held.add(e.code);
      this.pressed.add(e.code);
      this.pressedAt.set(e.code, performance.now());
      if (this.onKeyDown) this.onKeyDown(e.code);
      if (this.onAnyKey) this.onAnyKey(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
    });
  }

  down(code) {
    return this.held.has(code);
  }

  // True once for the frame the key went down; the game loop clears it.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Held now, or tapped within the last `ms` — forgiving for specials.
  // The window is deliberately generous: an attack press is sticky until
  // the next frame, but a direction is only sampled per frame, so a
  // direction released in the same instant as the attack must still count.
  recent(code, ms = 250) {
    const at = this.pressedAt.get(code);
    return at !== undefined && performance.now() - at <= ms;
  }

  endFrame() {
    this.pressed.clear();
  }

  // Read one player's stick + buttons for this frame.
  readPlayer(map, facing) {
    const left = this.down(map.left);
    const right = this.down(map.right);
    // "Forward" is always toward the opponent; P1 faces right, P2 faces left.
    const forwardKey = facing > 0 ? map.right : map.left;
    const forward = this.down(forwardKey) || this.recent(forwardKey);
    const back = facing > 0 ? left : right;
    return {
      left, right,
      up: this.down(map.up) || this.recent(map.up),
      down: this.down(map.down) || this.recent(map.down),
      forward, back,
      light: this.wasPressed(map.light),
      heavy: this.wasPressed(map.heavy),
      lightHeld: this.down(map.light),
      heavyHeld: this.down(map.heavy),
    };
  }
}
