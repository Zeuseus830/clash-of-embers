// Still scenes for screenshots. Opening the page with ?shot=title|fight|
// block|ko poses the game exactly once — fighters placed, banners up,
// sparks frozen — so a capture shows the real game and nothing staged
// outside it. main.js renders one frame of the posed scene and stops.

import { ROUND_SECONDS } from './config.js';
import { makeRng } from './random.js';

export const SHOT_NAMES = ['title', 'fight', 'block', 'ko'];

export function shotFromQuery(search) {
  const name = new URLSearchParams(search).get('shot');
  return SHOT_NAMES.includes(name) ? name : null;
}

function poseFighters(match, bramX, sableX) {
  const [bram, sable] = match.fighters;
  bram.x = bramX; bram.facing = 1;
  sable.x = sableX; sable.facing = -1;
  return [bram, sable];
}

export function poseShot(match, name, t) {
  const rng = makeRng(99);
  match.banner = null;
  match.round = 1;
  match.timerFrames = ROUND_SECONDS * 60;

  if (name === 'title') {
    match.state = 'title';
    poseFighters(match, 300, 660);
    return;
  }

  if (name === 'fight') {
    // Bram's Forge Slam at full stretch, catching Sable: the reach streak is
    // in the air, sparks are flying and the bars already tell a story.
    match.state = 'fight';
    match.timerFrames = 47 * 60;
    const [bram, sable] = poseFighters(match, 388, 548);
    bram.hp = 78; bram.displayHp = 78;
    bram.state = 'attack';
    bram.moveKey = 'heavy';
    bram.move = bram.def.moves.heavy;
    bram.moveFrame = bram.move.startup + 2;
    bram.moveHitDone = true;
    sable.hp = 63; sable.displayHp = 74;
    sable.state = 'hitstun';
    sable.stun = 9;
    sable.flash = 3;
    const cx = sable.x - sable.def.width / 2 + 4;
    const cy = sable.y - sable.def.height * 0.62;
    match.fx.burst(cx, cy, bram.def.colors.accent, 16, 4.2, rng);
    match.fx.burst(cx, cy, '#ffffff', 6, 2.4, rng);
    match.fx.damageText(sable.x, sable.y - sable.def.height - 16, 13, '#ffe9b0');
    return;
  }

  if (name === 'block') {
    // Sable reads the jab and blocks: shield arc up, ring spark at the catch,
    // and only the chip missing from her bar.
    match.state = 'fight';
    match.timerFrames = 52 * 60;
    const [bram, sable] = poseFighters(match, 420, 548);
    bram.state = 'attack';
    bram.moveKey = 'light';
    bram.move = bram.def.moves.light;
    bram.moveFrame = bram.move.startup + 1;
    bram.moveHitDone = true;
    sable.hp = 97; sable.displayHp = 100;
    sable.state = 'idle';
    sable.blocking = true;
    sable.shieldT = 12;
    const cx = sable.x - sable.def.width / 2 - 4;
    const cy = sable.y - sable.def.height * 0.6;
    match.fx.ring(cx, cy, '#bfe8ff');
    match.fx.burst(cx, cy, '#bfe8ff', 7, 2.6, rng);
    match.fx.damageText(sable.x, sable.y - sable.def.height - 16, 1, '#bfe8ff');
    return;
  }

  // ko: the end of a round — Sable down, Bram's hammer raised, banner up.
  match.state = 'roundEnd';
  match.timerFrames = 23 * 60;
  const [bram, sable] = poseFighters(match, 336, 648);
  bram.hp = 41; bram.displayHp = 41;
  bram.state = 'win';
  bram.roundsWon = 1;
  sable.hp = 0; sable.displayHp = 0;
  sable.state = 'ko';
  match.banner = {
    text: 'K.O.!', sub: 'BRAM TAKES THE ROUND', color: '#ffd23e',
    at: t - 200, dur: 100000,
  };
}
