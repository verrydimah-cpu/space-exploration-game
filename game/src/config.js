// Starfall Drift — shared tuning constants for the Veiled Reach survey.
// One star, seven worlds, three lost artifacts, one small ship with a
// stubborn pilot. Everything the other modules need to agree on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 5600;
export const WORLD_H = 5600;

export const SHIP_RADIUS = 13;
export const THRUST = 265;
export const TURN_RATE = 3.4;
export const DRAG = 0.42;
export const MAX_SPEED = 430;

export const FUEL_MAX = 100;
export const FUEL_PER_SECOND = 4.6;
export const OXYGEN_MAX = 100;
export const OXYGEN_PER_SECOND = 0.34;
export const HULL_MAX = 100;

export const SCAN_RANGE = 215;
export const SCAN_SECONDS = 2.1;
export const MINE_RANGE = 120;
export const DOCK_RANGE = 120;

export const PLANETS_TO_CHART = 7;
export const ARTIFACTS_TO_FIND = 3;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

// The seven worlds of the Veiled Reach, in survey order. Colours are the
// hull paint the cartographers use on the chart; each world keeps its own.
export const PLANET_DEFS = [
  { name: 'Cindervale', kind: 'lava', base: '#e2572b', band: '#ffb03a', accent: '#7a1f12' },
  { name: 'Thessaly', kind: 'ocean', base: '#2e7fd9', band: '#7fd4ff', accent: '#1c4e89' },
  { name: 'Morrowgrain', kind: 'desert', base: '#d9a441', band: '#f4d488', accent: '#8a5a1d' },
  { name: 'Vesper Hollow', kind: 'jungle', base: '#3fae6a', band: '#9be15d', accent: '#14532d' },
  { name: 'The Pale Anvil', kind: 'ice', base: '#cfe8f5', band: '#ffffff', accent: '#7fb3cc' },
  { name: 'Umbral Choir', kind: 'gas', base: '#8b6fd8', band: '#c9a7ff', accent: '#4c2a85' },
  { name: 'Last Lantern', kind: 'crystal', base: '#e8e3d8', band: '#ffd94d', accent: '#8f8574' },
];

export const ARTIFACT_NAMES = [
  'The Brass Astrolabe of the First Cartographer',
  'A black-box choir recording, still singing',
  'The Seed Vault of the Meridian Ark',
];

export const ANOMALY_LINES = [
  'a gravity whisper that repeats every 41 seconds',
  'a ring of ice that spells nothing, beautifully',
  'a storm shaped exactly like a question mark',
  'ruins of a lighthouse, a thousand km from any shore',
  'a moonlet that orbits backwards, out of spite',
  'glass dunes that chime when the solar wind rises',
  'a crater holding a lake of liquid light',
];
