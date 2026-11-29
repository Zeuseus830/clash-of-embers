// Clash of Embers — central tuning table.
// Everything the other modules need to agree on lives here: the stage, the
// physics constants, the round rules and the two fighters with their moves.
// A move is described by damage, reach (pixels past the attacker's front
// edge), and its startup / active / recovery frames at 60 fps.

export const VIEW_W = 960;
export const VIEW_H = 540;
export const GROUND_Y = 452;
export const STAGE_LEFT = 40;
export const STAGE_RIGHT = 920;

export const GRAVITY = 0.78;
export const MAX_HP = 100;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const CHIP_DIVISOR = 8; // a blocked hit still scratches for damage/8, at least 1

export const FIGHTERS = [
  {
    id: 'bram',
    name: 'BRAM',
    epithet: 'the Forge Smith',
    walk: 2.35,
    jumpVel: -13.9,
    width: 48,
    height: 106,
    colors: {
      main: '#e8722a',
      dark: '#8f3f10',
      light: '#ffb37a',
      skin: '#f2c49b',
      hair: '#4a2a12',
      accent: '#ffd23e',
      weapon: '#c9ced6',
      weaponDark: '#7d838e',
    },
    moves: {
      light: {
        label: 'Hammer Jab', damage: 7, reach: 64,
        startup: 7, active: 3, recovery: 12,
        hitstun: 11, blockstun: 7, knock: 3.2, hitstop: 3, lunge: 1.2,
      },
      heavy: {
        label: 'Forge Slam', damage: 13, reach: 92,
        startup: 13, active: 4, recovery: 24,
        hitstun: 19, blockstun: 12, knock: 6.4, hitstop: 6, lunge: 2.6,
      },
      special: {
        label: 'Ember Whirl', damage: 11, reach: 74, spin: true,
        startup: 13, active: 6, recovery: 21,
        hitstun: 16, blockstun: 10, knock: 5.0, hitstop: 5, lunge: 2.2,
      },
    },
  },
  {
    id: 'sable',
    name: 'SABLE',
    epithet: 'the Needle Duelist',
    walk: 3.15,
    jumpVel: -15.4,
    width: 38,
    height: 100,
    colors: {
      main: '#1fa8a0',
      dark: '#0d5f5b',
      light: '#8fe3dc',
      skin: '#f6cfae',
      hair: '#10333d',
      accent: '#d9fff8',
      weapon: '#e8f4f2',
      weaponDark: '#8aa8a4',
    },
    moves: {
      light: {
        label: 'Needle Flick', damage: 5, reach: 60,
        startup: 5, active: 3, recovery: 11,
        hitstun: 9, blockstun: 6, knock: 2.4, hitstop: 2, lunge: 0.7,
      },
      heavy: {
        label: 'Lunging Thrust', damage: 9, reach: 80,
        startup: 11, active: 4, recovery: 19,
        hitstun: 15, blockstun: 10, knock: 4.6, hitstop: 4, lunge: 3.2,
      },
      special: {
        label: 'Slipstream Dash', damage: 8, reach: 66, dash: true,
        startup: 9, active: 5, recovery: 17,
        hitstun: 13, blockstun: 9, knock: 4.0, hitstop: 4, lunge: 5.0,
      },
    },
  },
];

// Total frames a move keeps its owner busy; used by the state machine and AI.
export function moveTotal(move) {
  return move.startup + move.active + move.recovery;
}

// Centre-to-centre distance at which a move just connects: the attacker's
// front edge plus reach must cross the defender's front edge.
export function threatRange(attacker, defender, move) {
  return attacker.width / 2 + move.reach + defender.width / 2;
}
