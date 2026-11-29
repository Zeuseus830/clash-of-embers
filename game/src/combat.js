// The fight itself: two fighters, their states, and how a step of the game moves them.
// A fighter walks, jumps, blocks, and attacks through startup, active and recovery frames;
// an attack lands when its reach, measured from the attacker's front, crosses the other
// fighter's body while the move is active. A blocked hit deals chip damage and a short
// block-stun; a clean hit deals full damage, a longer hit-stun, pushback, sparks — and the
// hit-stop the caller applies by freezing the world for a few frames.

import { FIGHTERS, GRAVITY, GROUND_Y, MAX_HP, STAGE_LEFT, STAGE_RIGHT } from './config.js';
import { sfx } from './sound.js';

export function createFighter(defIndex, x, facing) {
  const def = FIGHTERS[defIndex];
  return {
    def,
    defIndex,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: def.hp,
    displayHp: def.hp,
    state: 'idle',           // idle | attack | hitstun | blockstun | ko | win
    attack: null,            // { key, move, frame, hasHit } while state is 'attack'
    stun: 0,
    flash: 0,                // frames of white flash after taking a hit
    walkPhase: 0,
    roundsWon: 0,
    blockingNow: false,
  };
}

/** Both fighters back on their marks, full health, for a new round. */
export function resetRound(fighters) {
  const marks = [300, 660];
  fighters.forEach((f, i) => {
    f.x = marks[i];
    f.y = GROUND_Y;
    f.vx = 0;
    f.vy = 0;
    f.facing = i === 0 ? 1 : -1;
    f.hp = MAX_HP;
    f.displayHp = MAX_HP;
    f.state = 'idle';
    f.attack = null;
    f.stun = 0;
    f.flash = 0;
    f.blockingNow = false;
  });
}

/** A fighter's front edge: where their body ends and their reach begins. */
export function frontOf(f) {
  return f.x + f.facing * (f.def.bodyWidth / 2);
}

/** How far a move's hitbox reaches, in world x, at its longest. */
export function reachEnd(f, move) {
  return frontOf(f) + f.facing * (f.def.reachBonus + move.reach);
}

function isBlocking(f, foe, intent) {
  if (f.state !== 'idle' || f.y < GROUND_Y) return false;
  const holdingAway = (foe.x > f.x && intent.left) || (foe.x < f.x && intent.right);
  return intent.block || holdingAway;
}

function startAttack(f, key) {
  const move = f.def.moves[key];
  f.state = 'attack';
  f.attack = { key, move, frame: 0, hasHit: false };
  if (key === 'light') sfx.swing(); else sfx.swingHeavy();
}

function burst(fx, x, y, color, count, speed, kind = 'spark') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    fx.push({
      kind, x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: 0, maxLife: 14 + Math.random() * 12,
      color, size: 1.6 + Math.random() * 2.4,
    });
  }
}

function dust(fx, x, y, count = 5) {
  for (let i = 0; i < count; i++) {
    fx.push({
      kind: 'dust', x: x + (Math.random() - 0.5) * 26, y: y - Math.random() * 4,
      vx: (Math.random() - 0.5) * 0.8, vy: -0.3 - Math.random() * 0.5,
      life: 0, maxLife: 20 + Math.random() * 14, color: '#9a8874', size: 3 + Math.random() * 4,
    });
  }
}

/**
 * Advance the whole fight one step. `world` holds { fighters, fx, hitstop, shake }.
 * Returns the events that happened: { type: 'hit'|'block'|'ko', ... } for the caller's
 * announcements and round bookkeeping.
 */
export function stepFight(world, intents) {
  const [a, b] = world.fighters;
  const events = [];
  stepFighter(world, a, b, intents[0], events);
  stepFighter(world, b, a, intents[1], events);
  keepBodiesApart(world.fighters);
  for (const f of world.fighters) {
    f.x = Math.min(STAGE_RIGHT, Math.max(STAGE_LEFT, f.x));
    if (f.flash > 0) f.flash -= 1;
    f.displayHp += (f.hp - f.displayHp) * 0.12;
    if (Math.abs(f.hp - f.displayHp) < 0.05) f.displayHp = f.hp;
  }
  stepFx(world);
  if (world.shake > 0) world.shake *= 0.86;
  if (world.shake < 0.15) world.shake = 0;
  return events;
}

