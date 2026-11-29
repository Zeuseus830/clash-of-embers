// The fighting itself: fighter state machines, move phases, hit resolution,
// blocking and chip damage, knockback, and the particle/text effects that
// sell each blow. Rendering reads this state; nothing here touches the DOM.

import {
  GROUND_Y, GRAVITY, STAGE_LEFT, STAGE_RIGHT, MAX_HP, CHIP_DIVISOR, moveTotal,
} from './config.js';
import { rngRange } from './random.js';

export function createFighter(def, x, facing) {
  return {
    def,
    x, y: GROUND_Y, vx: 0, vy: 0, facing,
    hp: MAX_HP, displayHp: MAX_HP,
    state: 'idle', // idle | attack | hitstun | blockstun | ko | win
    moveKey: null, move: null, moveFrame: 0, moveHitDone: true,
    stun: 0, flash: 0, shieldT: 0, blocking: false,
    roundsWon: 0, bobPhase: Math.random() * 6.28,
  };
}

// Reset for the next round; roundsWon deliberately survives.
export function resetFighterForRound(f, x, facing) {
  f.x = x; f.y = GROUND_Y; f.vx = 0; f.vy = 0; f.facing = facing;
  f.hp = MAX_HP; f.displayHp = MAX_HP;
  f.state = 'idle';
  f.moveKey = null; f.move = null; f.moveFrame = 0; f.moveHitDone = true;
  f.stun = 0; f.flash = 0; f.shieldT = 0; f.blocking = false;
}

export class Effects {
  constructor() {
    this.particles = [];
    this.texts = [];
    this.rings = [];
  }

  clear() {
    this.particles.length = 0;
    this.texts.length = 0;
    this.rings.length = 0;
  }

  burst(x, y, color, count, power, rng) {
    for (let i = 0; i < count; i++) {
      const ang = rngRange(rng, 0, Math.PI * 2);
      const sp = rngRange(rng, power * 0.3, power);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 1.2,
        life: 0, maxLife: rngRange(rng, 14, 30),
        size: rngRange(rng, 2, 4.6),
        color,
      });
    }
  }

  damageText(x, y, amount, color) {
    this.texts.push({ x, y, str: `-${amount}`, color, life: 0, maxLife: 46 });
  }

  ring(x, y, color) {
    this.rings.push({ x, y, color, life: 0, maxLife: 16 });
  }

  update() {
    for (const p of this.particles) {
      p.life++;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22;
      p.vx *= 0.96;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
    for (const t of this.texts) {
      t.life++;
      t.y -= 0.7;
    }
    this.texts = this.texts.filter((t) => t.life < t.maxLife);
    for (const r of this.rings) r.life++;
    this.rings = this.rings.filter((r) => r.life < r.maxLife);
  }
}

function isBlocking(f, foe, input) {
  // A fighter already in blockstun keeps guarding while the input is held,
  // so a fast follow-up cannot slip through a held block for full damage.
  if ((f.state !== 'idle' && f.state !== 'blockstun') || f.y < GROUND_Y) return false;
  if (input.block) return true;
  // Holding away from the opponent also blocks.
  return foe.x < f.x ? input.right : input.left;
}

function startMove(f, key, world) {
  f.state = 'attack';
  f.moveKey = key;
  f.move = f.def.moves[key];
  f.moveFrame = 0;
  f.moveHitDone = false;
  world.sound.swing(key !== 'light');
}

function resolveHit(att, def, world) {
  const move = att.move;
  att.moveHitDone = true;
  const contactX = def.x - def.facing * def.def.width * 0.3;
  const contactY = def.y - def.def.height * 0.62;
  if (def.blocking) {
    const chip = Math.max(1, Math.floor(move.damage / CHIP_DIVISOR));
    def.hp = Math.max(0, def.hp - chip);
    def.state = 'blockstun';
    def.stun = move.blockstun;
    def.vx = att.facing * move.knock * 0.55;
    def.shieldT = 12;
    world.fx.ring(contactX, contactY, '#bfe8ff');
    world.fx.burst(contactX, contactY, '#bfe8ff', 6, 2.6, world.rng);
    world.fx.damageText(def.x, def.y - def.def.height - 14, chip, '#bfe8ff');
    world.sound.block();
    world.hitstop = Math.max(world.hitstop, 2);
    if (def.hp <= 0) return def;
    return null;
  }
  def.hp = Math.max(0, def.hp - move.damage);
  def.flash = 7;
  def.vx = att.facing * move.knock;
  if (move.damage >= 9) def.vy = Math.min(def.vy, -2.6);
  world.fx.burst(contactX, contactY, att.def.colors.accent, 14, 4.4, world.rng);
  world.fx.burst(contactX, contactY, '#ffffff', 5, 2.6, world.rng);
  world.fx.damageText(def.x, def.y - def.def.height - 14, move.damage, '#ffe9b0');
  world.sound.hit(move.damage >= 9);
  world.hitstop = Math.max(world.hitstop, move.hitstop);
  world.shake = Math.max(world.shake, move.damage >= 9 ? 7 : 3.5);
  if (def.hp <= 0) {
    def.state = 'ko';
    def.vy = -5.2;
    def.vx = att.facing * move.knock * 1.25;
    world.sound.ko();
    return def;
  }
  def.state = 'hitstun';
  def.stun = move.hitstun;
  return null;
}

