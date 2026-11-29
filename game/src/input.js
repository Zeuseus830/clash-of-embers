// Keyboard input for two local players on one keyboard, plus the shared
// "no input" shape the AI and the title screen use. Every reader returns the
// same object: held directions/buttons for movement and blocking, and
// edge-triggered *Pressed flags for jumps and attacks.

export const KEYMAPS = [
  {
    label: 'Player 1',
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
  },
  {
    label: 'Player 2',
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    light: 'KeyK', heavy: 'KeyL', special: 'KeyM',
  },
];

// Human-readable control rows for the title screen, kept next to the keymaps
// so the printed controls can never drift from the real ones.
export const CONTROL_ROWS = [
  ['Move', 'A / D', '◀ / ▶'],
  ['Jump', 'W', '▲'],
  ['Block', 'S (or hold away)', '▼ (or hold away)'],
  ['Light attack', 'F', 'K'],
  ['Heavy attack', 'G', 'L'],
  ['Special', 'H', 'M'],
];

export function emptyInput() {
  return {
    left: false, right: false, jump: false, block: false,
    jumpPressed: false, lightPressed: false, heavyPressed: false, specialPressed: false,
  };
}

const GAME_CODES = new Set([
  ...KEYMAPS.flatMap((m) => Object.values(m).filter((v) => typeof v === 'string')),
  'Digit1', 'Digit2', 'Enter', 'Escape', 'Space',
]);

export class Keyboard {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.onKeyDown = (e) => {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    };
    this.onKeyUp = (e) => {
      this.down.delete(e.code);
    };
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  // Read one player's controls for this frame.
  read(playerIndex) {
    const map = KEYMAPS[playerIndex];
    const held = (code) => this.down.has(code);
    const hit = (code) => this.pressed.has(code);
    return {
      left: held(map.left),
      right: held(map.right),
      jump: held(map.jump),
      block: held(map.block),
      jumpPressed: hit(map.jump),
      lightPressed: hit(map.light),
      heavyPressed: hit(map.heavy),
      specialPressed: hit(map.special),
    };
  }

  // UI keys (mode select, rematch, back to title) are read globally.
  uiPressed(code) {
    return this.pressed.has(code);
  }

  // Call once per simulation step, after every reader has had its turn.
  endFrame() {
    this.pressed.clear();
  }
}
