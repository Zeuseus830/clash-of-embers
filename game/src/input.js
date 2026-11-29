// Keyboard input for both players. A player's intent is one plain object per step —
// { left, right, jump, block, light, heavy, special } — and it can come from the keyboard
// (here), from the AI (ai.js) or from a staged screenshot scene (shots.js); the combat code
// never cares which. Attack keys are edge-triggered by the fighter's own state machine, so
// holding a key never machine-guns a move.

import { KEYMAP } from './config.js';

const held = new Set();
let pressed = new Set();

export function initInput() {
  addEventListener('keydown', (e) => {
    if (e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); pressed.clear(); });
}

/** One player's intent from the keyboard this step. */
export function keyboardIntent(playerIndex) {
  const k = KEYMAP[playerIndex];
  return {
    left: held.has(k.left),
    right: held.has(k.right),
    jump: held.has(k.jump),
    block: held.has(k.block),
    light: pressed.has(k.light),
    heavy: pressed.has(k.heavy),
    special: pressed.has(k.special),
  };
}

/** Was this code pressed since the last step? (menus, pause, rematch) */
export function wasPressed(code) {
  return pressed.has(code);
}

/** Call once per step, after every reader has had its look. */
export function endInputStep() {
  pressed = new Set();
}

export const EMPTY_INTENT = Object.freeze({
  left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false,
});
