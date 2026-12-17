/**
 * Procedural Web Audio API SFX manager (works offline with zero external audio assets).
 */
export class SoundManager {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.12, type = "sine", gainVal = 0.12, slideTo = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    }
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  jump() { this.playTone(260, 0.14, "triangle", 0.12, 480); }
  plate() { this.playTone(520, 0.09, "square", 0.07, 680); }
  freeze() { this.playTone(720, 0.22, "sine", 0.12, 320); }
  rewind() { this.playTone(380, 0.08, "sawtooth", 0.05, 290); }
  echo() { this.playTone(440, 0.18, "sine", 0.10, 880); }
  hurt() { this.playTone(180, 0.25, "sawtooth", 0.14, 70); }
  win() {
    this.playTone(523, 0.12, "triangle", 0.12);
    setTimeout(() => this.playTone(659, 0.12, "triangle", 0.12), 110);
    setTimeout(() => this.playTone(784, 0.24, "triangle", 0.14), 220);
  }
}
