/**
 * Simulated signal model.
 *
 * This is a teaching model, not a propagation simulation: each fictional
 * station has a bell-shaped response around its frequency. The width scales
 * with the band's channel width, so FM (200 kHz channels) is "broader" than
 * shortwave AM (5 kHz). AM stations are summed like real overlapping AM
 * signals; FM bands apply a simple "capture effect", where the stronger of
 * two overlapping signals suppresses the weaker.
 */

import { clamp } from './tuning.js';

/** Slow deterministic fading, 1 = no fade. */
export function fadeFactor(t, station) {
  if (!station.fading) return 1;
  const phase = (2 * Math.PI * t) / (station.fadePeriod || 9) + (station.fadePhase || 0);
  return 1 - station.fading * (0.5 - 0.5 * Math.sin(phase));
}

/** Strength (0..1) of one station at a tuned frequency. */
export function stationStrength(freqHz, station, band, t = 0) {
  const sigma = band.channelHz * 0.35;
  const d = freqHz - station.hz;
  return station.power * Math.exp(-0.5 * (d / sigma) ** 2) * fadeFactor(t, station);
}

/** Background noise level (0..1) for the strongest signal. */
export function noiseLevel(strength, modulation) {
  const s = clamp(strength, 0, 1);
  if (modulation === 'AM') return clamp(0.92 * (1 - s) ** 1.2 + 0.03, 0, 1);
  // FM "quieting": noisy below a threshold, then drops away sharply.
  return clamp(1 / (1 + (s / 0.25) ** 3), 0, 1) * 0.97 + 0.01;
}

export function describeStrength(strength) {
  if (strength < 0.05) return 'No signal';
  if (strength < 0.3) return 'Weak';
  if (strength < 0.6) return 'Fair';
  if (strength < 0.85) return 'Good';
  return 'Strong';
}

/**
 * Evaluate reception at a tuned frequency.
 * Returns the strongest station, per-station audio weights, and noise level.
 */
export function receive(freqHz, stations, band, t = 0) {
  const contribs = stations.map((station) => ({ station, strength: stationStrength(freqHz, station, band, t) }));
  let top = null;
  for (const c of contribs) if (!top || c.strength > top.strength) top = c;
  const max = top ? top.strength : 0;
  const capture = band.modulation !== 'AM';
  const weights = contribs.map((c) => {
    if (!capture) return c.strength;
    if (c === top) return c.strength;
    return c.strength * clamp(1 - (max - c.strength) / 0.25, 0, 1);
  });
  return {
    strength: max,
    station: top && max >= 0.05 ? top.station : null,
    offsetHz: top ? freqHz - top.station.hz : 0,
    contribs,
    weights,
    noise: noiseLevel(max, band.modulation),
    quality: describeStrength(max),
  };
}

/**
 * Map strength (0..1) onto S-meter style units. S9 sits at 75% of the scale,
 * then each extra 10 dB "over S9" occupies a further 6.25%.
 * These are simulated units, not calibrated measurements.
 */
export function strengthToSMeter(strength) {
  const s = clamp(strength, 0, 1);
  if (s <= 0.75) {
    const units = (s / 0.75) * 9;
    return { units, overDb: 0, label: `S${Math.round(units)}` };
  }
  const overDb = ((s - 0.75) / 0.25) * 40;
  return { units: 9, overDb, label: `S9+${Math.round(overDb)}` };
}

// Small deterministic PRNG so the simulated noise floor is reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simulated RF spectrum across a band: `points` values in 0..1 made of a
 * seeded noise floor plus each station's response. This is computed from the
 * model; no real radio signal is measured.
 */
export function rfSpectrum(band, stations, points, t = 0, seed = 7) {
  const rand = mulberry32(seed);
  const out = new Float32Array(points);
  const span = band.maxHz - band.minHz;
  for (let i = 0; i < points; i++) {
    const hz = band.minHz + (span * i) / (points - 1);
    let level = 0.03 + rand() * 0.07;
    for (const st of stations) level = Math.max(level, stationStrength(hz, st, band, t));
    out[i] = clamp(level, 0, 1);
  }
  return out;
}
