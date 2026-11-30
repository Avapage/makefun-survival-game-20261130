// Sound, synthesized live with WebAudio: no audio files, no network.
// Every effect is a short oscillator or filtered-noise burst, built fresh
// on each call so nothing is ever loaded.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    setMuted(value) { muted = value; },
    isMuted() { return muted; },
    chop() { noise(0.09, 0.5, 900); tone(120, 0.08, 'triangle', 0.25, 60); },
    pickup() { tone(660, 0.09, 'sine', 0.22, 990); },
    hurt() { tone(220, 0.22, 'sawtooth', 0.3, 90); },
    growl() { tone(70, 0.7, 'sawtooth', 0.22, 45); tone(95, 0.5, 'square', 0.08, 60); },
    wolfDie() { tone(320, 0.35, 'sawtooth', 0.2, 70); },
    craft() { tone(520, 0.1, 'sine', 0.2); setTimeout(() => tone(780, 0.14, 'sine', 0.2), 90); },
    eat() { tone(440, 0.08, 'sine', 0.18, 560); setTimeout(() => tone(560, 0.08, 'sine', 0.15), 110); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sine', 0.22), i * 130)); },
    lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.2), i * 160)); },
    /** Start the campfire's soft crackle; call stopCrackle when leaving the fire. */
    startCrackle() {
      if (crackleTimer) return;
      crackleTimer = setInterval(() => {
        if (!muted && Math.random() < 0.6) noise(0.05, 0.06 + Math.random() * 0.08, 2400);
      }, 180);
    },
    stopCrackle() {
      if (crackleTimer) { clearInterval(crackleTimer); crackleTimer = null; }
    },
  };
}
