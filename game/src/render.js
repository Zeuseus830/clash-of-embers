// Everything the eye sees: the Emberfall Foundry stage, the two fighters and their poses,
// the health bars and clock, and the title, round and winner banners. Fighters are drawn from
// shapes — Bram broad and orange with a smith's hammer, Sable slim and teal with needle
// blades and a scarf — so their silhouettes never blur together. While a move is active its
// reach is drawn as a bright streak from hand to hitbox end: the range is part of the game,
// and it shows in every screenshot.

import { CONTROL_LINES, GROUND_Y, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';

export const MENU_BOXES = [
  { mode: 'ai', x: 130, y: 356, w: 320, h: 52, label: '1 — ONE PLAYER · FIGHT THE AI' },
  { mode: 'versus', x: 510, y: 356, w: 320, h: 52, label: '2 — TWO PLAYERS · ONE KEYBOARD' },
];

const EMBERS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 173.3) % VIEW_W,
  y: (i * 97.7) % 430,
  s: 0.6 + ((i * 37) % 10) / 7,
  drift: ((i * 53) % 10) / 22,
}));

export function drawGame(ctx, S) {
  ctx.save();
  if (S.world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * S.world.shake, (Math.random() - 0.5) * S.world.shake * 0.7);
  }
  drawStage(ctx, S.tick);
  for (const f of S.world.fighters) drawFighter(ctx, f, S.tick);
  drawFx(ctx, S.world.fx);
  ctx.restore();

  if (S.phase === 'title') return drawTitle(ctx, S);
  drawHud(ctx, S);
  if (S.banner) drawBanner(ctx, S.banner, S.tick);
  if (S.phase === 'matchEnd') drawMatchEnd(ctx, S);
  if (S.paused) drawCenterPanel(ctx, 'PAUSED', 'P or Esc to resume');
}

/* ---------------- the stage ---------------- */

function drawStage(ctx, tick) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#2b1d33');
  sky.addColorStop(0.55, '#59324a');
  sky.addColorStop(1, '#a85a35');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y);

  // Far ridge and the old bell tower: flat silhouettes that never fight the sprites.
  ctx.fillStyle = '#3a2438';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(0, 356);
  ctx.lineTo(150, 292);
  ctx.lineTo(300, 348);
  ctx.lineTo(470, 282);
  ctx.lineTo(640, 344);
  ctx.lineTo(810, 296);
  ctx.lineTo(960, 350);
  ctx.lineTo(960, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(836, 196, 44, 150);
  ctx.beginPath();
  ctx.moveTo(826, 198); ctx.lineTo(858, 158); ctx.lineTo(890, 198); ctx.closePath(); ctx.fill();

  // The forge on the left: a stone mouth with a breathing glow.
  const flicker = 0.82 + Math.sin(tick * 0.11) * 0.1 + Math.sin(tick * 0.043) * 0.08;
  ctx.fillStyle = '#241722';
  ctx.fillRect(38, 356, 118, 112);
  ctx.beginPath();
  ctx.arc(97, 468, 44, Math.PI, 0);
  ctx.fill();
  const glow = ctx.createRadialGradient(97, 452, 4, 97, 452, 62);
  glow.addColorStop(0, `rgba(255,196,80,${0.85 * flicker})`);
  glow.addColorStop(0.5, `rgba(232,110,40,${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(232,110,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(97, 452, 62, 0, Math.PI * 2);
  ctx.fill();

  // An anvil stone on the right, low and dark.
  ctx.fillStyle = '#2c1c26';
  ctx.fillRect(816, 434, 58, 11);
  ctx.fillRect(836, 445, 20, 23);

  // The stone floor.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  floor.addColorStop(0, '#4d3a30');
  floor.addColorStop(1, '#2c2019');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const y = GROUND_Y + 12 + i * 13;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,190,120,0.10)';
  ctx.beginPath(); ctx.moveTo(0, GROUND_Y + 1); ctx.lineTo(VIEW_W, GROUND_Y + 1); ctx.stroke();

  // Drifting embers.
  for (const e of EMBERS) {
    const y = (e.y - tick * 0.22 * e.s) % 440;
    const yy = y < 0 ? y + 440 : y;
    ctx.fillStyle = 'rgba(255,170,80,0.5)';
    ctx.fillRect(e.x + Math.sin(tick * 0.02 + e.drift * 9) * 8, yy + 18, 2.2 * e.s, 2.2 * e.s);
  }
}

/* ---------------- the fighters ---------------- */

function drawFighter(ctx, f, tick) {
  const def = f.def;
  // A hit flashes the fighter toward white — a tint of their own colours, never a bare
  // silhouette, so a screenshot mid-hit still shows who is who.
  const c = f.flash > 0
    ? {
        main: mixWhite(def.colors.main, 0.55), dark: mixWhite(def.colors.dark, 0.55),
        light: mixWhite(def.colors.light, 0.55), skin: mixWhite(def.colors.skin, 0.4),
        accent: mixWhite(def.colors.accent, 0.55),
      }
    : def.colors;
  const x = f.x;
  const feet = f.y;
  const H = def.bodyHeight;
  const W = def.bodyWidth;
  const dir = f.facing;

  // Ground shadow.
  const airH = Math.max(0, GROUND_Y - feet);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.34 - airH / 700)})`;
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 10, W * (0.72 - airH / 900), 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, feet);
  if (f.state === 'ko') {
    // Down and out: the body lies flat along the stones, weapon dropped beside it.
    ctx.translate(0, -8);
    ctx.rotate(dir * -Math.PI / 2 * 0.98);
    drawBody(ctx, f, c, tick, true);
    ctx.restore();
    drawCirclingStars(ctx, x - dir * def.bodyHeight * 0.8, feet - 20, tick);
    return;
  }
  const lean = f.state === 'hitstun' ? -dir * 0.13 : f.state === 'blockstun' ? -dir * 0.06 : 0;
  ctx.rotate(lean);
  const bob = f.state === 'idle' && feet >= GROUND_Y ? Math.sin(tick * 0.09 + f.defIndex * 2) * 1.6 : 0;
  ctx.translate(0, bob);
  drawBody(ctx, f, c, tick, false);
  ctx.restore();

  if (f.blockingNow || f.state === 'blockstun') drawBlockShield(ctx, f, tick);
}

