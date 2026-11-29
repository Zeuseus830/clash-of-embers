// Clash of Embers — match orchestration. Owns the state machine
// (title → round intro → fight → round end → match end), the fixed-step
// loop, the controllers (keyboards and AI), hit-stop and screen shake, and
// the ?shot / ?demo hooks the screenshot and test tooling rely on.

import { FIGHTERS, ROUND_SECONDS, ROUNDS_TO_WIN, GROUND_Y, GRAVITY } from './config.js';
import { makeRng } from './random.js';
import { Keyboard, emptyInput } from './input.js';
import { SoundBank } from './sound.js';
import { createFighter, resetFighterForRound, Effects, updateCombat } from './combat.js';
import { AiController } from './ai.js';
import { drawScene } from './render.js';
import { shotFromQuery, poseShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '', 10) || 20261129;
const speed = Math.min(8, Math.max(1, Number.parseInt(params.get('speed') ?? '1', 10) || 1));
const demoMode = params.get('demo') === '1';
const shotName = shotFromQuery(window.location.search);

const keyboard = new Keyboard();
const sound = new SoundBank();
const fx = new Effects();
const world = { fx, sound, rng: makeRng(seed ^ 0x51ab), hitstop: 0, shake: 0 };

const match = {
  state: 'title',
  mode: '1p',
  fighters: [
    createFighter(FIGHTERS[0], 300, 1),
    createFighter(FIGHTERS[1], 660, -1),
  ],
  fx,
  round: 1,
  timerFrames: ROUND_SECONDS * 60,
  banner: null,
  stateT: 0,
  frame: 0,
  roundWinner: null,
  matchWinner: null,
};

// Controllers are functions returning one input frame. Humans read the
// keyboard; AI seats hold an AiController created per match.
let aiSeats = [null, null];
let aiRng = makeRng(seed ^ 0x9e37);

function controllerFor(seat) {
  if (aiSeats[seat]) return () => aiSeats[seat].read();
  return () => keyboard.read(seat);
}

function setBanner(text, sub, color, now, dur) {
  match.banner = { text, sub, color, at: now, dur };
}

function startRound(now) {
  const [a, b] = match.fighters;
  resetFighterForRound(a, 300, 1);
  resetFighterForRound(b, 660, -1);
  for (const ai of aiSeats) if (ai) ai.reset();
  fx.clear();
  world.hitstop = 0;
  world.shake = 0;
  match.timerFrames = ROUND_SECONDS * 60;
  match.roundWinner = null;
  match.state = 'intro';
  match.stateT = 0;
  setBanner(`ROUND ${match.round}`, '', '#ffb347', now, 1100);
  sound.count(false);
}

function startMatch(mode, now) {
  match.mode = mode;
  match.round = 1;
  match.matchWinner = null;
  for (const f of match.fighters) f.roundsWon = 0;
  aiRng = makeRng(seed ^ 0x9e37 ^ (match.frame & 0xffff));
  aiSeats = [null, null];
  if (mode === '1p' || mode === 'demo') {
    aiSeats[1] = new AiController(match.fighters[1], match.fighters[0], aiRng);
  }
  if (mode === 'demo') {
    aiSeats[0] = new AiController(match.fighters[0], match.fighters[1], aiRng);
  }
  sound.ensure();
  startRound(now);
}

function endRound(winner, bannerText, now) {
  match.roundWinner = winner;
  if (winner) {
    winner.roundsWon++;
    if (winner.state !== 'ko') winner.state = 'win';
  }
  match.state = 'roundEnd';
  match.stateT = 0;
  setBanner(bannerText, winner ? `${winner.def.name} TAKES THE ROUND` : 'NO WINNER', '#ffd23e', now, 1500);
}

function settleKo() {
  for (const f of match.fighters) {
    if (f.state !== 'ko') continue;
    f.y += f.vy;
    if (f.y < GROUND_Y) f.vy += GRAVITY;
    if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; }
  }
}

