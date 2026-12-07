// Synthesised sounds, all made with the Web Audio API: no audio files ship with the game.
// Whistles, kicks and a crowd cheer are built from oscillators and filtered noise.

export function createSoundBank() {
  const bank = {
    ctx: null,
    muted: false,
    cheerLevel: 0,

    ensure() {
      if (!bank.ctx) {
        try {
          const AudioContext = window.AudioContext || window.webkitAudioContext;
          bank.ctx = new AudioContext();
        } catch {
          bank.ctx = null;
        }
      }
      if (bank.ctx && bank.ctx.state === 'suspended') bank.ctx.resume().catch(() => {});
      return bank.ctx;
    },

    toggleMute() {
      bank.muted = !bank.muted;
      return bank.muted;
    },
  };

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const ctx = bank.ctx;
    if (!ctx || bank.muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, gain, filterFreq, when = 0) {
    const ctx = bank.ctx;
    if (!ctx || bank.muted) return;
    const t0 = ctx.currentTime + when;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t0);
  }

  bank.kick = (power = 1) => {
    bank.ensure();
    tone(140, 0.09, 'sine', 0.5 * power, 0, 60);
    noiseBurst(0.05, 0.25 * power, 900);
  };

  bank.pass = () => {
    bank.ensure();
    tone(220, 0.06, 'triangle', 0.22, 0, 140);
  };

  bank.bounce = () => {
    bank.ensure();
    tone(90, 0.05, 'sine', 0.18, 0, 55);
  };

  bank.whistle = (blasts = 1) => {
    bank.ensure();
    for (let i = 0; i < blasts; i++) {
      tone(2350, 0.28, 'square', 0.12, i * 0.36);
      tone(2480, 0.28, 'square', 0.07, i * 0.36);
    }
  };

  bank.cheer = () => {
    bank.ensure();
    bank.cheerLevel = 1;
    noiseBurst(1.6, 0.5, 700);
    noiseBurst(1.2, 0.35, 1400, 0.1);
    tone(523, 0.5, 'triangle', 0.08, 0, 784);
  };

  bank.uiClick = () => {
    bank.ensure();
    tone(660, 0.05, 'triangle', 0.18);
  };

  return bank;
}
