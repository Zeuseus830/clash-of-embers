// All drawing. The renderer only reads game state: stage, fighters, effects,
// HUD, banners, the title screen and the match-end screen. Fighters are
// drawn in local space facing +x; the caller flips the canvas for facing.

import { VIEW_W, VIEW_H, GROUND_Y, MAX_HP, ROUNDS_TO_WIN } from './config.js';
import { CONTROL_ROWS } from './input.js';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBackground(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#191038');
  sky.addColorStop(0.55, '#47204a');
  sky.addColorStop(0.82, '#a03d20');
  sky.addColorStop(1, '#2a1626');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // A low forge-sun on the horizon.
  const sun = ctx.createRadialGradient(480, GROUND_Y - 60, 10, 480, GROUND_Y - 60, 190);
  sun.addColorStop(0, 'rgba(255,190,90,0.85)');
  sun.addColorStop(0.35, 'rgba(255,120,50,0.35)');
  sun.addColorStop(1, 'rgba(255,120,50,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(240, GROUND_Y - 260, 480, 260);

  // Rooftop and chimney silhouettes.
  ctx.fillStyle = '#22102e';
  ctx.fillRect(0, GROUND_Y - 96, 150, 96);
  ctx.fillRect(120, GROUND_Y - 128, 90, 128);
  ctx.fillRect(196, GROUND_Y - 70, 130, 70);
  ctx.fillRect(660, GROUND_Y - 84, 140, 84);
  ctx.fillRect(770, GROUND_Y - 118, 80, 118);
  ctx.fillRect(838, GROUND_Y - 64, 122, 64);
  ctx.fillRect(150, GROUND_Y - 168, 16, 44);
  ctx.fillRect(790, GROUND_Y - 158, 14, 42);

  // Drifting embers, placed by formula so a still frame always matches.
  for (let i = 0; i < 26; i++) {
    const speed = 0.012 + (i % 5) * 0.004;
    const ex = (i * 173 + 41) % VIEW_W;
    const ey = VIEW_H - ((t * speed + i * 61) % (VIEW_H + 30));
    const flicker = 0.45 + 0.4 * Math.sin(t / 190 + i * 1.7);
    ctx.fillStyle = `rgba(255,${150 + (i % 60)},60,${flicker.toFixed(3)})`;
    ctx.fillRect(ex, ey, 2.4, 2.4);
  }

  // The floor: scorched stone with a hot edge.
  ctx.fillStyle = '#2c1a30';
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#ff7a33';
  ctx.fillRect(0, GROUND_Y, VIEW_W, 3);
  ctx.fillStyle = 'rgba(255,150,70,0.16)';
  ctx.fillRect(0, GROUND_Y + 3, VIEW_W, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 30; x < VIEW_W; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 14);
    ctx.lineTo(x - 18, VIEW_H);
    ctx.stroke();
  }
}

// Where the weapon tip sits, as [x, y] in fighter-local space (facing +x),
// given the fighter's state. Shared by the weapon and its reach streak.
function weaponTip(f, t) {
  const H = f.def.height;
  const W = f.def.width;
  if (f.state === 'attack' && f.move) {
    const m = f.move;
    const frame = f.moveFrame;
    if (frame <= m.startup) {
      const k = frame / m.startup; // winding back and up
      return [W / 2 - 16 * k - 6, -H * 0.62 - 34 * k];
    }
    if (frame <= m.startup + m.active) {
      return [W / 2 + m.reach, -H * 0.58]; // fully extended
    }
    const k = (frame - m.startup - m.active) / m.recovery; // coming home
    const reachNow = m.reach * (1 - k);
    return [W / 2 + Math.max(10, reachNow), -H * (0.58 - 0.13 * k)];
  }
  if (f.state === 'win') return [16, -H * 1.12];
  if (f.state === 'hitstun' || f.state === 'blockstun') return [10, -H * 0.3];
  const sway = Math.sin(t / 300 + f.bobPhase) * 2;
  return [W / 2 + 8, -H * 0.42 + sway];
}

