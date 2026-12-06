// Deterministic screenshot scenes for ?shot=title|play|scan|won
// (aliases start / end are accepted too). Each scene places the ship in a
// real part of the generated Reach, pre-fills the survey log the way a
// good run would, and steps the simulation a few frames so thruster
// particles and floaters are mid-motion. Same seed, same frame.

import { SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { burst, floater, logLine } from './world.js';

function aimShip(state, tx, ty) {
  state.ship.angle = Math.atan2(ty - state.ship.y, tx - state.ship.x);
}

function stageBase(world, charted, found, score) {
  const s = world.state;
  world.reset();
  s.charted = charted;
  s.found = found;
  s.score = score;
  s.time = 214;
  for (let i = 0; i < charted; i += 1) s.planets[i].charted = true;
  for (let i = 0; i < found; i += 1) s.artifacts[i].taken = true;
  return s;
}

export function stageShot(name, world) {
  const s = world.state;
  if (name === 'play') {
    stageBase(world, 2, 1, 1450);
    const target = s.planets[2];
    s.ship.x = target.x - 330;
    s.ship.y = target.y + 120;
    s.ship.vx = 120;
    s.ship.vy = -40;
    aimShip(s, target.x, target.y);
    s.fuel = 68;
    s.oxygen = 74;
    s.hull = 92;
    logLine(s, 'Recovered artifact 1/3: The Brass Astrolabe of the First Cartographer.');
    logLine(s, 'Charted Thessaly: 21°C, 3 moon(s) — a storm shaped exactly like a question mark.');
    logLine(s, 'Mined an ice asteroid: +17 fuel cells cracked from the frost.');
    floater(s, target.x - 190, target.y - 60, 'SURVEY IN PROGRESS', '#7fd4ff');
    return { screen: SCREEN_PLAY, best: 2100 };
  }
  if (name === 'scan') {
    stageBase(world, 4, 2, 2980);
    const target = s.planets[4];
    s.ship.x = target.x - 150;
    s.ship.y = target.y + 96;
    s.ship.vx = 26;
    s.ship.vy = -12;
    aimShip(s, target.x, target.y);
    s.scanTarget = target;
    s.scanProgress = 0.62;
    s.fuel = 54;
    s.oxygen = 58;
    s.hull = 84;
    logLine(s, 'Recovered artifact 2/3: A black-box choir recording, still singing.');
    logLine(s, 'Charted Umbral Choir: -88°C, 4 moon(s) — a moonlet that orbits backwards, out of spite.');
    logLine(s, 'Charted Vesper Hollow: 29°C, 2 moon(s) — glass dunes that chime when the solar wind rises.');
    logLine(s, 'Hull scrape on an ice asteroid. The ship forgives, this time.');
    burst(s, target.x, target.y, '#7fd4ff', 10, 80);
    return { screen: SCREEN_PLAY, best: 3400 };
  }
  if (name === 'won' || name === 'end') {
    stageBase(world, 7, 3, 5120);
    s.ship.x = s.station.x + 150;
    s.ship.y = s.station.y + 90;
    aimShip(s, s.station.x, s.station.y);
    s.fuel = 38;
    s.oxygen = 47;
    s.hull = 84;
    s.over = true;
    s.won = true;
    logLine(s, 'Survey complete. The Reach is on the chart, and the choir is coming home.');
    logLine(s, 'Charted Last Lantern: 12°C, 1 moon(s) — a crater holding a lake of liquid light.');
    logLine(s, 'Recovered artifact 3/3: The Seed Vault of the Meridian Ark.');
    burst(s, s.station.x, s.station.y, '#9be15d', 16, 110);
    return { screen: SCREEN_WON, best: 5120 };
  }
  if (name === 'lost') {
    stageBase(world, 3, 1, 1900);
    s.over = true;
    s.loseReason = 'The air ran out among uncharted stars.';
    return { screen: SCREEN_LOST, best: 2600 };
  }
  // title / start / anything else
  stageBase(world, 0, 0, 0);
  s.time = 0;
  s.log.length = 0;
  logLine(s, 'Undocked from Meridian Station. Survey of the Veiled Reach begins.');
  const first = s.planets[0];
  s.ship.x = s.station.x + 170;
  s.ship.y = s.station.y + 130;
  aimShip(s, first.x, first.y);
  return { screen: SCREEN_TITLE, best: 2100 };
}
