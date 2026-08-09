// Tactical Audio Engine — synthetic Web Audio, zero assets.
// One shared AudioContext, lazily created on first user interaction.
class TacticalAudioEngine {
  constructor() {
    this.enabled = localStorage.getItem("fenix_sound") !== "off";
    this.ctx = null;
    this.ambientSource = null;
    this.ambientGain = null;
  }

  _ensureCtx() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      this.ctx = new AC();
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = on;
    localStorage.setItem("fenix_sound", on ? "on" : "off");
    if (!on) this.stopAmbientLoop();
    else this._ensureCtx();
  }

  startAmbientLoop() {
    if (!this.enabled || this.ambientSource) return;
    try {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});

      const t = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.03, t);
      gain.connect(ctx.destination);

      const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const time = i / ctx.sampleRate;
        const env = (Math.sin((time / 3) * Math.PI * 2) * 0.5 + 0.5) * 0.6;
        const note1 = Math.sin(2 * Math.PI * 220 * time) * 0.45;
        const note2 = Math.sin(2 * Math.PI * 330 * time) * 0.23;
        const note3 = Math.sin(2 * Math.PI * 110 * time) * 0.18;
        data[i] = (note1 + note2 + note3) * env;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      source.start(t);

      this.ambientGain = gain;
      this.ambientSource = source;
    } catch (_) {}
  }

  stopAmbientLoop() {
    if (this.ambientSource) {
      try { this.ambientSource.stop(); this.ambientSource.disconnect(); } catch (_) {}
      this.ambientSource = null;
    }
    if (this.ambientGain) {
      try { this.ambientGain.disconnect(); } catch (_) {}
      this.ambientGain = null;
    }
  }

  playClick() {
    if (!this.enabled) return;
    try {
      const ctx = this._ensureCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(760, t);
      osc.frequency.exponentialRampToValueAtTime(380, t + 0.09);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    } catch (_) {}
  }

  playHover() {
    if (!this.enabled) return;
    try {
      const ctx = this._ensureCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1180, t);
      gain.gain.setValueAtTime(0.025, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    } catch (_) {}
  }

  playFlip() {
    if (!this.enabled) return;
    try {
      const ctx = this._ensureCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.linearRampToValueAtTime(710, t + 0.18);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    } catch (_) {}
  }

  playBoost() {
    if (!this.enabled) return;
    try {
      const ctx = this._ensureCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(480, t);
      filter.frequency.exponentialRampToValueAtTime(2200, t + 0.9);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(900, t + 0.9);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.15);
    } catch (_) {}
  }

  // Epic award chime for high-tier medals.
  playAward() {
    if (!this.enabled) return;
    try {
      const ctx = this._ensureCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(960, t + 0.4);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.62);
    } catch (_) {}
  }

  playError() {
    if (!this.enabled) return;
    try {
      const ctx = this._ensureCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.setValueAtTime(110, t + 0.14);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    } catch (_) {}
  }

  // Synthetic fallback for the tier audio placeholders (Tier 0-7).
  playTier(n) {
    if (!this.enabled) return;
    try {
      const ctx = this._ensureCtx();
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (n === 0) {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(420, t);
        osc.frequency.exponentialRampToValueAtTime(120, t + 0.28);
      } else {
        const base = [0, 300, 360, 440, 520, 600, 700, 860][n] || 440;
        osc.type = n >= 5 ? "square" : "triangle";
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * (n >= 4 ? 1.9 : 1.3), t + 0.22);
      }
      const dur = n >= 5 ? 0.6 : 0.32;
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (_) {}
  }
}

const audio = new TacticalAudioEngine();
export default audio;
