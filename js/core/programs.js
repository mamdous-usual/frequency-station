/**
 * Synthetic "programme material" for simulated stations.
 *
 * A programme is a short, looping pattern of tones. It is described as pure
 * data so the schedule can be computed (and tested) without any audio
 * hardware. Nothing here is a recording of a real broadcast.
 */

export function midiToFreq(m) {
  return 440 * 2 ** ((m - 69) / 12);
}

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..',
  J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...',
  8: '---..', 9: '----.',
};

/**
 * Morse timeline: dot = 1 unit, dash = 3, gap inside a letter = 1,
 * gap between letters = 3, and a 7-unit pause before the message repeats.
 * Unsupported characters are skipped.
 */
export function morseEvents(text, unit, freq) {
  const letters = [...String(text).toUpperCase()].filter((c) => MORSE[c]);
  const events = [];
  let cursor = 0;
  letters.forEach((ch, li) => {
    const symbols = [...MORSE[ch]];
    symbols.forEach((sym, si) => {
      const dur = sym === '.' ? 1 : 3;
      events.push({ start: cursor * unit, dur: dur * unit, freq });
      cursor += dur;
      if (si < symbols.length - 1) cursor += 1;
    });
    if (li < letters.length - 1) cursor += 3;
  });
  return { period: (cursor + 7) * unit, events };
}

/**
 * Expand a programme into one loop: {period, events: [{start, dur, freq}]}.
 * Times are seconds from the start of the loop.
 */
export function periodicProgram(program) {
  switch (program.type) {
    case 'melody': {
      const { notes, step, gate = 0.85 } = program;
      const events = [];
      notes.forEach((n, i) => {
        if (n !== null) events.push({ start: i * step, dur: step * gate, freq: midiToFreq(n) });
      });
      return { period: notes.length * step, events };
    }
    case 'morse':
      return morseEvents(program.text, program.unit ?? 0.12, program.freq ?? 1020);
    case 'pips':
      return {
        period: program.interval ?? 1,
        events: [{ start: 0, dur: program.dur ?? 0.1, freq: program.freq ?? 1000 }],
      };
    default:
      throw new RangeError(`Unknown programme type: ${program.type}`);
  }
}

const cache = new WeakMap();
function loopFor(program) {
  let loop = cache.get(program);
  if (!loop) {
    loop = periodicProgram(program);
    cache.set(program, loop);
  }
  return loop;
}

/**
 * Events whose start time lies in the half-open interval [t0, t1).
 * Consecutive calls with adjoining intervals never repeat or drop an event.
 */
export function eventsBetween(program, t0, t1) {
  const { period, events } = loopFor(program);
  const out = [];
  if (!(t1 > t0) || !(period > 0)) return out;
  const first = Math.floor(t0 / period);
  const last = Math.floor(t1 / period);
  for (let k = first; k <= last; k++) {
    for (const e of events) {
      const start = k * period + e.start;
      if (start >= t0 && start < t1) out.push({ ...e, start });
    }
  }
  return out;
}
