/**
 * Helpers for working with AnalyserNode FFT data: bin <-> frequency
 * conversion, decibel scaling, axis ticks, peak finding and note names.
 */

import { clamp } from './tuning.js';
import { niceTicks } from './ticks.js';

export const MIN_DB = -100;
export const MAX_DB = -20;

export const binFrequency = (bin, sampleRate, fftSize) => (bin * sampleRate) / fftSize;
export const frequencyBin = (freq, sampleRate, fftSize) => (freq * fftSize) / sampleRate;

/** Map decibels onto 0..1 for drawing. Non-finite values (silence) map to 0. */
export function dbToUnit(db, minDb = MIN_DB, maxDb = MAX_DB) {
  if (!Number.isFinite(db)) return 0;
  return clamp((db - minDb) / (maxDb - minDb), 0, 1);
}

/** Frequency -> 0..1 position along an axis (logarithmic or linear). */
export function freqToUnit(f, fMin, fMax, log = true) {
  if (log) {
    const lo = Math.log(fMin);
    return clamp((Math.log(Math.max(f, fMin)) - lo) / (Math.log(fMax) - lo), 0, 1);
  }
  return clamp((f - fMin) / (fMax - fMin), 0, 1);
}

export function unitToFreq(u, fMin, fMax, log = true) {
  const p = clamp(u, 0, 1);
  return log ? Math.exp(Math.log(fMin) + p * (Math.log(fMax) - Math.log(fMin))) : fMin + p * (fMax - fMin);
}

/** Compact axis label: 20, 500, 1k, 2.5k, 20k. */
export function formatAxisHz(f) {
  if (f >= 1000) {
    const k = f / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(f));
}

const LOG_TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];

/** Tick positions (Hz) for the audio spectrum axis. */
export function audioTicks(fMin, fMax, log = true) {
  if (log) return LOG_TICKS.filter((f) => f >= fMin && f <= fMax);
  return niceTicks(fMin, fMax, 5).major.filter((f) => f >= fMin && f <= fMax);
}

/**
 * Find the strongest peak in a dB spectrum and refine it with parabolic
 * interpolation across the three bins around the maximum.
 * Returns {freq, db, bin} or null if nothing rises above `floorDb`.
 */
export function peakFromDb(db, sampleRate, fftSize, { minHz = 20, maxHz = Infinity, floorDb = -90 } = {}) {
  const lo = Math.max(1, Math.ceil(frequencyBin(minHz, sampleRate, fftSize)));
  const hi = Math.min(db.length - 2, Math.floor(frequencyBin(maxHz, sampleRate, fftSize)));
  let k = -1;
  let best = -Infinity;
  for (let i = lo; i <= hi; i++) {
    if (db[i] > best) {
      best = db[i];
      k = i;
    }
  }
  if (k < 0 || !(best > floorDb)) return null;
  const a = db[k - 1];
  const b = db[k];
  const c = db[k + 1];
  const denom = a - 2 * b + c;
  const p = denom !== 0 && Number.isFinite(denom) ? clamp((0.5 * (a - c)) / denom, -0.5, 0.5) : 0;
  return {
    freq: binFrequency(k + p, sampleRate, fftSize),
    db: b - 0.25 * (a - c) * p,
    bin: k,
  };
}

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** Nearest equal-tempered note (A4 = 440 Hz) and the offset in cents. */
export function noteFromFrequency(f) {
  if (!(f > 0) || !Number.isFinite(f)) return null;
  const exact = 12 * Math.log2(f / 440) + 69;
  const midi = Math.round(exact);
  return {
    midi,
    name: `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`,
    cents: Math.round((exact - midi) * 100),
  };
}

/** RMS level of float samples in dBFS (full-scale sine ≈ -3 dBFS). Silence → -120. */
export function rmsDbfs(samples) {
  if (!samples.length) return -120;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  return rms > 1e-6 ? 20 * Math.log10(rms) : -120;
}

/** Map dBFS (-60..0) onto 0..1 for the level meter. */
export function dbfsToMeter(db) {
  return clamp((db + 60) / 60, 0, 1);
}
