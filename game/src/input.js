// Keyboard and mouse input for Starfall Drift.
// Arrows / WASD fly, E scans and mines, Shift brakes, mouse aims the nose
// when held, Enter starts, R restarts, P pauses, M mutes.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    pressed: new Set(),
    attach() {
      window.addEventListener('keydown', (ev) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code)) ev.preventDefault();
        if (!keys.has(ev.code)) input.pressed.add(ev.code);
        keys.add(ev.code);
      });
      window.addEventListener('keyup', (ev) => keys.delete(ev.code));
      window.addEventListener('blur', () => { keys.clear(); input.mouseDown = false; });
      canvas.addEventListener('mousemove', (ev) => {
        const r = canvas.getBoundingClientRect();
        input.mouseX = (ev.clientX - r.left) * (canvas.width / r.width);
        input.mouseY = (ev.clientY - r.top) * (canvas.height / r.height);
      });
      canvas.addEventListener('mousedown', () => { input.mouseDown = true; input.pressed.add('Mouse'); });
      window.addEventListener('mouseup', () => { input.mouseDown = false; });
    },
    down(...codes) { return codes.some((c) => keys.has(c)); },
    justPressed(...codes) { return codes.some((c) => input.pressed.has(c)); },
    endFrame() { input.pressed.clear(); },
  };
  return input;
}

export function readFlightControls(input) {
  return {
    thrust: input.down('KeyW', 'ArrowUp') || input.mouseDown,
    left: input.down('KeyA', 'ArrowLeft'),
    right: input.down('KeyD', 'ArrowRight'),
    brake: input.down('ShiftLeft', 'ShiftRight', 'KeyS', 'ArrowDown'),
    scan: input.down('KeyE', 'Space'),
    interact: input.justPressed('KeyE', 'Space', 'Enter'),
    start: input.justPressed('Enter', 'Space', 'Mouse'),
    restart: input.justPressed('KeyR', 'Enter'),
    pause: input.justPressed('KeyP'),
    mute: input.justPressed('KeyM'),
    aimX: input.mouseX,
    aimY: input.mouseY,
    aiming: input.mouseDown,
  };
}
