// The computer opponent: a controller that reads the fight the way a player does and returns
// the same intent object the keyboard returns. It re-plans every few steps — walk to the edge
// of its best move's reach, strike, sometimes block an incoming swing, sometimes retreat or
// leap in. It thinks in ranges, not in certainties, so it can be read and beaten; in demo
// mode both corners run it and the better plan wins the round.

import { reachEnd } from './combat.js';

export class AiController {
  constructor(rng, style = {}) {
    this.rng = rng;
    this.plan = 'approach';
    this.planUntil = 0;
    this.attackCooldown = 0;
    this.blockUntil = 0;
    this.aggression = style.aggression ?? 0.62;   // how often an in-range plan is an attack
    this.nerves = style.nerves ?? 0.6;            // how often it answers a swing with a block
  }

  /** The intent for this step. `tick` is the fight's step counter. */
  decide(self, foe, tick) {
    const intent = { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false };
    if (self.state === 'ko' || self.state === 'win') return intent;

    const toward = foe.x >= self.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    const dist = Math.abs(foe.x - self.x);
    const myHeavy = self.def.moves.heavy;
    const myLight = self.def.moves.light;
    const heavyRange = Math.abs(reachEnd(self, myHeavy) - self.x) + foe.def.bodyWidth / 2;
    const lightRange = Math.abs(reachEnd(self, myLight) - self.x) + foe.def.bodyWidth / 2;
    const foeThreat = foe.attack
      ? Math.abs(reachEnd(foe, foe.attack.move) - foe.x) + self.def.bodyWidth / 2 + 26
      : 0;

    if (this.attackCooldown > 0) this.attackCooldown -= 1;

    // Answer an incoming swing first: block if it can reach and the nerves hold.
    if (foe.attack && foe.attack.frame <= foe.attack.move.startup && dist < foeThreat && this.rng() < this.nerves) {
      this.blockUntil = tick + 12 + Math.floor(this.rng() * 10);
    }
    if (tick < this.blockUntil) {
      intent.block = true;
      intent[away] = this.rng() < 0.3;
      return intent;
    }

    if (tick >= this.planUntil) {
      this.plan = this.choosePlan(self, foe, dist, heavyRange);
      this.planUntil = tick + 9 + Math.floor(this.rng() * 12);
    }

    switch (this.plan) {
      case 'approach':
        intent[toward] = true;
        if (dist < 300 && this.rng() < 0.05) intent.jump = true;      // the odd leap-in
        if (dist < 330 && self.def.moves.special.dashSpeed && this.rng() < 0.012 && this.attackCooldown <= 0) {
          intent.special = true;                                       // dash in with the special
          this.attackCooldown = 50;
        }
        break;
      case 'retreat':
        intent[away] = true;
        if (this.rng() < 0.25) intent.block = true;
        break;
      case 'strike-light':
        if (this.attackCooldown <= 0) { intent.light = true; this.attackCooldown = 26 + Math.floor(this.rng() * 22); }
        else intent[toward] = true;
        break;
      case 'strike-heavy':
        if (this.attackCooldown <= 0) { intent.heavy = true; this.attackCooldown = 44 + Math.floor(this.rng() * 26); }
        else intent[toward] = true;
        break;
      case 'strike-special':
        if (this.attackCooldown <= 0) { intent.special = true; this.attackCooldown = 60 + Math.floor(this.rng() * 30); }
        else intent[toward] = true;
        break;
      case 'antiair':
        if (this.attackCooldown <= 0) { intent.heavy = true; this.attackCooldown = 40; }
        break;
      default:
        intent.block = this.rng() < 0.4;
    }

    // Never walk past the opponent's face while planning to strike from range.
    if (dist <= lightRange && (this.plan === 'strike-light' || this.plan === 'strike-heavy')) {
      intent.left = false;
      intent.right = false;
    }
    return intent;
  }

  choosePlan(self, foe, dist, heavyRange) {
    const r = this.rng();
    if (foe.y < 408 && dist < 130) return 'antiair';  // they jumped in (the floor is 468)
    if (dist > heavyRange + 26) return r < 0.82 ? 'approach' : 'wait';
    if (dist > heavyRange - 14) {
      // At the edge of heavy reach: mostly swing the long move, sometimes step in.
      if (r < this.aggression * 0.55) return 'strike-heavy';
      if (r < this.aggression * 0.75) return 'strike-special';
      return 'approach';
    }
    // Inside heavy reach: mix light and heavy so the defence cannot settle.
    if (r < this.aggression * 0.5) return 'strike-light';
    if (r < this.aggression * 0.8) return 'strike-heavy';
    if (r < 0.86) return 'retreat';
    return 'wait';
  }
}
