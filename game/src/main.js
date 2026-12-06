// Starfall Drift — entry point: canvas, game loop and screen flow.
// Title -> survey flight -> won / lost, with pause, mute and restart.
// A ?shot=<scene> query stages a deterministic screenshot scene instead
// of live play (see shots.js); ?seed=<n> picks the Reach to generate.

import { SCREEN_LOST, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, drawScene } from './render.js';
import { createWorld, stepWorld } from './world.js';
import { createInput, readFlightControls } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam === null ? hashSeed('veiled-reach-survey') : Number(seedParam) || 0;

const world = createWorld(seed);
const input = createInput(canvas);
const audio = createAudio();
input.attach();

let screen = SCREEN_TITLE;
let paused = false;
let best = 0;
try { best = Number(localStorage.getItem('starfall-drift-best') || 0) || 0; } catch { best = 0; }
world.state.best = best;

const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  world.state.best = best;
  drawScene(ctx, world.state, screen, best);
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const controls = readFlightControls(input);
    if (controls.mute) audio.toggleMute();
    if (screen === SCREEN_TITLE && controls.start) {
      audio.unlock();
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_PLAY) {
      if (controls.pause) paused = !paused;
      if (!paused) stepWorld(world.state, dt, controls, audio);
      if (world.state.over) {
        screen = world.state.won ? SCREEN_WON : SCREEN_LOST;
        audio.setThrust(false);
        if (world.state.score > best) {
          best = world.state.score;
          try { localStorage.setItem('starfall-drift-best', String(best)); } catch { /* private mode */ }
        }
      }
    } else if ((screen === SCREEN_WON || screen === SCREEN_LOST) && controls.restart) {
      world.reset();
      world.state.best = best;
      paused = false;
      screen = SCREEN_PLAY;
    }
    drawScene(ctx, world.state, screen, best);
    if (paused && screen === SCREEN_PLAY) {
      ctx.fillStyle = '#040814aa';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#eaf2ff';
      ctx.font = '800 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — P to resume', canvas.width / 2, canvas.height / 2);
    }
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
