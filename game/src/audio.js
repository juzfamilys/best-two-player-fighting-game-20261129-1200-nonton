// Ember Clash: every sound is synthesized with the Web Audio API — no audio files,
// no network. The context is created on the first user gesture, so the title screen
// stays silent until the player starts.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = Math.floor(ctx.sampleRate * 0.25);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(gain).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch { /* sound is decoration; a failure never stops the game */ }
  }

  function noise(dur, vol, filterFreq) {
    const c = ensure();
    if (!c || muted || !noiseBuffer) return;
    try {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      src.connect(filter).connect(gain).connect(c.destination);
      src.start();
      src.stop(c.currentTime + dur);
    } catch { /* see above */ }
  }

  return {
    /** Call on any user gesture (start, rematch) so sounds may play after it. */
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    hit(heavy) {
      if (heavy) { noise(0.16, 0.5, 900); tone(120, 0.16, 'sine', 0.55, 55); }
      else { noise(0.09, 0.35, 1600); tone(190, 0.09, 'triangle', 0.35, 110); }
    },
    block() {
      tone(1250, 0.07, 'square', 0.12, 900);
      noise(0.05, 0.18, 3200);
    },
    whiff() { noise(0.08, 0.10, 2400); },
    jump() { noise(0.12, 0.12, 1200); },
    land() { noise(0.06, 0.15, 700); },
    bell() {
      tone(880, 0.5, 'sine', 0.25);
      tone(1318, 0.7, 'sine', 0.18);
    },
    ko() {
      noise(0.5, 0.6, 500);
      tone(90, 0.5, 'sine', 0.6, 35);
    },
  };
}
