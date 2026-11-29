// Clash of Embers — the match around the fight: title screen, round introductions, the
// clock, round and match endings, pause and rematch. The fight itself lives in combat.js;
// this file decides whose hands are on each fighter (keyboard, AI, or both in demo mode),
// steps the world at a fixed 60 steps a second, applies hit-stop by freezing steps, and
// hands every frame to render.js.
//
// URL parameters: ?seed=N fixes the random seed · ?speed=N runs N steps a frame (tests)
// · ?demo=1 starts a match with the AI on both corners · ?shot=title|fight|block|ko poses
// a screenshot scene instead of playing (shots.js).

import { FIGHTERS, GROUND_Y, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';
import { createFighter, resetRound, stepFight } from './combat.js';
import { AiController } from './ai.js';
import { drawGame, MENU_BOXES } from './render.js';
import { endInputStep, initInput, keyboardIntent, wasPressed, EMPTY_INTENT } from './input.js';
import { initSound, sfx } from './sound.js';
import { makeRng, seedFromUrl } from './random.js';
import { stageShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const speed = Math.max(1, Math.min(12, Number.parseInt(params.get('speed') ?? '1', 10) || 1));
const shotName = params.get('shot');
const rng = makeRng(seedFromUrl());

const world = {
  fighters: [createFighter(0, 300, 1), createFighter(1, 660, -1)],
  fx: [],
  hitstop: 0,
  shake: 0,
};

const match = {
  phase: 'title',          // title | intro | fight | roundEnd | matchEnd
  mode: 'ai',              // ai (P2 is the computer) | versus | demo (both computer)
  round: 1,
  timerFrames: ROUND_SECONDS * 60,
  banner: null,
  winner: null,
  tick: 0,
  phaseFrames: 0,
  paused: false,
};

const aiForP2 = new AiController(rng, { aggression: 0.62, nerves: 0.6 });
const aiForP1 = new AiController(rng, { aggression: 0.58, nerves: 0.55 });
const aiForDemoP2 = new AiController(rng, { aggression: 0.66, nerves: 0.62 });

initInput();
initSound();

function setBanner(text, sub, color) {
  match.banner = { text, sub, color, at: match.tick };
}

function poseTitle() {
  const [p1, p2] = world.fighters;
  resetRound(world.fighters);
  p1.x = 150; p1.facing = 1;
  p2.x = 810; p2.facing = -1;
  match.phase = 'title';
  match.banner = null;
}

function startMatch(mode) {
  match.mode = mode;
  match.round = 1;
  match.winner = null;
  for (const f of world.fighters) f.roundsWon = 0;
  startRound();
  sfx.select();
}

function startRound() {
  resetRound(world.fighters);
  world.fx.length = 0;
  world.hitstop = 0;
  match.timerFrames = ROUND_SECONDS * 60;
  match.phase = 'intro';
  match.phaseFrames = 0;
  setBanner(`ROUND ${match.round}`, match.round === 1 ? 'FIRST TO TWO ROUNDS' : '', '#ffd23e');
}

function endRound(winner, byKo) {
  match.phase = 'roundEnd';
  match.phaseFrames = 0;
  if (winner) {
    winner.roundsWon += 1;
    if (winner.state !== 'ko') winner.state = 'win';
    setBanner(byKo ? 'K.O.!' : 'TIME UP', `${winner.def.name} TAKES THE ROUND`, '#ffd23e');
  } else {
    setBanner('DRAW', 'NO ROUND GIVEN — FIGHT IT AGAIN', '#f5e7c8');
  }
  match.roundWinner = winner;
}

function intentsFor() {
  const [p1, p2] = world.fighters;
  if (match.mode === 'demo') {
    return [aiForP1.decide(p1, p2, match.tick), aiForDemoP2.decide(p2, p1, match.tick)];
  }
  const first = keyboardIntent(0);
  const second = match.mode === 'ai' ? aiForP2.decide(p2, p1, match.tick) : keyboardIntent(1);
  return [first, second];
}

function step() {
  match.tick += 1;
  if (match.paused) return;

  switch (match.phase) {
    case 'title': {
      // The fighters idle behind the title; a key or a click picks the mode.
      if (wasPressed('Digit1') || wasPressed('Enter')) startMatch('ai');
      else if (wasPressed('Digit2')) startMatch('versus');
      break;
    }
    case 'intro': {
      match.phaseFrames += 1;
      if (match.phaseFrames === 52) { setBanner('FIGHT!', '', '#ff9a3e'); sfx.bell(); }
      if (match.phaseFrames >= 78) { match.phase = 'fight'; match.banner = null; }
      break;
    }
    case 'fight': {
      if (world.hitstop > 0) {
        world.hitstop -= 1;
        break;
      }
      const events = stepFight(world, intentsFor());
      match.timerFrames -= 1;
      const ko = events.find((e) => e.type === 'ko');
      if (ko) {
        endRound(ko.winner, true);
      } else if (match.timerFrames <= 0) {
        const [p1, p2] = world.fighters;
        endRound(p1.hp === p2.hp ? null : p1.hp > p2.hp ? p1 : p2, false);
      }
      break;
    }
    case 'roundEnd': {
      match.phaseFrames += 1;
      // Slow motion: the world creeps while the banner stands.
      if (match.phaseFrames % 4 === 0 && world.hitstop <= 0) {
        stepFight(world, [EMPTY_INTENT, EMPTY_INTENT]);
      }
      if (world.hitstop > 0) world.hitstop -= 1;
      if (match.phaseFrames >= 120) {
        const champ = world.fighters.find((f) => f.roundsWon >= ROUNDS_TO_WIN);
        if (champ) {
          match.phase = 'matchEnd';
          match.winner = champ;
          match.banner = null;
        } else {
          if (match.roundWinner) match.round += 1;
          startRound();
        }
      }
      break;
    }
    case 'matchEnd': {
      if (wasPressed('KeyR')) startMatch(match.mode);
      else if (wasPressed('KeyM')) poseTitle();
      break;
    }
  }

  if ((match.phase === 'fight' || match.phase === 'intro') && (wasPressed('KeyP') || wasPressed('Escape'))) {
    match.paused = !match.paused;
  }
  endInputStep();
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);
  if (match.phase === 'title') {
    const box = MENU_BOXES.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (box) startMatch(box.mode);
  } else if (match.phase === 'matchEnd') {
    poseTitle();
  }
});

