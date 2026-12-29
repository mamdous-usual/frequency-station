/**
 * Amplitude and frequency modulation, as textbook formulas.
 *
 * The on-screen demonstration is conceptual: real carriers oscillate
 * millions of times per second, so the demo draws a much slower carrier.
 */

const TAU = 2 * Math.PI;

/** Message (audio) signal: a single tone. */
export function messageSample(t, messageHz) {
  return Math.cos(TAU * messageHz * t);
}

/**
 * AM: s(t) = (1 + m·cos(2π·fm·t)) · cos(2π·fc·t)
 * `depth` (m) is the modulation index; m > 1 is overmodulation.
 */
export function amSample(t, { carrierHz, messageHz, depth }) {
  return (1 + depth * messageSample(t, messageHz)) * Math.cos(TAU * carrierHz * t);
}

/** The AM envelope: the slowly varying outline that carries the audio. */
export function amEnvelope(t, { messageHz, depth }) {
  return 1 + depth * messageSample(t, messageHz);
}

/**
 * FM: s(t) = cos(2π·fc·t + β·sin(2π·fm·t)),  β = Δf / fm
 * The amplitude stays constant; the audio moves the instantaneous frequency.
 */
export function fmSample(t, { carrierHz, messageHz, deviationHz }) {
  const beta = deviationHz / messageHz;
  return Math.cos(TAU * carrierHz * t + beta * Math.sin(TAU * messageHz * t));
}

/** Instantaneous FM frequency: fc + Δf·cos(2π·fm·t). */
export function fmInstantaneousHz(t, { carrierHz, messageHz, deviationHz }) {
  return carrierHz + deviationHz * messageSample(t, messageHz);
}

/** An AM signal occupies about 2 × the highest audio frequency. */
export function amBandwidthHz(maxAudioHz) {
  return 2 * maxAudioHz;
}

/** Carson's rule: FM bandwidth ≈ 2·(Δf + fm). */
export function carsonBandwidthHz(deviationHz, maxAudioHz) {
  return 2 * (deviationHz + maxAudioHz);
}