function tryHit(att, def, world) {
  const move = att.move;
  const front = att.x + att.facing * att.def.width / 2;
  const tip = front + att.facing * move.reach;
  const lo = Math.min(front, tip);
  const hi = Math.max(front, tip);
  const defLo = def.x - def.def.width / 2;
  const defHi = def.x + def.def.width / 2;
  if (hi < defLo || lo > defHi) {
    // A spinning special also threatens the space behind the attacker.
    if (!move.spin) return null;
    const backTip = att.x - att.facing * move.reach * 0.7;
    const blo = Math.min(att.x, backTip);
    const bhi = Math.max(att.x, backTip);
    if (bhi < defLo || blo > defHi) return null;
  }
  if (Math.abs(att.y - def.y) > 96) return null;
  return resolveHit(att, def, world);
}

function updateFighter(f, foe, input, world) {
  if (f.flash > 0) f.flash--;
  if (f.shieldT > 0) f.shieldT--;
  f.blocking = isBlocking(f, foe, input);

  if (f.state === 'ko' || f.state === 'win') {
    // No control; just settle under gravity.
  } else if (f.state === 'hitstun' || f.state === 'blockstun') {
    f.stun--;
    f.vx *= 0.82;
    if (f.stun <= 0) f.state = 'idle';
  } else if (f.state === 'attack') {
    const move = f.move;
    f.moveFrame++;
    const inActive = f.moveFrame > move.startup && f.moveFrame <= move.startup + move.active;
    if (f.y >= GROUND_Y) f.vx = f.facing * move.lunge;
    else f.vx *= 0.98;
    if (inActive && !f.moveHitDone) {
      const ko = tryHit(f, foe, world);
      if (ko) return ko;
    }
    if (f.moveFrame >= moveTotal(move)) {
      f.state = 'idle';
      f.move = null;
      f.moveKey = null;
    }
  } else {
    // Idle: the only state that reads fresh commands.
    if (input.lightPressed) startMove(f, 'light', world);
    else if (input.heavyPressed) startMove(f, 'heavy', world);
    else if (input.specialPressed) startMove(f, 'special', world);
    else {
      const airControl = f.y < GROUND_Y ? 0.62 : 1;
      let dir = 0;
      if (input.left) dir -= 1;
      if (input.right) dir += 1;
      f.vx = dir * f.def.walk * airControl;
      if (input.jumpPressed && f.y >= GROUND_Y) {
        f.vy = f.def.jumpVel;
        world.sound.jump();
      }
    }
  }

  // Integrate and collide with the stage.
  f.x += f.vx;
  f.y += f.vy;
  if (f.y < GROUND_Y) f.vy += GRAVITY;
  if (f.y >= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
    if (f.state === 'idle') f.vx = 0;
  }
  if (f.x < STAGE_LEFT) f.x = STAGE_LEFT;
  if (f.x > STAGE_RIGHT) f.x = STAGE_RIGHT;

  // The health bar's ghost value trails the real one.
  if (f.displayHp > f.hp) f.displayHp = Math.max(f.hp, f.displayHp - 0.55);
  else f.displayHp = f.hp;
  return null;
}

function separate(a, b) {
  if (a.state === 'ko' || b.state === 'ko') return;
  const minGap = (a.def.width + b.def.width) / 2 - 4;
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minGap) return;
  if (Math.abs(a.y - b.y) > 60) return;
  const push = (minGap - Math.abs(dx)) / 2;
  const sign = dx >= 0 ? 1 : -1;
  a.x -= sign * push;
  b.x += sign * push;
  if (a.x < STAGE_LEFT) { b.x += STAGE_LEFT - a.x; a.x = STAGE_LEFT; }
  if (b.x > STAGE_RIGHT) { a.x -= b.x - STAGE_RIGHT; b.x = STAGE_RIGHT; }
}

// Advance the whole fight one frame. Returns the fighter who was knocked
// out this frame, or null. world carries { fx, sound, rng, hitstop, shake }.
export function updateCombat(fighters, inputs, world) {
  const [a, b] = fighters;
  let ko = updateFighter(a, b, inputs[0], world);
  if (!ko) ko = updateFighter(b, a, inputs[1], world);
  separate(a, b);
  for (const f of fighters) {
    const foe = f === a ? b : a;
    if (f.state === 'idle' && f.y >= GROUND_Y && foe.state !== 'ko') {
      f.facing = foe.x >= f.x ? 1 : -1;
    }
  }
  return ko;
}
