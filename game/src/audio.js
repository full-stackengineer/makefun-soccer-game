// Harbor Cup — sound: every effect is synthesised with WebAudio, no audio files.
// One job: turn game events into a kick, a whistle, a cheer or a jingle.
// Nothing here loads over the network and nothing here touches the game state.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur, gain, filterFreq, when = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    f.Q.value = 0.7;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + dur);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopCheer();
      return muted;
    },
    isMuted() {
      return muted;
    },
    kick(power = 0.5) {
      tone(150 + power * 60, 0.12, 'sine', 0.5 + power * 0.3, 0, 55);
      noise(0.06, 0.25, 900);
    },
    pass() {
      tone(210, 0.07, 'triangle', 0.22, 0, 130);
    },
    bounce() {
      tone(95, 0.08, 'sine', 0.2, 0, 60);
    },
    post() {
      tone(620, 0.18, 'square', 0.12, 0, 480);
      tone(930, 0.12, 'square', 0.07, 0.02, 700);
    },
    whistle(long = false) {
      // A referee's pea whistle: two blasts, or one long one.
      const blasts = long ? [[0, 0.9]] : [[0, 0.22], [0.3, 0.22]];
      for (const [when, dur] of blasts) {
        tone(2350, dur, 'square', 0.09, when);
        tone(2480, dur, 'square', 0.05, when);
      }
    },
    goalJingle() {
      // A tiny original fanfare: C–E–G up, then home.
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => tone(f, 0.22, 'triangle', 0.22, i * 0.09));
      tone(523.25, 0.4, 'triangle', 0.18, 0.4);
    },
    startCheer() {
      const c = ensure();
      if (!c || muted || cheerNodes) return;
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1100;
      f.Q.value = 0.5;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.22, c.currentTime + 0.25);
      src.connect(f).connect(g).connect(c.destination);
      src.start();
      cheerNodes = { src, g };
    },
    stopCheer() {
      if (!cheerNodes) return;
      const { src, g } = cheerNodes;
      cheerNodes = null;
      try {
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
        src.stop(ctx.currentTime + 0.45);
      } catch {
        try {
          src.stop();
        } catch {}
      }
    },
  };
}
