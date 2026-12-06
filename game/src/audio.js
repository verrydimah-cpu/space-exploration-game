// Tiny WebAudio synth for Starfall Drift: no audio files, every sound is
// an oscillator shaped in code — scan pings, discovery chimes, a soft
// engine hum and the low alarm that means the air is running out.

export function createAudio() {
  let ctx = null;
  let master = null;
  let humOsc = null;
  let humGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (humGain) humGain.gain.value = muted ? 0 : 0.0; return muted; },
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    scanPing(progress) { tone(620 + progress * 520, 0.09, 'sine', 0.10); },
    discovery() { tone(523, 0.14, 'triangle', 0.16); setTimeout(() => tone(784, 0.2, 'triangle', 0.16), 90); },
    artifact() { tone(392, 0.12, 'triangle', 0.15); setTimeout(() => tone(587, 0.12, 'triangle', 0.15), 80); setTimeout(() => tone(880, 0.26, 'triangle', 0.15), 160); },
    pickup() { tone(880, 0.08, 'square', 0.07, 1320); },
    dock() { tone(220, 0.18, 'sine', 0.16, 180); setTimeout(() => tone(330, 0.22, 'sine', 0.14), 120); },
    bump() { tone(120, 0.16, 'sawtooth', 0.14, 60); },
    alarm() { tone(196, 0.22, 'square', 0.08); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.15), i * 110)); },
    lose() { [440, 349, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.13), i * 130)); },
    setThrust(on) {
      if (!ensure()) return;
      if (on && !humOsc) {
        humOsc = ctx.createOscillator();
        humGain = ctx.createGain();
        humOsc.type = 'sawtooth';
        humOsc.frequency.value = 58;
        humGain.gain.value = muted ? 0 : 0.035;
        humOsc.connect(humGain).connect(master);
        humOsc.start();
      } else if (!on && humOsc) {
        try { humOsc.stop(); } catch { /* already stopped */ }
        humOsc = null;
        humGain = null;
      }
    },
  };
}