function statusLine() {
  const [p1, p2] = world.fighters;
  if (shotName) return `Clash of Embers — screenshot scene: ${shotName}`;
  switch (match.phase) {
    case 'title': return 'Clash of Embers — press 1 for one player against the AI, 2 for two players on one keyboard';
    case 'intro': return `Clash of Embers — Round ${match.round}`;
    case 'fight': return `Clash of Embers — Round ${match.round} · ${p1.def.name} ${Math.ceil(p1.hp)} HP · ${p2.def.name} ${Math.ceil(p2.hp)} HP · ${Math.ceil(match.timerFrames / 60)} s left`;
    case 'roundEnd': return `Clash of Embers — ${match.banner ? match.banner.text : 'Round over'}`;
    case 'matchEnd': return `Clash of Embers — ${match.winner ? match.winner.def.name + ' wins the match' : 'The match is drawn'} · R rematch · M title`;
    default: return 'Clash of Embers';
  }
}

function view() {
  return {
    phase: match.phase,
    world,
    tick: match.tick,
    round: match.round,
    timerSeconds: Math.ceil(match.timerFrames / 60),
    banner: match.banner,
    winner: match.winner,
    paused: match.paused,
  };
}

// Screenshot scenes pose the game and hold it; demo mode starts a match on its own;
// anything else opens on the title screen with the fighters at the edges.
if (shotName && stageShotScene(shotName, world, match)) {
  // The scene set its own phase, poses and clock; nothing else to arrange.
} else if (params.get('demo') === '1') {
  startMatch('demo');
} else {
  poseTitle();
}

let shotReadySet = false;
function frame() {
  if (!shotName) {
    for (let i = 0; i < speed; i++) step();
  } else {
    match.tick += 1;
  }
  drawGame(ctx, view());
  statusEl.textContent = statusLine();
  window.__fight = {
    phase: match.phase,
    mode: match.mode,
    round: match.round,
    hp: world.fighters.map((f) => f.hp),
    roundsWon: world.fighters.map((f) => f.roundsWon),
    winner: match.winner ? match.winner.def.name : null,
  };
  if (shotName && !shotReadySet) {
    shotReadySet = true;
    requestAnimationFrame(() => { window.__shotReady = true; });
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
