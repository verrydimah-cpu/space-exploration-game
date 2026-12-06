// Rendering for Starfall Drift: a hand-drawn canvas Reach — parallax
// starfields, painted nebulae, banded worlds with rings and craters, the
// little survey ship Wayfarer, a clean HUD (fuel / oxygen / hull / score),
// the survey log, and a minimap that makes the whole system read at once.

import {
  ARTIFACTS_TO_FIND, PLANETS_TO_CHART, SCAN_RANGE, VIEW_H, VIEW_W,
  WORLD_H, WORLD_W,
} from './config.js';
import { mulberry32 } from './random.js';
import { missionComplete } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

const starsFar = makeStars(140, 11);
const starsNear = makeStars(90, 29);
const nebulae = makeNebulae();

function makeStars(n, seed) {
  const rng = mulberry32(seed);
  const out = [];
  for (let i = 0; i < n; i += 1) out.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 0.6 + rng() * 1.7, tw: rng() * 6.28 });
  return out;
}

function makeNebulae() {
  const rng = mulberry32(77);
  const hues = ['#2b1a5e', '#123a5e', '#4a1440', '#0f3d3a', '#3a2a12'];
  const out = [];
  for (let i = 0; i < 9; i += 1) {
    out.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 340 + rng() * 520, c: hues[i % hues.length] });
  }
  return out;
}

function cam(state) {
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
  return {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, state.ship.x - VIEW_W / 2)) + shakeX,
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, state.ship.y - VIEW_H / 2)) + shakeY,
  };
}

