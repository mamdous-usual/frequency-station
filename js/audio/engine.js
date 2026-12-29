/**
 * Shared Web Audio graph.
 *
 *   sources ──► analysisBus ──► analyser            (never reaches the speakers)
 *   sources ──► audibleBus ──► master ──► limiter ──► destination
 *
 * Anything that may be heard connects to BOTH buses. The microphone connects
 * to the analysis bus ONLY, so it can never be played back (no feedback, and
 * nothing is monitored). The AudioContext is created lazily, and only from a
 * user gesture, to respect browser autoplay rules.
 */

export const MAX_MASTER_GAIN = 0.6; // hard ceiling on loudness
export const DEFAULT_VOLUME = 0.3;  // conservative start (0..1 slider)

export function audioSupported() {
  return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.volume = DEFAULT_VOLUME;
    this.monitoring = true;
  }

  /** Create (once) and resume the context. Call from a click/key handler. */
  async ensure() {
    if (!audioSupported()) throw new Error('Web Audio is not supported in this browser.');
    if (!this.ctx || this.ctx.state === 'closed') this.#build();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return this.ctx;
  }

  #build() {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 4096;
    this.analyser.smoothingTimeConstant = 0.75;
    this.analyser.minDecibels = -100;
    this.analyser.maxDecibels = -20;

    this.analysisBus = ctx.createGain();
    this.analysisBus.connect(this.analyser);

    this.audibleBus = ctx.createGain();
    this.master = ctx.createGain();
    this.limiter = ctx.createDynamicsCompressor(); // safety net against loud peaks
    this.limiter.threshold.value = -12;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.15;
    this.audibleBus.connect(this.master);
    this.master.connect(this.limiter);
    this.limiter.connect(ctx.destination);
    this.#applyGain(true);
  }

  get sampleRate() { return this.ctx ? this.ctx.sampleRate : 48000; }
  get fftSize() { return this.analyser ? this.analyser.fftSize : 4096; }
  get running() { return !!this.ctx && this.ctx.state === 'running'; }

  /** Volume is 0..1 on the slider; the real gain can never exceed MAX_MASTER_GAIN. */
  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    this.#applyGain();
  }

  /** Whether generated audio is sent to the speakers (the microphone never is). */
  setMonitoring(on) {
    this.monitoring = !!on;
    this.#applyGain();
  }

  #applyGain(immediate = false) {
    if (!this.master || !this.ctx) return;
    const target = this.monitoring ? this.volume * MAX_MASTER_GAIN : 0;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    if (immediate) this.master.gain.setValueAtTime(target, now);
    else this.master.gain.setTargetAtTime(target, now, 0.02); // ramp: no clicks
  }

  /** Release the context completely (used when leaving the page). */
  async close() {
    if (this.ctx && this.ctx.state !== 'closed') {
      try { await this.ctx.close(); } catch { /* already closing */ }
    }
    this.ctx = null;
    this.master = null;
    this.analyser = null;
    this.analysisBus = null;
    this.audibleBus = null;
  }

  /** Pause the clock when nothing is playing, so the tab uses no audio CPU. */
  async idle() {
    if (this.ctx && this.ctx.state === 'running') {
      try { await this.ctx.suspend(); } catch { /* ignore */ }
    }
  }
}
