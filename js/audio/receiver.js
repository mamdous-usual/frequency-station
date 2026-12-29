/**
 * Simulated receiver audio: synthetic station tones plus hiss, balanced by
 * the signal model. Everything here is generated in the browser. No real
 * radio signal is received or demodulated.
 */

import { eventsBetween } from '../core/programs.js';

const LOOKAHEAD = 0.45; // seconds scheduled ahead
const TICK_MS = 100;

export class ReceiverAudio {
  constructor(engine) {
    this.engine = engine;
    this.running = false;
    this.voices = [];
    this.timer = null;
    this.band = null;
    this.stations = [];
  }

  /** (Re)build voices for a band. Safe to call repeatedly. */
  async start(band, stations) {
    const ctx = await this.engine.ensure();
    if (this.running) this.#teardownVoices();
    this.running = true;
    this.band = band;
    this.stations = stations;
    this.t0 = ctx.currentTime + 0.05;

    // Everything passes through band-limiting filters (AM audio is narrower than FM).
    this.mix = ctx.createGain();
    this.lp1 = ctx.createBiquadFilter();
    this.lp2 = ctx.createBiquadFilter(); // cascaded for a steeper roll-off
    for (const f of [this.lp1, this.lp2]) { f.type = 'lowpass'; f.Q.value = 0.707; }
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.mix.connect(this.lp1).connect(this.lp2).connect(this.out);
    this.out.connect(this.engine.analysisBus);
    this.out.connect(this.engine.audibleBus);
    this.#setCutoff(band.audioBandwidthHz, true);

    // Hiss: looped white noise, shaped by the signal model.
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = noiseBuf;
    this.noise.loop = true;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    this.noise.connect(this.noiseGain).connect(this.mix);
    this.noise.start();

    this.voices = stations.map((station) => {
      const osc = ctx.createOscillator();
      osc.type = station.program.wave || 'sine';
      osc.frequency.value = 440;
      const env = ctx.createGain();   // note envelope
      env.gain.value = 0;
      const level = ctx.createGain(); // signal-model weight
      level.gain.value = 0;
      osc.connect(env).connect(level).connect(this.mix);
      osc.start();
      return { station, osc, env, level, scheduledTo: 0 };
    });

    this.out.gain.setTargetAtTime(1, ctx.currentTime, 0.03); // fade in
    this.timer = setInterval(() => this.#schedule(), TICK_MS);
    this.#schedule();
  }

  #setCutoff(hz, immediate = false) {
    const ctx = this.engine.ctx;
    for (const f of [this.lp1, this.lp2]) {
      if (immediate) f.frequency.setValueAtTime(hz, ctx.currentTime);
      else f.frequency.setTargetAtTime(hz, ctx.currentTime, 0.05);
    }
  }

  /** Apply the latest reception result (call every frame; ramps avoid clicks). */
  update(rx) {
    if (!this.running) return;
    const now = this.engine.ctx.currentTime;
    this.voices.forEach((v, i) => v.level.gain.setTargetAtTime((rx.weights[i] ?? 0) * 0.55, now, 0.04));
    this.noiseGain.gain.setTargetAtTime(rx.noise * 0.22, now, 0.04);
  }

  #schedule() {
    const ctx = this.engine.ctx;
    if (!ctx || !this.running) return;
    const progNow = ctx.currentTime - this.t0;
    const to = progNow + LOOKAHEAD;
    for (const v of this.voices) {
      const from = Math.max(v.scheduledTo, progNow - 0.02);
      for (const e of eventsBetween(v.station.program, from, to)) {
        const at = this.t0 + e.start;
        if (at < ctx.currentTime) continue;
        const attack = 0.012;
        const release = Math.min(0.03, e.dur / 3);
        v.osc.frequency.setValueAtTime(e.freq, at);
        v.env.gain.setValueAtTime(0, at);
        v.env.gain.linearRampToValueAtTime(1, at + attack);
        v.env.gain.setValueAtTime(1, at + e.dur - release);
        v.env.gain.linearRampToValueAtTime(0, at + e.dur);
      }
      v.scheduledTo = to;
    }
  }

  /** Change bands: rebuild the voices for the new band's stations. */
  async retune(band, stations) {
    if (!this.running) return;
    await this.start(band, stations);
  }

  #teardownVoices() {
    clearInterval(this.timer);
    this.timer = null;
    const nodes = [this.noise, ...this.voices.map((v) => v.osc)];
    for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } }
    for (const n of [this.noise, this.noiseGain, this.mix, this.lp1, this.lp2, this.out,
      ...this.voices.flatMap((v) => [v.osc, v.env, v.level])]) {
      try { n.disconnect(); } catch { /* ignore */ }
    }
    this.voices = [];
  }

  /** Fade out, then stop and disconnect every node. */
  stop() {
    if (!this.running) return;
    this.running = false;
    const ctx = this.engine.ctx;
    const out = this.out;
    if (ctx && ctx.state !== 'closed') out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    clearInterval(this.timer);
    const voices = this.voices;
    const nodes = [this.noise, this.noiseGain, this.mix, this.lp1, this.lp2, out,
      ...voices.flatMap((v) => [v.osc, v.env, v.level])];
    const toStop = [this.noise, ...voices.map((v) => v.osc)];
    this.voices = [];
    setTimeout(() => {
      for (const n of toStop) { try { n.stop(); } catch { /* ignore */ } }
      for (const n of nodes) { try { n.disconnect(); } catch { /* ignore */ } }
    }, 120);
  }
}
