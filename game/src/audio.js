// Tiny synth sound effects (Web Audio, no files): a blip for planting, a soft
// noise burst for watering, a two-note chime for harvest, a coin ping for sales
// and a low thud for the night. The context is created on the first user gesture,
// so browsers never block it; everything is a no-op until then.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, duration, type, volume, when) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      const start = ctx.currentTime + (when || 0);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(duration, volume, when) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const length = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(ctx.currentTime + (when || 0));
    } catch {
      // See tone(): sound never breaks the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    plant() {
      tone(520, 0.09, 'sine', 0.16, 0);
      tone(780, 0.1, 'sine', 0.12, 0.06);
    },
    water() {
      noise(0.28, 0.2, 0);
      tone(300, 0.2, 'sine', 0.05, 0.05);
    },
    harvest() {
      tone(660, 0.1, 'triangle', 0.18, 0);
      tone(880, 0.16, 'triangle', 0.18, 0.09);
    },
    coin() {
      tone(1320, 0.08, 'square', 0.07, 0);
      tone(1760, 0.14, 'square', 0.07, 0.07);
    },
    hoe() {
      noise(0.12, 0.16, 0);
      tone(220, 0.08, 'sine', 0.1, 0);
    },
    night() {
      tone(196, 0.5, 'sine', 0.1, 0);
      tone(147, 0.6, 'sine', 0.08, 0.15);
    },
    error() {
      tone(160, 0.14, 'square', 0.08, 0);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