function drawBackground(ctx, state, c, parallax, stars, sizeMul) {
  for (const s of stars) {
    const x = s.x - c.x * parallax;
    const y = s.y - c.y * parallax;
    const wx = ((x % VIEW_W) + VIEW_W) % VIEW_W;
    const wy = ((y % VIEW_H) + VIEW_H) % VIEW_H;
    const a = 0.45 + 0.4 * Math.sin(state.time * 1.7 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(wx, wy, s.r * sizeMul, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, p, sx, sy, state) {
  // glow
  const glow = ctx.createRadialGradient(sx, sy, p.r * 0.6, sx, sy, p.r * 2.1);
  glow.addColorStop(0, p.base + '55');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - p.r * 2.2, sy - p.r * 2.2, p.r * 4.4, p.r * 4.4);
  // body
  const body = ctx.createRadialGradient(sx - p.r * 0.35, sy - p.r * 0.35, p.r * 0.2, sx, sy, p.r);
  body.addColorStop(0, p.band);
  body.addColorStop(0.45, p.base);
  body.addColorStop(1, p.accent);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
  ctx.fill();
  // bands / surface marks, clipped to the disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = p.accent;
  const rng = mulberry32(p.craterSeed);
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.ellipse(sx + (rng() - 0.5) * p.r * 1.4, sy + (rng() - 0.5) * p.r * 1.2, p.r * (0.12 + rng() * 0.2), p.r * 0.09, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = p.band;
  ctx.lineWidth = Math.max(3, p.r * 0.09);
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.ellipse(sx, sy + i * p.r * 0.42, p.r * 0.98, p.r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (p.ring) {
    ctx.strokeStyle = '#e8e3d8aa';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.r * 1.55, p.r * 0.42, -0.32, 0, Math.PI * 2);
    ctx.stroke();
  }
  // name + status
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = p.charted ? '#9be15d' : '#eaf2ff';
  ctx.fillText(p.charted ? `${p.name} ✓` : p.name, sx, sy - p.r - 14);
  if (!p.charted) {
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb6d9';
    ctx.fillText('unscanned — hold E in range', sx, sy + p.r + 22);
  }
}

function drawShip(ctx, ship, sx, sy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath();
    ctx.moveTo(-13, 5);
    ctx.lineTo(-26 - Math.random() * 9, 0);
    ctx.lineTo(-13, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#eaf2ff';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, 10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e7fd9';
  ctx.beginPath();
  ctx.arc(5, 0, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(-9, 8, 7, 3);
  ctx.fillRect(-9, -11, 7, 3);
  ctx.restore();
}

function bar(ctx, x, y, w, frac, color, label, value) {
  ctx.fillStyle = '#0b1424cc';
  ctx.fillRect(x, y, w, 18);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, frac)), 14);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(`${label} ${value}`, x + 6, y + 13);
}

export function drawScene(ctx, state, screen, best) {
  ctx.fillStyle = '#050914';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const c = cam(state);
  // nebulae (world space, soft)
  for (const nb of nebulae) {
    const x = nb.x - c.x;
    const y = nb.y - c.y;
    if (x < -nb.r || y < -nb.r || x > VIEW_W + nb.r || y > VIEW_H + nb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, nb.r);
    g.addColorStop(0, nb.c + '66');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - nb.r, y - nb.r, nb.r * 2, nb.r * 2);
  }
  drawBackground(ctx, state, c, 0.25, starsFar, 0.8);
  drawBackground(ctx, state, c, 0.55, starsNear, 1.15);

  const toScreen = (x, y) => [x - c.x, y - c.y];
  // the star
  {
    const [x, y] = toScreen(state.star.x, state.star.y);
    const g = ctx.createRadialGradient(x, y, 0, x, y, state.star.r * 2.4);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.35, '#ffd94d');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(x - state.star.r * 2.4, y - state.star.r * 2.4, state.star.r * 4.8, state.star.r * 4.8);
  }
  // orbit guides
  ctx.strokeStyle = '#7fd4ff14';
  ctx.lineWidth = 1;
  for (const p of state.planets) {
    const [x, y] = toScreen(state.station.x, state.station.y);
    ctx.beginPath();
    ctx.arc(x, y, Math.hypot(p.x - state.station.x, p.y - state.station.y), 0, Math.PI * 2);
    ctx.stroke();
  }
  // asteroids
  for (const a of state.asteroids) {
    if (a.mined) continue;
    const [x, y] = toScreen(a.x, a.y);
    if (x < -60 || y < -60 || x > VIEW_W + 60 || y > VIEW_H + 60) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.spin + state.time * 0.05);
    ctx.fillStyle = '#aebfd4';
    ctx.beginPath();
    const rng = mulberry32(a.seed);
    for (let i = 0; i < 7; i += 1) {
      const ang = (i / 7) * Math.PI * 2;
      const rr = a.r * (0.75 + rng() * 0.4);
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    ctx.fillRect(-a.r * 0.3, -a.r * 0.2, a.r * 0.35, a.r * 0.18);
    ctx.restore();
  }
  // planets
  for (const p of state.planets) {
    const [x, y] = toScreen(p.x, p.y);
    if (x < -220 || y < -220 || x > VIEW_W + 220 || y > VIEW_H + 220) continue;
    drawPlanet(ctx, p, x, y, state);
  }
  // artifacts
  for (const art of state.artifacts) {
    if (art.taken) continue;
    const [x, y] = toScreen(art.x, art.y);
    const pulse = 1 + 0.18 * Math.sin(state.time * 3 + art.phase);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 15 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('ARTIFACT', x, y - 26);
  }
  // station
  {
    const [x, y] = toScreen(state.station.x, state.station.y);
    ctx.strokeStyle = '#9be15d';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(x, y, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.time * 0.12);
    ctx.fillStyle = '#c8d6ea';
    ctx.fillRect(-46, -7, 92, 14);
    ctx.fillRect(-7, -46, 14, 92);
    ctx.restore();
    ctx.fillStyle = '#2e7fd9';
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eaf2ff';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9be15d';
    ctx.fillText('MERIDIAN STATION — dock to resupply', x, y - 72);
  }
  // scan ring
  if (state.scanTarget && state.scanProgress > 0) {
    const [x, y] = toScreen(state.scanTarget.x, state.scanTarget.y);
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, state.scanTarget.r + 18, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
  if (state.scanTarget) {
    const [sx2, sy2] = toScreen(state.ship.x, state.ship.y);
    const [px, py] = toScreen(state.scanTarget.x, state.scanTarget.y);
    ctx.strokeStyle = '#7fd4ff33';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx2, sy2, SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#7fd4ff88';
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.moveTo(sx2, sy2);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // particles + floaters
  for (const pt of state.particles) {
    const [x, y] = toScreen(pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(x - pt.size / 2, y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const [x, y] = toScreen(f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
  // ship
  {
    const [x, y] = toScreen(state.ship.x, state.ship.y);
    drawShip(ctx, state.ship, x, y);
  }

  if (screen === SCREEN_PLAY) drawHud(ctx, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (screen === SCREEN_WON) drawEnd(ctx, state, true, best);
  if (screen === SCREEN_LOST) drawEnd(ctx, state, false, best);
}

function drawHud(ctx, state) {
  ctx.fillStyle = '#060d1acc';
  ctx.fillRect(0, 0, VIEW_W, 56);
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('STARFALL DRIFT', 16, 24);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#9fb6d9';
  ctx.fillText(missionComplete(state) ? 'Survey complete — dock at Meridian Station!' : 'Chart the Veiled Reach', 16, 44);
  bar(ctx, 230, 10, 170, state.fuel / 100, '#ffb03a', 'FUEL', Math.round(state.fuel));
  bar(ctx, 230, 32, 170, state.oxygen / 100, '#7fd4ff', 'OXYGEN', Math.round(state.oxygen));
  bar(ctx, 420, 10, 150, state.hull / 100, '#ff7a59', 'HULL', Math.round(state.hull));
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(`WORLDS ${state.charted}/${PLANETS_TO_CHART}`, 590, 24);
  ctx.fillText(`ARTIFACTS ${state.found}/${ARTIFACTS_TO_FIND}`, 590, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score}`, VIEW_W - 16, 27);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#9fb6d9';
  ctx.fillText(`survey time ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, VIEW_W - 16, 46);

  // contextual prompt
  ctx.textAlign = 'center';
  ctx.font = '700 16px system-ui, sans-serif';
  if (state.scanTarget && state.scanProgress > 0) {
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText(`SCANNING ${state.scanTarget.name}… ${Math.round(state.scanProgress * 100)}%`, VIEW_W / 2, 84);
  } else if (state.scanTarget) {
    ctx.fillStyle = '#7fd4ff';
    ctx.fillText(`Hold E to scan ${state.scanTarget.name}`, VIEW_W / 2, 84);
  } else if (state.miningTarget && !state.scanTarget) {
    ctx.fillStyle = '#cfe8f5';
    ctx.fillText('Press E to mine ice — free fuel', VIEW_W / 2, 84);
  } else if (state.nearStation) {
    ctx.fillStyle = '#9be15d';
    ctx.fillText('Docked — tanks and air refilling…', VIEW_W / 2, 84);
  }
  if (state.message && state.messageTime > 0) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(state.message, VIEW_W / 2, 112);
  }
  drawLog(ctx, state);
  drawMinimap(ctx, state);
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7286a3';
  ctx.fillText('W/↑ thrust · A D turn · hold mouse to thrust · E scan / mine · Shift brake · P pause · M mute', VIEW_W / 2, VIEW_H - 10);
}

function drawLog(ctx, state) {
  const x = 14;
  const y = VIEW_H - 196;
  ctx.fillStyle = '#060d1ab8';
  ctx.fillRect(x, y, 468, 168);
  ctx.strokeStyle = '#7fd4ff44';
  ctx.strokeRect(x, y, 468, 168);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('SURVEY LOG — WHAT WAS FOUND', x + 12, y + 20);
  ctx.font = '12.5px system-ui, sans-serif';
  state.log.slice(0, 7).forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#eaf2ff' : '#9fb6d9';
    ctx.fillText(oneLine(ctx, entry.text, 444), x + 12, y + 42 + i * 18);
  });
}

// Trim a log entry to a single line that fits the panel, with an ellipsis.
function oneLine(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 4 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

function drawMinimap(ctx, state) {
  const w = 172;
  const h = 172;
  const x = VIEW_W - w - 14;
  const y = VIEW_H - h - 28;
  ctx.fillStyle = '#060d1ab8';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#7fd4ff44';
  ctx.strokeRect(x, y, w, h);
  const px = (wx) => x + (wx / WORLD_W) * w;
  const py = (wy) => y + (wy / WORLD_H) * h;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(px(state.star.x), py(state.star.y), 4, 0, Math.PI * 2); ctx.fill();
  for (const p of state.planets) {
    ctx.fillStyle = p.charted ? '#9be15d' : p.base;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 4.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const a of state.artifacts) {
    if (a.taken) continue;
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(px(a.x) - 2.5, py(a.y) - 2.5, 5, 5);
  }
  ctx.fillStyle = '#9be15d';
  ctx.fillRect(px(state.station.x) - 3, py(state.station.y) - 3, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(state.ship.x), py(state.ship.y), 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('THE VEILED REACH', x + 8, y + 14);
}

function veil(ctx) {
  ctx.fillStyle = '#040814b8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx, state) {
  veil(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('STARFALL DRIFT', VIEW_W / 2, 218);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('Chart the Veiled Reach — seven worlds, three lost artifacts, one tank of air at a time.', VIEW_W / 2, 258);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship Wayfarer out of Meridian Station. Thrust and drift with real momentum,', VIEW_W / 2, 316);
  ctx.fillText('hold E beside a world to scan it onto the chart, crack ice asteroids for fuel, chase the', VIEW_W / 2, 340);
  ctx.fillText('golden artifacts, and dock back home before your oxygen runs dry.', VIEW_W / 2, 364);
  ctx.fillStyle = '#9be15d';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText('Every world you chart and every discovery goes into the survey log.', VIEW_W / 2, 402);
  ctx.fillStyle = '#ffb03a';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('ENTER / CLICK — LAUNCH THE SURVEY', VIEW_W / 2, 470);
  ctx.fillStyle = '#9fb6d9';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('W / ↑ thrust · A D or ← → turn · E scan & mine · Shift brake · P pause · M mute', VIEW_W / 2, 506);
  ctx.fillText(`Best survey score so far: ${state.best || 0}`, VIEW_W / 2, 540);
}

function drawEnd(ctx, state, won, best) {
  veil(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#9be15d' : '#ff7a59';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(won ? 'THE REACH IS CHARTED' : 'THE WAYFARER DRIFTS', VIEW_W / 2, 226);
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(won
    ? 'Seven worlds charted, three artifacts home, and the choir recording is singing in the hold.'
    : state.loseReason || 'The survey ends here.', VIEW_W / 2, 272);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`SCORE ${state.score}   ·   WORLDS ${state.charted}/${PLANETS_TO_CHART}   ·   ARTIFACTS ${state.found}/${ARTIFACTS_TO_FIND}`, VIEW_W / 2, 330);
  ctx.fillStyle = '#9fb6d9';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Best score: ${Math.max(best || 0, state.score)} — the log below is what your survey found.`, VIEW_W / 2, 362);
  ctx.textAlign = 'left';
  state.log.slice(0, 5).forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#eaf2ff' : '#9fb6d9';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`• ${entry.text}`, VIEW_W / 2 - 380, 404 + i * 24);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb03a';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('R / ENTER — FLY THE SURVEY AGAIN', VIEW_W / 2, 566);
}
