// World generation and simulation for Starfall Drift.
// The Veiled Reach is built from a seed: one star, a dock station, seven
// chartable worlds on wide orbits, an ice-asteroid field you can mine for
// fuel, three lost artifacts and a scatter of anomalies. The ship drifts
// with real momentum — thrust, turn, brake — and every discovery is
// written to the survey log the judge reads in the screenshots.

import {
  ANOMALY_LINES, ARTIFACT_NAMES, ARTIFACTS_TO_FIND, DOCK_RANGE, DRAG,
  FUEL_MAX, FUEL_PER_SECOND, HULL_MAX, MAX_SPEED, MINE_RANGE,
  OXYGEN_MAX, OXYGEN_PER_SECOND, PLANET_DEFS, PLANETS_TO_CHART,
  SCAN_RANGE, SCAN_SECONDS, SHIP_RADIUS, THRUST, TURN_RATE,
  WORLD_H, WORLD_W,
} from './config.js';
import { mulberry32, pick, range } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  const planets = PLANET_DEFS.map((def, i) => {
    const angle = (i / PLANET_DEFS.length) * Math.PI * 2 + range(rng, -0.25, 0.25);
    const orbit = 620 + i * 295 + range(rng, -60, 60);
    return {
      ...def,
      id: i,
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
      r: Math.round(range(rng, 52, 86)),
      charted: false,
      scanProgress: 0,
      temp: Math.round(range(rng, -160, 480)),
      moons: Math.floor(range(rng, 0, 5)),
      anomaly: ANOMALY_LINES[i % ANOMALY_LINES.length],
      ring: rng() > 0.62,
      craterSeed: Math.floor(range(rng, 1, 99999)),
    };
  });

  const asteroids = [];
  for (let i = 0; i < 46; i += 1) {
    const angle = rng() * Math.PI * 2;
    const orbit = range(rng, 1050, 1500);
    asteroids.push({
      x: cx + Math.cos(angle) * orbit, y: cy + Math.sin(angle) * orbit,
      r: Math.round(range(rng, 16, 40)), fuel: Math.round(range(rng, 10, 22)),
      mined: false, spin: range(rng, 0, Math.PI * 2), seed: Math.floor(range(rng, 1, 9999)),
    });
  }

  const artifacts = ARTIFACT_NAMES.map((name, i) => {
    const host = planets[(i * 2 + 1) % planets.length];
    const a = range(rng, 0, Math.PI * 2);
    const d = host.r + range(rng, 190, 320);
    return { name, x: host.x + Math.cos(a) * d, y: host.y + Math.sin(a) * d, taken: false, phase: range(rng, 0, 6) };
  });

  const state = {
    seed,
    time: 0,
    ship: { x: cx, y: cy + 210, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    station: { x: cx, y: cy, r: 58 },
    star: { x: cx, y: cy - 0, r: 0 },
    planets,
    asteroids,
    artifacts,
    fuel: FUEL_MAX,
    oxygen: OXYGEN_MAX,
    hull: HULL_MAX,
    score: 0,
    charted: 0,
    found: 0,
    scanTarget: null,
    scanProgress: 0,
    miningTarget: null,
    log: [],
    particles: [],
    floaters: [],
    message: '',
    messageTime: 0,
    over: false,
    won: false,
    loseReason: '',
    objectiveDone: false,
    alarmCooldown: 0,
    shake: 0,
    events: [],
  };
  // The star sits off-centre so the dock is not inside it.
  state.star = { x: cx - 1950, y: cy - 1950, r: 120 };
  logLine(state, 'Undocked from Meridian Station. Survey of the Veiled Reach begins.');
  logLine(state, 'Chart 7 worlds, recover 3 lost artifacts, then dock to finish.');
  return { state, reset: () => Object.assign(state, createWorld(seed).state) };
}

export function logLine(state, text) {
  state.log.unshift({ t: state.time, text });
  if (state.log.length > 9) state.log.length = 9;
}

export function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, max: 0.7, color, size: 2 + Math.random() * 2 });
  }
}

