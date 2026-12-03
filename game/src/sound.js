// All sound is synthesised with WebAudio, no files: an engine note that follows speed (two detuned
// saws through a low-pass), a tyre squeal while drifting, start-light beeps, a boost whoosh, a
// bump thud and the lap and finish chimes. M mutes.

export function createSound() {
  let ac = null;
  let master = null;
  let engine = null;
  let squeal = null;
  let muted = false;

  function unlock() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ac.destination);
  }

  function tone(freq, dur, type = 'square', vol = 0.2, slide = 0) {
    if (!ac) return;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(master);
    src.start();
  }

  return {
    unlock,
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    start() {
      unlock();
      if (!ac || engine) return;
      const o1 = ac.createOscillator();
      const o2 = ac.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'sawtooth';
      o2.detune.value = 14;
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 600;
      const g = ac.createGain();
      g.gain.value = 0.0;
      o1.connect(f);
      o2.connect(f);
      f.connect(g).connect(master);
      o1.start();
      o2.start();
      const n = ac.createBufferSource();
      const len = ac.sampleRate;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
      n.buffer = buf;
      n.loop = true;
      const nf = ac.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 2200;
      nf.Q.value = 6;
      const ng = ac.createGain();
      ng.gain.value = 0;
      n.connect(nf).connect(ng).connect(master);
      n.start();
      engine = { o1, o2, f, g };
      squeal = { n, ng };
    },
    /** Silence everything while paused (or a tab is hidden); resume() brings it back. */
    pause() {
      if (ac && ac.state === 'running') ac.suspend();
    },
    resume() {
      if (ac && ac.state === 'suspended') ac.resume();
    },
    stop() {
      if (!engine) return;
      engine.o1.stop();
      engine.o2.stop();
      squeal.n.stop();
      engine = null;
      squeal = null;
    },
    engine(car, phase) {
      if (!engine || !ac) return;
      const f = Math.min(1.3, car.speed / car.stats.top);
      const rev = phase === 0 ? (car.rev > 0 ? 0.7 : 0.15) : f;
      // A gearbox: the pitch climbs through each gear and drops on the shift.
      const gear = Math.min(4, Math.floor(rev * 5));
      const within = rev * 5 - gear;
      const pitch = 55 + gear * 9 + within * 70;
      const t = ac.currentTime;
      engine.o1.frequency.setTargetAtTime(pitch, t, 0.05);
      engine.o2.frequency.setTargetAtTime(pitch * 1.5, t, 0.05);
      engine.f.frequency.setTargetAtTime(400 + rev * 1400 + (car.boost > 0 ? 800 : 0), t, 0.05);
      engine.g.gain.setTargetAtTime(0.09 + rev * 0.08, t, 0.08);
      squeal.ng.gain.setTargetAtTime(car.drifting ? 0.08 + Math.min(0.12, Math.abs(car.vr) / 2000) : 0, t, 0.04);
    },
    light: () => tone(440, 0.25, 'square', 0.18),
    go: () => tone(880, 0.6, 'square', 0.22),
    lap: () => {
      tone(660, 0.12, 'triangle', 0.25);
      setTimeout(() => tone(990, 0.2, 'triangle', 0.25), 110);
    },
    finish: () => {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.25), i * 120));
    },
    bump: () => noise(0.18, 0.5, 300),
    boost: () => tone(180, 0.5, 'sawtooth', 0.18, 500),
    skid: () => noise(0.08, 0.15, 2500),
    click: () => tone(1200, 0.05, 'square', 0.1),
  };
}
