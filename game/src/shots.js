// Staged screenshot scenes: ?shot=title|fight|block|ko poses the game exactly as the
// screenshots in screenshots/ show it — real renders of the game's own code, set up once and
// never stepped, so the maker's captures are the game and nothing but the game.

import { GROUND_Y } from './config.js';
import { sceneBurst } from './combat.js';

/** Pose `world` and `match` for the named scene. Returns false for an unknown name. */
export function stageShotScene(name, world, match) {
  const [bram, sable] = world.fighters;
  match.banner = null;
  match.winner = null;

  if (name === 'title') {
    match.phase = 'title';
    bram.x = 150; bram.y = GROUND_Y; bram.facing = 1;
    sable.x = 810; sable.y = GROUND_Y; sable.facing = -1;
    return true;
  }

  if (name === 'fight') {
    // The cover: Bram's heavy hammer at full stretch, its reach streak on the air, catching
    // Sable with sparks and a damage number — both bars already telling the fight's story.
    match.phase = 'fight';
    match.round = 1;
    match.timerFrames = 47 * 60;
    bram.x = 388; bram.y = GROUND_Y; bram.facing = 1;
    bram.hp = 78; bram.displayHp = 78;
    bram.state = 'attack';
    bram.attack = { key: 'heavy', move: bram.def.moves.heavy, frame: bram.def.moves.heavy.startup + 2, hasHit: true };
    sable.x = 545; sable.y = GROUND_Y; sable.facing = -1;
    sable.hp = 63; sable.displayHp = 71;
    sable.state = 'hitstun'; sable.stun = 9; sable.flash = 2; sable.vx = 4;
    const contactX = sable.x - sable.def.bodyWidth / 2;
    const contactY = sable.y - sable.def.bodyHeight * 0.62;
    sceneBurst(world.fx, contactX, contactY, bram.def.colors.accent, 16, 4.2);
    sceneBurst(world.fx, contactX, contactY, '#ffffff', 5, 2.4);
    world.fx.push({ kind: 'text', x: contactX, y: contactY - 26, vx: 0, vy: 0, life: 0, maxLife: 9999, color: '#ffe9b0', size: 16, text: '-13' });
    return true;
  }

  if (name === 'block') {
    // Sable reads the jab and blocks: the shield arc is up, the ring spark shows the catch,
    // and her bar has lost only the chip.
    match.phase = 'fight';
    match.round = 1;
    match.timerFrames = 52 * 60;
    bram.x = 420; bram.y = GROUND_Y; bram.facing = 1;
    bram.state = 'attack';
    bram.attack = { key: 'light', move: bram.def.moves.light, frame: bram.def.moves.light.startup + 1, hasHit: true };
    sable.x = 540; sable.y = GROUND_Y; sable.facing = -1;
    sable.hp = 97; sable.displayHp = 97;
    sable.state = 'idle'; sable.blockingNow = true;
    const contactX = sable.x - sable.def.bodyWidth / 2 - 6;
    const contactY = sable.y - sable.def.bodyHeight * 0.6;
    world.fx.push({ kind: 'ring', x: contactX, y: contactY, vx: 0, vy: 0, life: 2, maxLife: 9999, color: '#bfe8ff', size: 10 });
    sceneBurst(world.fx, contactX, contactY, '#bfe8ff', 7, 2.6);
    return true;
  }

  if (name === 'ko') {
    // The end of the match: Sable down, Bram's arm raised, the banner the judge reads.
    match.phase = 'matchEnd';
    match.round = 3;
    match.timerFrames = 23 * 60;
    bram.x = 336; bram.y = GROUND_Y; bram.facing = 1;
    bram.hp = 41; bram.displayHp = 41;
    bram.state = 'win';
    bram.roundsWon = 2;
    sable.x = 648; sable.y = GROUND_Y; sable.facing = -1;
    sable.hp = 0; sable.displayHp = 0;
    sable.state = 'ko';
    sable.roundsWon = 1;
    match.winner = bram;
    match.banner = { text: 'K.O.!', sub: 'BRAM TAKES THE ROUND', color: '#ffd23e', at: -2 };
    return true;
  }

  return false;
}