function drawBody(ctx, f, c, tick, down) {
  const def = f.def;
  const H = def.bodyHeight;
  const W = def.bodyWidth;
  const dir = f.facing;
  const hipY = -H * 0.52;
  const shoulderY = -H * 0.88;

  // Legs: a stride from the walk cycle on the ground, tucked in the air, still when down.
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 11.5;
  ctx.lineCap = 'round';
  const airborne = f.y < GROUND_Y - 2;
  const stride = down ? 0 : airborne ? 0.3 : Math.sin(f.walkPhase) * (Math.abs(f.vx) > 0.1 || f.state === 'idle' ? 0.12 : 0.34);
  for (const side of [-1, 1]) {
    const hipX = side * W * 0.2;
    const footX = hipX + side * stride * 20 + (airborne ? -dir * 4 : 0);
    const footY = down ? -2 : airborne ? -H * 0.2 : 0;
    const kneeX = hipX + footX * 0.4 + dir * 3;
    const kneeY = hipY + (footY - hipY) * 0.55;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.stroke();
  }

  // Torso: a broad trapezoid for Bram, a slim one for Sable — silhouette is identity.
  // (Drawn a touch wider than the collision body; cloth and muscle, not hitbox.)
  const torsoW = W * 1.14;
  ctx.fillStyle = c.main;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.5, hipY);
  ctx.lineTo(-torsoW * 0.34, shoulderY);
  ctx.lineTo(torsoW * 0.34, shoulderY);
  ctx.lineTo(torsoW * 0.5, hipY);
  ctx.closePath();
  ctx.fill();
  // Belt and chest plate.
  ctx.fillStyle = c.dark;
  ctx.fillRect(-torsoW * 0.5, hipY - 7, torsoW, 8);
  ctx.fillStyle = c.light;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(-W * 0.2, shoulderY + 8, W * 0.4, H * 0.16);
  ctx.globalAlpha = 1;

  // Head: skin, then the telling detail — Bram's headband and beard, Sable's hood and scarf.
  const headR = H * 0.115;
  const headY = shoulderY - headR * 0.9;
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  if (f.defIndex === 0) {
    ctx.fillStyle = c.accent;
    ctx.fillRect(-headR, headY - headR * 0.72, headR * 2, headR * 0.42);
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath();
    ctx.arc(0, headY + headR * 0.55, headR * 0.72, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.fill();
  } else {
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(0, headY - headR * 0.18, headR * 1.08, Math.PI, Math.PI * 2);
    ctx.fill();
    // The scarf streams behind, always moving.
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-dir * headR * 0.6, headY + headR * 0.4);
    ctx.quadraticCurveTo(-dir * (headR + 16), headY + 8 + Math.sin(tick * 0.16) * 4, -dir * (headR + 30), headY + 14 + Math.sin(tick * 0.13 + 1) * 6);
    ctx.stroke();
  }

  drawArms(ctx, f, c, shoulderY);
}