// Back to the title screen with both fighters fresh and standing.
function toTitle() {
  const [a, b] = match.fighters;
  resetFighterForRound(a, 300, 1);
  resetFighterForRound(b, 660, -1);
  a.roundsWon = 0;
  b.roundsWon = 0;
  fx.clear();
  match.banner = null;
  match.matchWinner = null;
  match.state = 'title';
  match.stateT = 0;
}

function stepFight(now) {
  if (world.hitstop > 0) {
    world.hitstop--;
    return;
  }
  const inputs = [controllerFor(0)(), controllerFor(1)()];
  const ko = updateCombat(match.fighters, inputs, world);
  fx.update();
  if (ko) {
    endRound(ko === match.fighters[0] ? match.fighters[1] : match.fighters[0], 'K.O.!', now);
    return;
  }
  match.timerFrames--;
  if (match.timerFrames <= 0) {
    const [a, b] = match.fighters;
    const winner = a.hp === b.hp ? null : a.hp > b.hp ? a : b;
    if (winner) sound.count(true);
    endRound(winner, 'TIME UP', now);
  }
}

function step(now) {
  match.frame++;
  match.stateT++;
  switch (match.state) {
    case 'title': {
      if (demoMode) { startMatch('demo', now); break; }
      if (keyboard.uiPressed('Digit1')) { sound.ensure(); sound.ui(); startMatch('1p', now); }
      else if (keyboard.uiPressed('Digit2')) { sound.ensure(); sound.ui(); startMatch('2p', now); }
      break;
    }
    case 'intro': {
      fx.update();
      if (match.stateT === 78) {
        setBanner('FIGHT!', '', '#ff5e3a', now, 520);
        sound.count(true);
        match.state = 'fight';
        match.stateT = 0;
      }
      break;
    }
    case 'fight': {
      stepFight(now);
      break;
    }
    case 'roundEnd': {
      settleKo();
      fx.update();
      if (match.stateT === 115) {
        const w = match.roundWinner;
        if (w && w.roundsWon >= ROUNDS_TO_WIN) {
          match.matchWinner = w;
          match.state = 'matchEnd';
          match.stateT = 0;
          window.__coeResult = {
            winner: w.def.id,
            rounds: [match.fighters[0].roundsWon, match.fighters[1].roundsWon],
            frames: match.frame,
          };
        } else {
          if (w) match.round++;
          startRound(now);
        }
      }
      break;
    }
    case 'matchEnd': {
      fx.update();
      if (match.mode === 'demo') {
        if (match.stateT > 200) startMatch('demo', now);
      } else if (keyboard.uiPressed('Enter')) {
        sound.ui();
        startMatch(match.mode, now);
      } else if (keyboard.uiPressed('Escape')) {
        toTitle();
      }
      break;
    }
    default:
      break;
  }
  if (world.shake > 0.2) world.shake *= 0.86;
  else world.shake = 0;
}

// Test and tooling hooks: the live match plus the last completed result.
window.__coe = match;
window.__coeResult = null;

if (shotName) {
  const SHOT_T = 1500;
  poseShot(match, shotName, SHOT_T);
  drawScene(ctx, match, SHOT_T);
  window.__shotReady = true;
} else {
  keyboard.attach();
  window.addEventListener('keydown', () => sound.ensure());
  let last = performance.now();
  let acc = 0;
  const frameLoop = (now) => {
    requestAnimationFrame(frameLoop);
    acc += Math.min(100, now - last) * speed;
    last = now;
    const stepMs = 1000 / 60;
    let ran = 0;
    while (acc >= stepMs && ran < 48) {
      step(now);
      acc -= stepMs;
      ran++;
    }
    if (ran === 48) acc = 0;
    if (ran > 0) keyboard.endFrame();
    ctx.save();
    if (world.shake > 0) {
      const dx = Math.sin(match.frame * 12.9898) * world.shake;
      const dy = Math.cos(match.frame * 7.233) * world.shake * 0.6;
      ctx.translate(dx, dy);
    }
    drawScene(ctx, match, now);
    ctx.restore();
  };
  requestAnimationFrame(frameLoop);
}