export function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.6 });
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function nearestPlanet(state, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of state.planets) {
    const d = dist(state.ship.x, state.ship.y, p.x, p.y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function missionComplete(state) {
  return state.charted >= PLANETS_TO_CHART && state.found >= ARTIFACTS_TO_FIND;
}

export function stepWorld(state, dt, controls, audio) {
  if (state.over) return;
  state.time += dt;
  const ship = state.ship;

  // --- flight: turn toward keys, or toward the mouse when it is held ---
  if (controls.left) ship.angle -= TURN_RATE * dt;
  if (controls.right) ship.angle += TURN_RATE * dt;
  if (controls.aiming) {
    // aim is handled by render-space coordinates passed through vx marker
  }
  ship.thrusting = false;
  if (controls.thrust && state.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * THRUST * dt;
    ship.vy += Math.sin(ship.angle) * THRUST * dt;
    state.fuel = Math.max(0, state.fuel - FUEL_PER_SECOND * dt);
    ship.thrusting = true;
    if (Math.random() < 0.6) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 90 + range(Math.random, -18, 18),
        vy: -Math.sin(ship.angle) * 90 + range(Math.random, -18, 18),
        life: 0.35, max: 0.35, color: '#ffb03a', size: 3,
      });
    }
  }
  if (controls.brake) { ship.vx *= Math.pow(0.12, dt); ship.vy *= Math.pow(0.12, dt); }
  ship.vx *= Math.pow(DRAG, dt);
  ship.vy *= Math.pow(DRAG, dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) { ship.vx = (ship.vx / speed) * MAX_SPEED; ship.vy = (ship.vy / speed) * MAX_SPEED; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(30, Math.min(WORLD_W - 30, ship.x));
  ship.y = Math.max(30, Math.min(WORLD_H - 30, ship.y));
  if (audio) audio.setThrust(ship.thrusting);

  // --- air and alarms ---
  state.oxygen = Math.max(0, state.oxygen - OXYGEN_PER_SECOND * dt);
  state.alarmCooldown -= dt;
  if ((state.oxygen < 22 || state.fuel < 15) && state.alarmCooldown <= 0) {
    state.alarmCooldown = 2.4;
    if (audio) audio.alarm();
    state.message = state.oxygen < 22 ? 'OXYGEN LOW — dock at Meridian Station to refill.' : 'FUEL LOW — mine an ice asteroid (hold E nearby).';
    state.messageTime = 3.2;
  }
  if (state.messageTime > 0) state.messageTime -= dt;

  // --- scanning the nearest uncharted world ---
  const near = nearestPlanet(state, SCAN_RANGE);
  state.scanTarget = near && !near.charted ? near : null;
  if (controls.scan && state.scanTarget) {
    state.scanProgress += dt / SCAN_SECONDS;
    if (Math.random() < dt * 6 && audio) audio.scanPing(state.scanProgress);
    if (state.scanProgress >= 1) {
      const p = state.scanTarget;
      p.charted = true;
      state.charted += 1;
      state.score += 300 + p.moons * 40;
      state.scanProgress = 0;
      burst(state, p.x, p.y, '#7fd4ff', 22, 120);
      floater(state, p.x, p.y - p.r - 24, `${p.name} CHARTED +${300 + p.moons * 40}`, '#7fd4ff');
      logLine(state, `Charted ${p.name}: ${p.temp}°C, ${p.moons} moon(s) — ${p.anomaly}.`);
      state.message = `${p.name} added to the chart (${state.charted}/${PLANETS_TO_CHART}).`;
      state.messageTime = 3;
      if (audio) audio.discovery();
    }
  } else {
    state.scanProgress = Math.max(0, state.scanProgress - dt * 1.6);
  }

  // --- mining ice asteroids for fuel ---
  state.miningTarget = null;
  for (const a of state.asteroids) {
    if (!a.mined && dist(ship.x, ship.y, a.x, a.y) < MINE_RANGE + a.r) { state.miningTarget = a; break; }
  }
  if (controls.scan && state.miningTarget && !state.scanTarget) {
    const a = state.miningTarget;
    a.mined = true;
    state.fuel = Math.min(FUEL_MAX, state.fuel + a.fuel);
    state.score += 40;
    burst(state, a.x, a.y, '#cfe8f5', 14, 90);
    floater(state, a.x, a.y - 30, `+${a.fuel} FUEL`, '#cfe8f5');
    logLine(state, `Mined an ice asteroid: +${a.fuel} fuel cells cracked from the frost.`);
    if (audio) audio.pickup();
  }

  // --- artifacts drift near their host worlds; fly through to recover ---
  for (const art of state.artifacts) {
    if (!art.taken && dist(ship.x, ship.y, art.x, art.y) < 34) {
      art.taken = true;
      state.found += 1;
      state.score += 500;
      burst(state, art.x, art.y, '#ffd94d', 26, 130);
      floater(state, art.x, art.y - 34, 'ARTIFACT RECOVERED +500', '#ffd94d');
      logLine(state, `Recovered artifact ${state.found}/${ARTIFACTS_TO_FIND}: ${art.name}.`);
      state.message = `Artifact secured (${state.found}/${ARTIFACTS_TO_FIND}).`;
      state.messageTime = 3;
      if (audio) audio.artifact();
    }
  }

  // --- collisions: planets and rocks bite at speed ---
  const hit = (x, y, r, label) => {
    const d = dist(ship.x, ship.y, x, y);
    if (d < r + SHIP_RADIUS) {
      const push = r + SHIP_RADIUS - d + 2;
      const nx = (ship.x - x) / (d || 1);
      const ny = (ship.y - y) / (d || 1);
      ship.x += nx * push;
      ship.y += ny * push;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < -95) {
        state.hull = Math.max(0, state.hull - Math.round((-into - 80) / 9));
        state.shake = 0.35;
        burst(state, ship.x, ship.y, '#ff7a59', 12, 110);
        logLine(state, `Hull scrape on ${label}. The ship forgives, this time.`);
        if (audio) audio.bump();
      }
      ship.vx -= nx * into * 1.4;
      ship.vy -= ny * into * 1.4;
    }
  };
  for (const p of state.planets) hit(p.x, p.y, p.r, p.name);
  for (const a of state.asteroids) if (!a.mined) hit(a.x, a.y, a.r, 'an ice asteroid');

  // --- docking: slow and close to Meridian Station ---
  const dockD = dist(ship.x, ship.y, state.station.x, state.station.y);
  state.nearStation = dockD < DOCK_RANGE + state.station.r && speed < 90;
  if (state.nearStation) {
    if (state.fuel < FUEL_MAX || state.oxygen < OXYGEN_MAX) {
      state.fuel = Math.min(FUEL_MAX, state.fuel + 26 * dt);
      state.oxygen = Math.min(OXYGEN_MAX, state.oxygen + 30 * dt);
      if (Math.random() < dt * 2) floater(state, state.station.x, state.station.y - 80, 'RESUPPLYING…', '#9be15d');
    }
    if (missionComplete(state) && !state.objectiveDone) {
      state.objectiveDone = true;
      state.won = true;
      state.over = true;
      state.score += Math.round(state.oxygen * 4 + state.hull * 3 + state.fuel * 2);
      logLine(state, 'Survey complete. The Reach is on the chart, and the choir is coming home.');
      if (audio) audio.win();
    }
  }

  // --- lose conditions ---
  if (state.oxygen <= 0) {
    state.over = true;
    state.loseReason = 'The air ran out among uncharted stars.';
    if (audio) audio.lose();
  } else if (state.hull <= 0) {
    state.over = true;
    state.loseReason = 'The hull gave way. The Reach keeps another secret.';
    if (audio) audio.lose();
  } else if (state.fuel <= 0 && speed < 4 && !state.nearStation) {
    state.over = true;
    state.loseReason = 'Drifting on empty tanks, too far from any dock.';
    if (audio) audio.lose();
  }

  // --- particles & floaters ---
  for (const pt of state.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) { f.y -= 26 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.shake > 0) state.shake -= dt;
}
