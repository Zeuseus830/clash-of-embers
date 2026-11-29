// Clash of Embers — the numbers of the game: the stage, the clock, and the two fighters with
// every move's reach, speed and recovery. One file holds the tuning so a balance pass touches
// nothing else. Frames are 1/60 s steps; distances are canvas pixels. The design in one line:
// Bram trades speed for reach and damage, Sable trades damage for speed and a longer dash.

export const VIEW_W = 960;
export const VIEW_H = 540;
export const GROUND_Y = 468;          // the stone floor both fighters stand on
export const STAGE_LEFT = 36;         // walls of the arena
export const STAGE_RIGHT = VIEW_W - 36;
export const GRAVITY = 0.85;
export const ROUND_SECONDS = 60;      // the clock on every round
export const ROUNDS_TO_WIN = 2;       // best of three
export const MAX_HP = 100;

// A move: startup frames before it can hit, active frames while its reach is live, recovery
// frames after, how far its hitbox reaches past the fighter's hand, damage on a clean hit and
// on a block (chip), how long the victim is stunned, how far they are pushed, and how many
// frames the whole game freezes when it lands (hit-stop, the feel of weight).
export const FIGHTERS = [
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Ember-Smith',
    hp: MAX_HP,
    walkSpeed: 2.3,
    jumpVelocity: 13.5,
    bodyWidth: 58,
    bodyHeight: 122,
    reachBonus: 30,                    // his hammer arm starts further out
    colors: { main: '#c8501e', dark: '#7e2f10', light: '#f08b4d', skin: '#e8b48c', accent: '#ffd23e' },
    moves: {
      light:   { startup: 7,  active: 4, recovery: 11, reach: 66, damage: 6,  chip: 1, hitstun: 11, blockstun: 7,  pushback: 3.2, hitstop: 3 },
      heavy:   { startup: 15, active: 5, recovery: 23, reach: 92, damage: 13, chip: 2, hitstun: 17, blockstun: 11, pushback: 6.5, hitstop: 7 },
      special: { startup: 10, active: 10, recovery: 20, reach: 62, damage: 10, chip: 2, hitstun: 15, blockstun: 10, pushback: 8.0, hitstop: 6, dashSpeed: 7.5, label: 'EMBER CHARGE' },
    },
  },
  {
    id: 'sable',
    name: 'SABLE',
    title: 'the Storm-Duellist',
    hp: MAX_HP,
    walkSpeed: 3.5,
    jumpVelocity: 14.5,
    bodyWidth: 42,
    bodyHeight: 106,
    reachBonus: 16,
    colors: { main: '#1f7f8c', dark: '#0f4a56', light: '#4fc3cf', skin: '#f0c8a8', accent: '#c9f24e' },
    moves: {
      light:   { startup: 4,  active: 3, recovery: 7,  reach: 50, damage: 4,  chip: 1, hitstun: 9,  blockstun: 6,  pushback: 2.2, hitstop: 2 },
      heavy:   { startup: 9,  active: 4, recovery: 15, reach: 64, damage: 8,  chip: 1, hitstun: 13, blockstun: 9,  pushback: 4.2, hitstop: 5 },
      special: { startup: 7,  active: 8, recovery: 14, reach: 56, damage: 7,  chip: 1, hitstun: 12, blockstun: 8,  pushback: 5.0, hitstop: 4, dashSpeed: 10.5, label: 'STORM LUNGE' },
    },
  },
];

// The two keyboards. Player 1 on the left hand, player 2 on the right hand and arrows.
export const KEYMAP = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'Comma', heavy: 'Period', special: 'Slash' },
];

export const CONTROL_LINES = [
  ['BRAM (P1)', 'A / D move · W jump · S block · F light · G heavy · H Ember Charge'],
  ['SABLE (P2)', '← / → move · ↑ jump · ↓ block · , light · . heavy · / Storm Lunge'],
];
