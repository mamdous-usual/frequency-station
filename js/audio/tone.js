/**
 * Generated test tone for the analyzer: one or two oscillators or white noise.
 * Level is capped, and every start/stop/parameter change is ramped.
 */

export const MAX_TONE_LEVEL = 0.8;

export class ToneSource {
  constructor(engine) {
    this.engine = engine;
    this.running = false;
    this.settings = { wave: 'sine', freqA: 440, secondTone: false, freqB: 660, level: 0.5 };
  }

  configure(partial) {
    Object.assign(this.settings, partial);
    this.settings.level = Math.min(MAX_TONE_LEVEL, Math.max(0, this.settings.level));
    if (this.running) this.#apply();
  }

  async start() {
    const ctx = await this.engine.ensure();
    if (this.running) return;
    this.running = true;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(this.engine.analysisBus);
    this.out.connect(this.engine.audibleBus);

    this.oscA = ctx.createOscillator();
    this.gainA = ctx.createGain();
    this.oscB = ctx.createOscillator();
    this.gainB = ctx.createGain();
    for (const [o, g] of [[this.oscA, this.gainA], [this.oscB, this.gainB]]) {
      g.gain.value = 0;
      o.connect(g).connect(this.out);
      o.start();
    }

    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = buf;
    this.noise.loop = true;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    this.noise.connect(this.noiseGain).connect(this.out);
    this.noise.start();

    this.#apply();
    this.out.gain.setTargetAtTime(1, ctx.currentTime, 0.02);
  }

  #apply() {
    const ctx = this.engine.ctx;
    const { wave, freqA, secondTone, freqB, level } = this.settings;
    const now = ctx.currentTime;
    const isNoise = wave === 'noise';
    const per = secondTone && !isNoise ? level / 2 : level; // keep the total level steady
    this.oscA.type = isNoise ? 'sine' : wave;
    this.oscB.type = isNoise ? 'sine' : wave;
    this.oscA.frequency.setTargetAtTime(freqA, now, 0.015);
    this.oscB.frequency.setTargetAtTime(freqB, now, 0.015);
    this.gainA.gain.setTargetAtTime(isNoise ? 0 : per * 0.6, now, 0.015);
    this.gainB.gain.setTargetAtTime(!isNoise && secondTone ? per * 0.6 : 0, now, 0.015);
    this.noiseGain.gain.setTargetAtTime(isNoise ? level * 0.35 : 0, now, 0.015);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    const ctx = this.engine.ctx;
    const { out, oscA, oscB, noise } = this;
    const nodes = [oscA, oscB, noise, this.gainA, this.gainB, this.noiseGain, out];
    if (ctx && ctx.state !== 'closed') out.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
    setTimeout(() => {
      for (const n of [oscA, oscB, noise]) { try { n.stop(); } catch { /* ignore */ } }
      for (const n of nodes) { try { n.disconnect(); } catch { /* ignore */ } }
    }, 100);
  }
}
