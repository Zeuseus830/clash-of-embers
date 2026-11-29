// A distance-aware opponent. The AI re-plans a few times a second and plays
// through the exact same input shape a keyboard produces: it walks in when
// it is out of range, attacks with whichever move actually reaches, blocks
// some of what it sees coming, jumps in from far away and swats at jump-ins.

import { GROUND_Y, threatRange } from './config.js';
import { emptyInput } from './input.js';
import { rngChance } from './random.js';

export class AiController {
  constructor(me, foe, rng) {
    this.me = me;
    this.foe = foe;
    this.rng = rng;
    this.thinkIn = 0;
    this.hold = emptyInput();
    this.holdFrames = 0;
    this.blockUntil = 0;
    this.frame = 0;
    this.reactedThisMove = false;
  }

  reset() {
    this.thinkIn = 0;
    this.hold = emptyInput();
    this.holdFrames = 0;
    this.blockUntil = 0;
    this.reactedThisMove = false;
  }

  gap() {
    return Math.abs(this.foe.x - this.me.x);
  }

  towardKey() {
    return this.foe.x >= this.me.x ? 'right' : 'left';
  }

  awayKey() {
    return this.foe.x >= this.me.x ? 'left' : 'right';
  }

  // Which of my moves connect from here, longest first.
  reachingMoves() {
    const gap = this.gap();
    return ['special', 'heavy', 'light'].filter(
      (key) => threatRange(this.me.def, this.foe.def, this.me.def.moves[key]) >= gap - 4,
    );
  }

  plan() {
    const me = this.me;
    const foe = this.foe;
    const rng = this.rng;
    const out = emptyInput();
    const gap = this.gap();

    // Swat a jump-in out of the air before anything else.
    if (foe.y < GROUND_Y - 46 && gap < threatRange(me.def, foe.def, me.def.moves.heavy) + 26) {
      if (rngChance(rng, 0.6)) {
        out.heavyPressed = true;
        return out;
      }
    }

    // Defend against a move that is about to become active. The reaction is
    // rolled once per incoming attack and latched: re-rolling every frame
    // would make slow, readable moves blockable almost every single time.
    if (foe.state === 'attack') {
      if (!this.reactedThisMove && foe.moveFrame <= 1) {
        this.reactedThisMove = true;
        if (gap < threatRange(foe.def, me.def, foe.move) + 34 && rngChance(rng, 0.55)) {
          this.blockUntil = this.frame + foe.move.startup + 6;
        }
      }
    } else {
      this.reactedThisMove = false;
    }
    if (this.frame < this.blockUntil) {
      // Mostly plant the feet and guard; drifting back every time would let
      // a fast walker slip out of range of anything slow and heavy.
      if (rngChance(rng, 0.7)) out.block = true;
      else out[this.awayKey()] = true;
      return out;
    }

    const reaching = this.reachingMoves();
    if (reaching.length > 0) {
      // In range: usually strike, sometimes pause or step back to bait.
      const roll = rng();
      if (roll < 0.62) {
        // Weighted choice among the moves that actually reach from here.
        const weights = { light: 0.46, heavy: 0.32, special: 0.22 };
        const total = reaching.reduce((sum, key) => sum + weights[key], 0);
        let dice = rng() * total;
        let pick = reaching[reaching.length - 1];
        for (const key of reaching) {
          dice -= weights[key];
          if (dice <= 0) { pick = key; break; }
        }
        out[`${pick}Pressed`] = true;
        return out;
      }
      if (roll < 0.74) {
        out[this.awayKey()] = true; // small retreat
        return out;
      }
      out.block = true; // brief guard, waiting for the opponent's move
      return out;
    }

    // Out of range: close the distance, with the odd jump-in from far out.
    out[this.towardKey()] = true;
    if (gap > 300 && me.y >= GROUND_Y && rngChance(rng, 0.05)) {
      out.jumpPressed = true;
    }
    if (me.y < GROUND_Y && gap < threatRange(me.def, foe.def, me.def.moves.light) + 30) {
      if (rngChance(rng, 0.5)) out.lightPressed = true;
      else if (rngChance(rng, 0.3)) out.heavyPressed = true;
    }
    return out;
  }

  read() {
    this.frame++;
    const me = this.me;
    if (me.state === 'ko' || this.foe.state === 'ko') return emptyInput();
    if (me.state === 'hitstun' || me.state === 'blockstun' || me.state === 'attack') {
      return emptyInput();
    }
    if (this.holdFrames > 0) {
      this.holdFrames--;
      return { ...this.hold };
    }
    this.thinkIn--;
    const out = this.plan();
    // Movement plans persist for a few frames so the walk looks deliberate;
    // attack plans are single-frame presses.
    const isMoveOnly = !out.lightPressed && !out.heavyPressed && !out.specialPressed && !out.jumpPressed;
    if (isMoveOnly) {
      this.hold = out;
      this.holdFrames = 3 + Math.floor(this.rng() * 5);
    }
    return out;
  }
}
