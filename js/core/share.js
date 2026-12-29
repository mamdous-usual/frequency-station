/**
 * Encode and decode shareable state in the URL hash, e.g. #m=r&b=fm&f=95700000.
 * Decoding validates everything; unknown or out-of-range values are dropped.
 */

import { BANDS, getBand, bandForFrequency } from './bands.js';
import { clampToBand } from './tuning.js';

export function encodeState({ mode, bandId, hz }) {
  const p = new URLSearchParams();
  p.set('m', mode === 'analyzer' ? 'a' : 'r');
  if (mode !== 'analyzer') {
    if (bandId) p.set('b', bandId);
    if (Number.isFinite(hz)) p.set('f', String(Math.round(hz)));
  }
  return p.toString();
}

/** Returns {mode, bandId?, hz?}. Always returns a usable object. */
export function decodeState(text, bands = BANDS) {
  const p = new URLSearchParams(String(text || '').replace(/^[#?]/, ''));
  const out = { mode: p.get('m') === 'a' ? 'analyzer' : 'receiver' };
  if (out.mode === 'analyzer') return out;

  let band = getBand(p.get('b'));
  const raw = p.get('f');
  const hz = raw !== null && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!band && Number.isFinite(hz)) band = bandForFrequency(hz);
  if (band && !bands.includes(band)) band = undefined;
  if (band) {
    out.bandId = band.id;
    if (Number.isFinite(hz)) out.hz = clampToBand(hz, band);
  }
  return out;
}