function stepFighter(world, f, foe, intent, events) {
  const fx = world.fx;

  if (f.state === 'ko') {
    if (f.y < GROUND_Y) {
      f.vy += GRAVITY;
      f.y = Math.min(GROUND_Y, f.y + f.vy);
      f.x += f.vx;
      f.vx *= 0.8;
      if (f.y >= GROUND_Y) dust(fx, f.x, GROUND_Y, 8);
    }
    return;
  }
  if (f.state === 'win') return;

  // Face the opponent whenever free to do so.
  if (f.state === 'idle') f.facing = foe.x >= f.x ? 1 : -1;
  f.blockingNow = isBlocking(f, foe, intent);

  if (f.state === 'hitstun' || f.state === 'blockstun') {
    f.stun -= 1;
    f.x += f.vx;
    f.vx *= 0.78;
    applyGravity(f, fx);
    if (f.stun <= 0) f.state = 'idle';
    return;
  }

  if (f.state === 'attack') {
    const atk = f.attack;
    atk.frame += 1;
    const m = atk.move;
    // A special move carries the body forward through its startup and active frames.
    if (m.dashSpeed && atk.frame <= m.startup + m.active) {
      f.x += f.facing * m.dashSpeed;
    }
    if (!atk.hasHit && atk.frame > m.startup && atk.frame <= m.startup + m.active) {
      if (tryHit(world, f, foe, events)) atk.hasHit = true;
    }
    applyGravity(f, fx);
    if (atk.frame >= m.startup + m.active + m.recovery) {
      f.state = 'idle';
      f.attack = null;
    }
    return;
  }

  // Free to act.
  if (intent.light) return startAttack(f, 'light');
  if (intent.heavy) return startAttack(f, 'heavy');
  if (intent.special) return startAttack(f, 'special');

  if (f.y >= GROUND_Y) {
    if (intent.jump) {
      f.vy = -f.def.jumpVelocity;
      f.y += f.vy;
      sfx.jump();
      dust(fx, f.x, GROUND_Y, 4);
    } else if (!f.blockingNow) {
      if (intent.left) { f.x -= f.def.walkSpeed; f.walkPhase += 0.22; }
      if (intent.right) { f.x += f.def.walkSpeed; f.walkPhase += 0.22; }
    }
  } else {
    // Air control, gentler than ground walking.
    if (intent.left) f.x -= f.def.walkSpeed * 0.55;
    if (intent.right) f.x += f.def.walkSpeed * 0.55;
  }
  applyGravity(f, fx);
}

function applyGravity(f, fx) {
  if (f.y < GROUND_Y || f.vy < 0) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      dust(fx, f.x, GROUND_Y, 3);
    }
  }
}

/** One attack's active frame against the other fighter: does it connect, and what happens. */
function tryHit(world, attacker, defender, events) {
  const m = attacker.attack.move;
  const end = reachEnd(attacker, m);
  const near = Math.min(attacker.x, end);
  const far = Math.max(attacker.x, end);
  const halfBody = defender.def.bodyWidth / 2;
  const overlapsX = defender.x + halfBody >= near && defender.x - halfBody <= far;
  const overlapsY = Math.abs(attacker.y - defender.y) < 96;
  if (!overlapsX || !overlapsY || defender.state === 'ko') return false;

  const contactX = defender.x - defender.facing * halfBody * 0.4;
  const contactY = defender.y - defender.def.bodyHeight * 0.62;
  const wasBlocking = defender.blockingNow && defender.state === 'idle';

  if (wasBlocking) {
    defender.hp = Math.max(0, defender.hp - m.chip);
    defender.state = 'blockstun';
    defender.stun = m.blockstun;
    defender.vx = attacker.facing * m.pushback * 0.55;
    world.fx.push({ kind: 'ring', x: contactX, y: contactY, vx: 0, vy: 0, life: 0, maxLife: 12, color: '#bfe8ff', size: 6 });
    burst(world.fx, contactX, contactY, '#bfe8ff', 6, 2.6);
    sfx.block();
    events.push({ type: 'block', attacker, defender, move: m });
    if (defender.hp <= 0) knockOut(world, attacker, defender, events);
    return true;
  }

  defender.hp = Math.max(0, defender.hp - m.damage);
  defender.flash = 4;
  defender.vx = attacker.facing * m.pushback;
  world.hitstop = Math.max(world.hitstop, m.hitstop);
  world.shake = Math.max(world.shake, m.damage >= 10 ? 7 : 3.5);
  burst(world.fx, contactX, contactY, attacker.def.colors.accent, m.damage >= 10 ? 18 : 11, m.damage >= 10 ? 4.4 : 3.2);
  burst(world.fx, contactX, contactY, '#ffffff', 5, 2.4);
  world.fx.push({
    kind: 'text', x: contactX, y: contactY - 26, vx: 0, vy: -0.9,
    life: 0, maxLife: 34, color: '#ffe9b0', size: 15, text: `-${m.damage}`,
  });
  if (m.damage >= 10) sfx.hitHeavy(); else sfx.hit();
  events.push({ type: 'hit', attacker, defender, move: m });
  if (defender.hp <= 0) {
    knockOut(world, attacker, defender, events);
  } else {
    defender.state = 'hitstun';
    defender.stun = m.hitstun;
    defender.attack = null;
  }
  return true;
}

function knockOut(world, attacker, defender, events) {
  defender.hp = 0;
  defender.state = 'ko';
  defender.attack = null;
  defender.vy = -5.5;
  defender.y += defender.vy;
  defender.vx = attacker.facing * 5;
  world.hitstop = Math.max(world.hitstop, 10);
  world.shake = 10;
  sfx.ko();
  events.push({ type: 'ko', winner: attacker, loser: defender });
}

/** Two bodies may not share the floor: push each out of the other's space. */
function keepBodiesApart(fighters) {
  const [a, b] = fighters;
  if (a.state === 'ko' || b.state === 'ko') return;
  if (Math.abs(a.y - b.y) > 40) return;
  const minGap = (a.def.bodyWidth + b.def.bodyWidth) / 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2 * Math.sign(gap || 1);
    a.x -= push;
    b.x += push;
  }
}

function stepFx(world) {
  const fx = world.fx;
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i];
    p.life += 1;
    p.x += p.vx;
    p.y += p.vy;
    if (p.kind === 'spark') { p.vx *= 0.88; p.vy = p.vy * 0.88 + 0.12; }
    if (p.life >= p.maxLife) fx.splice(i, 1);
  }
}

/** Sparks and dust for a staged scene (shots.js) without running a whole fight. */
export function sceneBurst(fx, x, y, color, count, speed) {
  burst(fx, x, y, color, count, speed);
}
