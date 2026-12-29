/**
 * Lightweight Web Audio API Synthesizer
 * Provides procedural audio feedback for collisions, pole toggles, ion focusing, and warnings.
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _ensureCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', gainVal = 0.12, slideTo = null) {
    if (this.muted) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + duration);
    }

    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playPoleToggle(active) {
    this._tone(active ? 520 : 320, 0.08, 'triangle', 0.08, active ? 740 : 220);
  }

  playIonFocus() {
    this._tone(660, 0.14, 'sine', 0.1, 990);
  }

  playCollision() {
    this._tone(130, 0.24, 'sawtooth', 0.16, 42);
  }

  playWarning() {
    this._tone(440, 0.1, 'square', 0.05, 380);
  }
}

export const soundFX = new SoundFX();