function drawArms(ctx, f, c, shoulderY) {
  const def = f.def;
  const dir = f.facing;
  const W = def.bodyWidth;
  const shoulderX = dir * W * 0.3;
  ctx.lineCap = 'round';

  // The rear arm keeps a guard near the chin.
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-dir * W * 0.28, shoulderY + 4);
  ctx.lineTo(-dir * W * 0.05, shoulderY + 16);
  ctx.lineTo(dir * W * 0.12, shoulderY + 8);
  ctx.stroke();

  // The weapon arm: wound back in startup, fully out while the move is active, drifting home
  // through recovery. Its hand stops exactly at the move's reach. In the win pose it points
  // at the sky, weapon high.
  let ext = 0.34;
  let raise = 10;
  if (f.state === 'attack' && f.attack) {
    const m = f.attack.move;
    const fr = f.attack.frame;
    if (fr <= m.startup) { const p = fr / m.startup; ext = 0.34 - 0.2 * p; raise = 10 + 12 * p; }
    else if (fr <= m.startup + m.active) { ext = 1; raise = f.attack.key === 'heavy' ? -6 : 4; }
    else { const p = (fr - m.startup - m.active) / m.recovery; ext = 1 - 0.66 * p; raise = 4 + 6 * p; }
    if (f.attack.key === 'heavy') raise -= 8;
  }
  const reachPx = def.reachBonus + (f.attack ? f.attack.move.reach : 44);
  const handX = f.state === 'win' ? shoulderX + dir * 12 : shoulderX + dir * (10 + reachPx * ext);
  const handY = f.state === 'win' ? shoulderY - def.bodyHeight * 0.34 : shoulderY + 12 + raise * (1 - ext);
  ctx.strokeStyle = c.main;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 5);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  drawWeapon(ctx, f, c, handX, handY);

  // The reach streak: while the move can hit, its range is a bright wedge on the air.
  if (f.state === 'attack' && f.attack) {
    const m = f.attack.move;
    const fr = f.attack.frame;
    const active = fr > m.startup && fr <= m.startup + m.active;
    const telegraph = fr === m.startup;
    if (active || telegraph) {
      const endX = dir * (W / 2 + def.reachBonus + m.reach);
      const grad = ctx.createLinearGradient(shoulderX, 0, endX, 0);
      const col = f.def.colors.accent;
      grad.addColorStop(0, hexA(col, active ? 0.34 : 0.12));
      grad.addColorStop(1, hexA(col, 0.02));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(dir * W * 0.4, handY - 15);
      ctx.lineTo(endX, handY - 4);
      ctx.lineTo(endX, handY + 10);
      ctx.lineTo(dir * W * 0.4, handY + 17);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawWeapon(ctx, f, c, handX, handY) {
  const dir = f.facing;
  if (f.defIndex === 0) {
    // Bram's hammer: a haft past the fist and a heavy square head.
    ctx.strokeStyle = '#6b4426';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(handX - dir * 8, handY + 8);
    ctx.lineTo(handX + dir * 14, handY - 10);
    ctx.stroke();
    ctx.fillStyle = '#8d9299';
    ctx.fillRect(handX + dir * 14 - 11, handY - 24, 24, 20);
    ctx.fillStyle = '#c7ccd1';
    ctx.fillRect(handX + dir * 14 - 11, handY - 24, 24, 5);
  } else {
    // Sable's needle: a long thin blade straight off the fist, plus its twin at the hip.
    ctx.strokeStyle = '#dfe9ec';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(handX + dir * 30, handY - 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(handX - dir * 4, handY + 16);
    ctx.lineTo(handX + dir * 14, handY + 22);
    ctx.stroke();
  }
  void c;
}

function drawBlockShield(ctx, f, tick) {
  const dir = f.facing;
  const cx = f.x + dir * (f.def.bodyWidth / 2 + 12);
  const cy = f.y - f.def.bodyHeight * 0.55;
  const pulse = 2 + Math.sin(tick * 0.3) * 1.2;
  const start = dir > 0 ? -1.15 : Math.PI - 1.15;
  const end = dir > 0 ? 1.15 : Math.PI + 1.15;
  ctx.strokeStyle = 'rgba(160,220,255,0.3)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, f.def.bodyHeight * 0.42 + pulse, start, end, false);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,238,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, f.def.bodyHeight * 0.42 + pulse, start, end, false);
  ctx.stroke();
}

function drawCirclingStars(ctx, x, y, tick) {
  ctx.fillStyle = '#ffd23e';
  for (let i = 0; i < 3; i++) {
    const a = tick * 0.09 + (i * Math.PI * 2) / 3;
    const sx = x + Math.cos(a) * 22;
    const sy = y + Math.sin(a) * 5;
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------------- particles ---------------- */

function drawFx(ctx, fx) {
  for (const p of fx) {
    const lifeP = 1 - p.life / p.maxLife;
    if (p.kind === 'spark') {
      ctx.strokeStyle = hexA(p.color, Math.max(0, lifeP));
      ctx.lineWidth = p.size * lifeP + 0.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 2.6, p.y - p.vy * 2.6);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(154,136,116,${0.3 * lifeP})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - lifeP * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = `rgba(191,232,255,${0.9 * lifeP})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + p.life * 2.6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'text') {
      ctx.font = `bold ${p.size}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255,233,176,${Math.min(1, lifeP * 1.6)})`;
      ctx.fillText(p.text, p.x, p.y);
    }
  }
}

/* ---------------- HUD and banners ---------------- */

function drawHud(ctx, S) {
  const [p1, p2] = S.world.fighters;
  drawHealthBar(ctx, p1, 24, false);
  drawHealthBar(ctx, p2, VIEW_W - 24, true);

  // The clock in its diamond.
  ctx.save();
  ctx.translate(VIEW_W / 2, 40);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#1d1420';
  ctx.fillRect(-24, -24, 48, 48);
  ctx.strokeStyle = '#c9a35f';
  ctx.lineWidth = 2;
  ctx.strokeRect(-24, -24, 48, 48);
  ctx.restore();
  ctx.fillStyle = S.timerSeconds <= 10 ? '#ff7a5c' : '#f5e7c8';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, S.timerSeconds)), VIEW_W / 2, 51);
  ctx.font = '11px Georgia, serif';
  ctx.fillStyle = '#cdb59a';
  ctx.fillText(`ROUND ${S.round} · FIRST TO ${ROUNDS_TO_WIN}`, VIEW_W / 2, 84);
}

function drawHealthBar(ctx, f, edgeX, mirrored) {
  const w = 396;
  const h = 20;
  const x = mirrored ? edgeX - w : edgeX;
  const y = 20;
  ctx.fillStyle = 'rgba(10,6,10,0.72)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 26);
  // The ghost of damage just taken drains behind the true bar.
  ctx.fillStyle = '#e8ddc8';
  const ghostW = w * Math.max(0, f.displayHp) / 100;
  ctx.fillRect(mirrored ? x + w - ghostW : x, y, ghostW, h);
  ctx.fillStyle = '#571f16';
  ctx.fillRect(x, y, w, h);
  const hpW = w * Math.max(0, f.hp) / 100;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, f.def.colors.dark);
  grad.addColorStop(1, f.def.colors.main);
  ctx.fillStyle = f.hp <= 25 ? '#d43a2a' : grad;
  ctx.fillRect(mirrored ? x + w - hpW : x, y, hpW, h);
  ctx.strokeStyle = '#c9a35f';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);

  // Round pips sit in their own row, clear of the name that follows them.
  for (let i = 0; i < ROUNDS_TO_WIN; i++) {
    const px = mirrored ? edgeX - 11 - i * 19 : edgeX + 11 + i * 19;
    ctx.beginPath();
    ctx.arc(px, y + h + 12, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = i < f.roundsWon ? f.def.colors.accent : 'rgba(255,255,255,0.18)';
    ctx.fill();
  }
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#f5e7c8';
  const nameGap = ROUNDS_TO_WIN * 19 + 8;
  ctx.textAlign = mirrored ? 'right' : 'left';
  ctx.fillText(`${f.def.name} · ${f.def.title}`, mirrored ? edgeX - nameGap : edgeX + nameGap, y + h + 17);
}

function drawBanner(ctx, banner, tick) {
  const age = tick - banner.at;
  const scale = age < 6 ? 0.7 + (age / 6) * 0.3 : 1;
  ctx.save();
  ctx.translate(VIEW_W / 2, 208);
  ctx.scale(scale, scale);
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20,8,6,0.85)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = banner.color ?? '#ffd23e';
  ctx.fillText(banner.text, 0, 0);
  if (banner.sub) {
    ctx.font = 'bold 19px Georgia, serif';
    ctx.lineWidth = 6;
    ctx.strokeText(banner.sub, 0, 34);
    ctx.fillStyle = '#f5e7c8';
    ctx.fillText(banner.sub, 0, 34);
  }
  ctx.restore();
}

function drawCenterPanel(ctx, title, sub) {
  ctx.fillStyle = 'rgba(12,7,10,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(title, VIEW_W / 2, 250);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f5e7c8';
  ctx.fillText(sub, VIEW_W / 2, 284);
}

/* ---------------- title and match end ---------------- */

function drawTitle(ctx, S) {
  ctx.fillStyle = 'rgba(16,8,12,0.30)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(24,8,4,0.9)';
  ctx.strokeText('CLASH OF EMBERS', VIEW_W / 2, 118);
  const grad = ctx.createLinearGradient(0, 60, 0, 120);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(1, '#f08b4d');
  ctx.fillStyle = grad;
  ctx.fillText('CLASH OF EMBERS', VIEW_W / 2, 118);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = '#f5e7c8';
  ctx.fillText('Bram the Ember-Smith against Sable the Storm-Duellist — first to two rounds', VIEW_W / 2, 148);

  // The fighters stand at the edges, clear of the menu; their names hang over their heads.
  const [p1, p2] = S.world.fighters;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('B R A M', p1.x, 322);
  ctx.fillStyle = '#4fc3cf';
  ctx.fillText('S A B L E', p2.x, 322);
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillStyle = '#f5e7c8';
  ctx.fillText('VS', VIEW_W / 2, 330);

  for (const box of MENU_BOXES) {
    ctx.fillStyle = 'rgba(20,12,16,0.88)';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = '#c9a35f';
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillStyle = '#f5e7c8';
    ctx.fillText(box.label, box.x + box.w / 2, box.y + 33);
  }

  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = '#e8dcc2';
  CONTROL_LINES.forEach((line, i) => {
    ctx.fillText(`${line[0]} — ${line[1]}`, VIEW_W / 2, 448 + i * 22);
  });
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillStyle = '#bfae8f';
  ctx.fillText('Light is quick and short · Heavy reaches far but recovers slowly · A block turns a hit into a scratch of chip damage', VIEW_W / 2, 500);
}

function drawMatchEnd(ctx, S) {
  ctx.fillStyle = 'rgba(12,7,10,0.40)';
  ctx.fillRect(0, 362, VIEW_W, 132);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillStyle = S.winner ? S.winner.def.colors.accent : '#ffd23e';
  ctx.fillText(S.winner ? `${S.winner.def.name} WINS THE MATCH` : 'THE MATCH IS DRAWN', VIEW_W / 2, 414);
  const [p1, p2] = S.world.fighters;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = '#f5e7c8';
  ctx.fillText(`${p1.def.name} ${p1.roundsWon} — ${p2.roundsWon} ${p2.def.name}`, VIEW_W / 2, 444);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('R — rematch · M — back to the title · or click', VIEW_W / 2, 472);
}

/** '#rrggbb' plus an alpha, as an rgba() string. */
function hexA(hex, alpha) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

/** '#rrggbb' mixed toward white by `amount` (0 keeps the colour, 1 is pure white). */
function mixWhite(hex, amount) {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (v) => Math.round(v + (255 - v) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r},${g},${b})`;
}
