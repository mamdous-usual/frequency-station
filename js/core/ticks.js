/** "Nice" tick generation for dial scales and linear axes. */

export function niceStep(rawStep) {
  const exp = Math.floor(Math.log10(rawStep));
  const base = 10 ** exp;
  const m = rawStep / base;
  const nice = m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10;
  return nice * base;
}

const round = (v) => Math.round(v * 1000) / 1000 + 0; // + 0 turns -0 into 0

/**
 * Major and minor ticks between min and max (inclusive), aiming for roughly
 * `target` major ticks. Minor ticks never coincide with major ones.
 */
export function niceTicks(min, max, target = 6) {
  const span = max - min;
  if (!(span > 0)) return { majorStep: 0, minorStep: 0, major: [], minor: [] };
  const majorStep = niceStep(span / Math.max(1, target));
  const lead = Math.round(majorStep / 10 ** Math.floor(Math.log10(majorStep)));
  const minorStep = majorStep / (lead === 2 ? 4 : 5);
  const major = [];
  const minor = [];
  const eps = majorStep * 1e-9;
  for (let k = Math.ceil((min - eps) / minorStep); k * minorStep <= max + eps; k++) {
    const v = round(k * minorStep);
    const isMajor = Math.abs(v / majorStep - Math.round(v / majorStep)) < 1e-6;
    (isMajor ? major : minor).push(v);
  }
  return { majorStep, minorStep, major, minor };
}