function drawReachStreak(ctx, f) {
  if (f.state !== 'attack' || !f.move) return;
  const m = f.move;
  if (f.moveFrame <= m.startup || f.moveFrame > m.startup + m.active) return;
  const H = f.def.height;
  const W = f.def.width;
  const y = -H * 0.58;
  const x0 = W / 2 - 4;
  const x1 = W / 2 + m.reach + 6;
  const grad = ctx.createLinearGradient(x0, 0, x1, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.25, f.def.colors.accent);
  grad.addColorStop(1, 'rgba(255,255,255,0.95)');
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = grad;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  ctx.restore();
  if (m.spin) {
    // The whirl threatens behind as well: a shorter mirrored streak.
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = f.def.colors.accent;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-x0 * 0.6, y);
    ctx.lineTo(-m.reach * 0.7, y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWeapon(ctx, f, tip, pal) {
  const H = f.def.height;
  const handX = 8;
  const handY = -H * 0.6;
  ctx.strokeStyle = pal.weaponDark;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(tip[0], tip[1]);
  ctx.stroke();
  if (f.def.id === 'bram') {
    // Hammer head: a heavy block across the tip.
    ctx.save();
    ctx.translate(tip[0], tip[1]);
    ctx.fillStyle = pal.weapon;
    rr(ctx, -6, -11, 24, 22, 3);
    ctx.fill();
    ctx.fillStyle = pal.weaponDark;
    ctx.fillRect(14, -11, 5, 22);
    ctx.restore();
  } else {
    // Needle: a bright point and a small round guard near the hand.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tip[0], tip[1], 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(handX + (tip[0] - handX) * 0.22, handY + (tip[1] - handY) * 0.22, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFighter(ctx, f, t) {
  const H = f.def.height;
  const W = f.def.width;
  const c = f.def.colors;
  const pal = f.flash > 0
    ? { main: '#ffffff', dark: '#e8e8e8', light: '#ffffff', skin: '#ffffff', hair: '#ffffff', accent: '#ffffff', weapon: '#ffffff', weaponDark: '#dddddd' }
    : c;

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 8, W * 0.85, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);

  if (f.state === 'ko') {
    // Flat on the ground, weapon dropped beside the body.
    ctx.fillStyle = pal.dark;
    rr(ctx, -H * 0.4, -13, H * 0.52, 12, 5);
    ctx.fill();
    ctx.fillStyle = pal.main;
    rr(ctx, -H * 0.05, -17, H * 0.34, 15, 6);
    ctx.fill();
    ctx.fillStyle = pal.skin;
    ctx.beginPath();
    ctx.arc(H * 0.38, -10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.arc(H * 0.38, -13, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.weaponDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-H * 0.2, -3);
    ctx.lineTo(-H * 0.2 + 26, -8);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const bob = f.state === 'idle' ? Math.sin(t / 300 + f.bobPhase) * 1.6 : 0;
  const lean = f.state === 'hitstun' ? -0.1 : f.state === 'attack' ? 0.06 : 0;
  ctx.rotate(lean);

  // Legs.
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  const hipY = -H * 0.44 + bob;
  const lunge = f.state === 'attack' && f.move ? 10 : 0;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-11, -2);
  ctx.moveTo(0, hipY);
  ctx.lineTo(13 + lunge, -2);
  ctx.stroke();

  // Torso.
  ctx.fillStyle = pal.main;
  rr(ctx, -W * 0.34, -H * 0.86 + bob, W * 0.68, H * 0.46, 8);
  ctx.fill();
  ctx.fillStyle = pal.dark;
  ctx.fillRect(-W * 0.34, -H * 0.48 + bob, W * 0.68, 5);
  // Chest emblem.
  ctx.fillStyle = pal.accent;
  ctx.save();
  ctx.translate(2, -H * 0.68 + bob);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  // Head and hair.
  const headY = -H * 0.95 + bob;
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(3, headY, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.arc(3, headY - 2, 11.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  if (f.def.id === 'sable') {
    // Long hair down the back.
    ctx.fillRect(-13, headY - 4, 8, H * 0.34);
  } else {
    // A smith's beard.
    ctx.fillRect(6, headY + 4, 8, 9);
  }

  drawReachStreak(ctx, f);
  const tip = weaponTip(f, t);
  drawWeapon(ctx, f, tip, pal);

  // A raised shield arc while a block is still ringing.
  if (f.shieldT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.shieldT / 8);
    ctx.strokeStyle = '#bfe8ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W / 2 + 10, -H * 0.55, 32, -1.15, 1.15);
    ctx.stroke();
    ctx.globalAlpha *= 0.35;
    ctx.fillStyle = '#bfe8ff';
    ctx.beginPath();
    ctx.arc(W / 2 + 10, -H * 0.55, 32, -1.15, 1.15);
    ctx.lineTo(W / 2 + 10, -H * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawEffects(ctx, fx) {
  for (const r of fx.rings) {
    const k = r.life / r.maxLife;
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3.5 * (1 - k) + 0.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 6 + k * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of fx.particles) {
    const k = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, k);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  for (const t of fx.texts) {
    const k = 1 - t.life / t.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, k);
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillStyle = t.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 4;
    ctx.strokeText(t.str, t.x, t.y);
    ctx.fillText(t.str, t.x, t.y);
    ctx.restore();
  }
}

function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  const barW = 392;
  const barH = 20;
  const y = 22;
  const drawBar = (f, x, flip) => {
    ctx.fillStyle = 'rgba(8,4,16,0.72)';
    rr(ctx, x - 4, y - 4, barW + 8, barH + 8, 6);
    ctx.fill();
    ctx.fillStyle = '#3a2438';
    ctx.fillRect(x, y, barW, barH);
    const ghostW = (f.displayHp / MAX_HP) * barW;
    const hpW = (f.hp / MAX_HP) * barW;
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(flip ? x + barW - ghostW : x, y, ghostW, barH);
    ctx.fillStyle = f.def.colors.main;
    ctx.fillRect(flip ? x + barW - hpW : x, y, hpW, barH);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x, y, barW, 6);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(`${f.def.name} · ${f.def.epithet}`, flip ? x + barW : x, y + barH + 22);
    // Round pips.
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      const px = flip ? x + barW - 10 - i * 20 : x + 10 + i * 20;
      ctx.beginPath();
      ctx.arc(px, y + barH + 36, 6, 0, Math.PI * 2);
      ctx.fillStyle = i < f.roundsWon ? f.def.colors.accent : 'rgba(255,255,255,0.22)';
      ctx.fill();
    }
  };
  drawBar(a, 30, false);
  drawBar(b, VIEW_W - 30 - barW, true);

  // Timer.
  ctx.fillStyle = 'rgba(8,4,16,0.78)';
  rr(ctx, VIEW_W / 2 - 36, 14, 72, 52, 8);
  ctx.fill();
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = match.timerFrames <= 600 ? '#ff6b57' : '#ffffff';
  ctx.fillText(String(Math.max(0, Math.ceil(match.timerFrames / 60))), VIEW_W / 2, 53);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`ROUND ${match.round}`, VIEW_W / 2, 82);
}

function drawBanner(ctx, banner, t) {
  if (!banner) return;
  const age = t - banner.at;
  if (age < 0 || age > banner.dur) return;
  const inK = Math.min(1, age / 9);
  const scale = 0.6 + 0.4 * (1 - (1 - inK) * (1 - inK));
  const outK = age > banner.dur - 10 ? (banner.dur - age) / 10 : 1;
  ctx.save();
  ctx.translate(VIEW_W / 2, 208);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.max(0, Math.min(1, outK));
  ctx.textAlign = 'center';
  ctx.font = '900 74px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,4,18,0.85)';
  ctx.strokeText(banner.text, 0, 0);
  const grad = ctx.createLinearGradient(0, -56, 0, 6);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.55, banner.color);
  grad.addColorStop(1, '#ff7a33');
  ctx.fillStyle = grad;
  ctx.fillText(banner.text, 0, 0);
  if (banner.sub) {
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeText(banner.sub, 0, 36);
    ctx.fillText(banner.sub, 0, 36);
  }
  ctx.restore();
}

function drawTitle(ctx, match, t) {
  ctx.fillStyle = 'rgba(10,5,20,0.52)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  const grad = ctx.createLinearGradient(0, 84, 0, 158);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.5, '#ffb347');
  grad.addColorStop(1, '#ff5e3a');
  ctx.fillStyle = grad;
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.fillText('CLASH OF EMBERS', VIEW_W / 2, 148);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#f3e2ff';
  ctx.fillText('Bram the Forge Smith  vs  Sable the Needle Duelist — first to take two rounds', VIEW_W / 2, 182);

  // Controls panel.
  const px = VIEW_W / 2 - 300;
  const py = 214;
  ctx.fillStyle = 'rgba(10,5,22,0.78)';
  rr(ctx, px, py, 600, 196, 12);
  ctx.fill();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffb37a';
  ctx.textAlign = 'center';
  ctx.fillText('PLAYER 1 · BRAM', px + 348, py + 30);
  ctx.fillStyle = '#8fe3dc';
  ctx.fillText('PLAYER 2 · SABLE', px + 502, py + 30);
  ctx.font = '15px system-ui, sans-serif';
  CONTROL_ROWS.forEach((row, i) => {
    const ry = py + 60 + i * 23;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText(row[0], px + 26, ry);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(row[1], px + 348, ry);
    ctx.fillText(row[2], px + 502, ry);
  });

  const blink = 0.78 + 0.22 * Math.sin(t / 320);
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1 — One Player vs AI      ·      Press 2 — Two Players', VIEW_W / 2, 462);
  ctx.restore();
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('Blocking: hold the block key, or hold away from your opponent. Blocked hits still scratch for chip damage.', VIEW_W / 2, 492);
}

function drawMatchEnd(ctx, match, t) {
  ctx.fillStyle = 'rgba(10,5,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = match.matchWinner;
  if (!w) return;
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(10,4,18,0.85)';
  const text = `${w.def.name} WINS`;
  ctx.strokeText(text, VIEW_W / 2, 218);
  ctx.fillStyle = w.def.colors.accent;
  ctx.fillText(text, VIEW_W / 2, 218);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${w.def.epithet} takes the match ${match.fighters[0].roundsWon} — ${match.fighters[1].roundsWon}`, VIEW_W / 2, 256);
  const blink = 0.78 + 0.22 * Math.sin(t / 320);
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press ENTER — rematch      ·      ESC — title screen', VIEW_W / 2, 306);
  ctx.restore();
}

// One full frame. `t` is a millisecond clock used for idle motion and glow.
export function drawScene(ctx, match, t) {
  drawBackground(ctx, t);
  const sorted = [...match.fighters].sort((p, q) => p.y - q.y);
  for (const f of sorted) drawFighter(ctx, f, t);
  drawEffects(ctx, match.fx);
  if (match.state !== 'title') drawHud(ctx, match);
  if (match.state === 'title') drawTitle(ctx, match, t);
  if (match.state === 'matchEnd') drawMatchEnd(ctx, match, t);
  drawBanner(ctx, match.banner, t);
}
