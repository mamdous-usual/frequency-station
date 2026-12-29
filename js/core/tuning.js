/**
 * Dial position <-> frequency mapping and stepping rules.
 * Frequencies are whole Hz; the dial position is 0..1 across a band.
 */

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function clampToBand(hz, band) {
  return clamp(Math.round(hz), band.minHz, band.maxHz);
}

/** Regular step = the band's channel raster. Fine = 1/10 of that. Coarse = 10x. */
export function stepSizeHz(band, size = 'step') {
  if (size === 'fine') return Math.max(1, Math.round(band.stepHz / 10));
  if (size === 'coarse') return band.stepHz * 10;
  return band.stepHz;
}

export function positionToFrequency(pos, band) {
  const p = clamp(pos, 0, 1);
  return Math.round(band.minHz + p * (band.maxHz - band.minHz));
}

export function frequencyToPosition(hz, band) {
  return clamp((hz - band.minHz) / (band.maxHz - band.minHz), 0, 1);
}

/** Snap to the nearest point on the raster that starts at the band's lower edge. */
export function snapToRaster(hz, band, size = 'step') {
  const s = stepSizeHz(band, size);
  const n = Math.round((hz - band.minHz) / s);
  return clampToBand(band.minHz + n * s, band);
}

/**
 * Move to the next raster point strictly above (dir > 0) or below (dir < 0)
 * the current frequency, so repeated presses always make progress even if the
 * dial was left between raster points.
 */
export function stepFrequency(hz, band, dir, size = 'step') {
  const regular = stepSizeHz(band, 'step');
  const s = size === 'fine' ? stepSizeHz(band, 'fine') : regular;
  const rel = (hz - band.minHz) / s;
  const n = dir > 0 ? Math.floor(rel + 1e-9) + 1 : Math.ceil(rel - 1e-9) - 1;
  let next = band.minHz + n * s;
  // Coarse = ten regular steps in total (the first lands on the raster).
  if (size === 'coarse') next += Math.sign(dir) * 9 * regular;
  return clampToBand(next, band);
}
