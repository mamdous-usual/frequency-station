/**
 * Frequency units, formatting, parsing and wavelength helpers.
 * Pure functions only (no DOM) so they can be unit-tested in Node.
 */

export const SPEED_OF_LIGHT = 299_792_458; // m/s, exact by definition

const FACTORS = { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9 };
export const UNIT_ORDER = ['Hz', 'kHz', 'MHz', 'GHz'];

export function unitFactor(unit) {
  if (!(unit in FACTORS)) throw new RangeError(`Unknown frequency unit: ${unit}`);
  return FACTORS[unit];
}

/** Pick the most natural unit for a frequency (1 kHz ≤ x < 1 MHz → kHz, etc.). */
export function autoUnit(hz) {
  const a = Math.abs(hz);
  if (a >= 1e9) return 'GHz';
  if (a >= 1e6) return 'MHz';
  if (a >= 1e3) return 'kHz';
  return 'Hz';
}

/**
 * Format a number of Hz as {text, unit}.
 * `decimals` is the maximum precision; trailing zeros are trimmed
 * down to `minDecimals` (so 98.30 → "98.3" and 6.0050 → "6.005").
 */
export function splitFrequency(hz, { unit = autoUnit(hz), decimals = 3, minDecimals = decimals } = {}) {
  const value = hz / unitFactor(unit);
  let text = value.toFixed(decimals);
  if (minDecimals < decimals && text.includes('.')) {
    let [whole, frac] = text.split('.');
    while (frac.length > minDecimals && frac.endsWith('0')) frac = frac.slice(0, -1);
    text = frac.length ? `${whole}.${frac}` : whole;
  }
  return { text, unit };
}

export function formatFrequency(hz, options) {
  const { text, unit } = splitFrequency(hz, options);
  return `${text} ${unit}`;
}

const NUMBER_RE = /^(\d+(?:\.\d*)?|\.\d+)\s*(ghz|mhz|khz|hz|g|m|k)?$/i;
const SUFFIX = { g: 'GHz', m: 'MHz', k: 'kHz', ghz: 'GHz', mhz: 'MHz', khz: 'kHz', hz: 'Hz' };

/**
 * Parse user text such as "98.3", "1010 kHz", "7.1m", "1,010 khz".
 * A number without a unit uses `defaultUnit`. Returns whole Hz, or null
 * if the text is not a positive, finite frequency. Never guesses.
 */
export function parseFrequency(input, defaultUnit = 'MHz') {
  if (typeof input !== 'string') return null;
  let s = input.trim().replace(/_/g, '');
  if (s.includes(',')) {
    // Accept commas only as thousands separators (1,010).
    if (!/^\d{1,3}(,\d{3})+(\.\d*)?(\s*[a-z]+)?$/i.test(s)) return null;
    s = s.replace(/,/g, '');
  }
  const m = NUMBER_RE.exec(s);
  if (!m) return null;
  const unit = m[2] ? SUFFIX[m[2].toLowerCase()] : defaultUnit;
  const hz = Math.round(parseFloat(m[1]) * unitFactor(unit));
  return Number.isFinite(hz) && hz > 0 ? hz : null;
}

/** λ = c / f, in metres. */
export function wavelengthMeters(hz) {
  if (!(hz > 0)) return Infinity;
  return SPEED_OF_LIGHT / hz;
}

export function formatWavelength(meters) {
  if (!Number.isFinite(meters)) return '—';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  if (meters >= 100) return `${meters.toFixed(0)} m`;
  if (meters >= 1) return `${meters.toFixed(2)} m`;
  return `${(meters * 100).toFixed(1)} cm`;
}

/** Period T = 1 / f, in seconds. */
export function periodSeconds(hz) {
  return hz > 0 ? 1 / hz : Infinity;
}
