import test from 'node:test';
import assert from 'node:assert/strict';

import { parseFrequency, formatFrequency, splitFrequency, autoUnit, wavelengthMeters, formatWavelength } from '../js/core/units.js';
import { BANDS, getBand, bandForFrequency } from '../js/core/bands.js';
import { STATIONS, stationsForBand } from '../js/core/stations.js';
import { periodicProgram, eventsBetween, morseEvents, midiToFreq } from '../js/core/programs.js';
import { stationStrength, receive, noiseLevel, strengthToSMeter, rfSpectrum } from '../js/core/signal.js';
import { stepFrequency, snapToRaster, positionToFrequency, frequencyToPosition, stepSizeHz } from '../js/core/tuning.js';
import { niceTicks } from '../js/core/ticks.js';
import { amSample, amEnvelope, fmSample, carsonBandwidthHz, amBandwidthHz } from '../js/core/modulation.js';
import { peakFromDb, noteFromFrequency, rmsDbfs, dbToUnit, freqToUnit, unitToFreq, formatAxisHz } from '../js/core/fft.js';
import { describeMicError, micSupport } from '../js/core/micErrors.js';
import { encodeState, decodeState } from '../js/core/share.js';

// ---------- units ----------
test('parseFrequency handles units, defaults and rejects junk', () => {
  assert.equal(parseFrequency('98.3'), 98_300_000);
  assert.equal(parseFrequency('1010 kHz'), 1_010_000);
  assert.equal(parseFrequency('7.1m'), 7_100_000);
  assert.equal(parseFrequency('1,010 khz'), 1_010_000);
  assert.equal(parseFrequency('1010', 'kHz'), 1_010_000);
  assert.equal(parseFrequency('440 Hz'), 440);
  for (const bad of ['', 'abc', '-5', '0', '98,3', '1e5', '1..2', null, undefined, 5]) {
    assert.equal(parseFrequency(bad), null, `should reject ${bad}`);
  }
});

test('formatFrequency trims zeros down to minDecimals', () => {
  assert.equal(formatFrequency(98_300_000, { unit: 'MHz', decimals: 2, minDecimals: 1 }), '98.3 MHz');
  assert.equal(formatFrequency(98_310_000, { unit: 'MHz', decimals: 2, minDecimals: 1 }), '98.31 MHz');
  assert.equal(formatFrequency(6_005_000, { unit: 'MHz', decimals: 4, minDecimals: 3 }), '6.005 MHz');
  assert.equal(formatFrequency(1_010_000, { unit: 'kHz', decimals: 1, minDecimals: 0 }), '1010 kHz');
  assert.deepEqual(splitFrequency(1500), { text: '1.500', unit: 'kHz' });
  assert.equal(autoUnit(999), 'Hz');
  assert.equal(autoUnit(1_000_000), 'MHz');
});

test('wavelength = c / f', () => {
  assert.ok(Math.abs(wavelengthMeters(100e6) - 2.998) < 0.001);
  assert.equal(formatWavelength(wavelengthMeters(200e3)), '1.50 km');
  assert.equal(formatWavelength(wavelengthMeters(1e9)), '30.0 cm');
});

// ---------- bands & stations ----------
test('bands are well formed and every station sits on its band raster', () => {
  const ids = new Set();
  for (const b of BANDS) {
    assert.ok(!ids.has(b.id)); ids.add(b.id);
    assert.ok(b.minHz < b.maxHz);
    assert.ok(Number.isInteger(b.stepHz) && b.stepHz > 0);
    assert.ok(stationsForBand(b.id).length >= 2, `${b.id} needs stations`);
    for (const lm of b.landmarks) assert.ok(lm.hz >= b.minHz && lm.hz <= b.maxHz);
  }
  for (const s of STATIONS) {
    const b = getBand(s.bandId);
    assert.ok(b, s.id);
    assert.ok(s.hz >= b.minHz && s.hz <= b.maxHz, `${s.id} out of band`);
    assert.equal((s.hz - b.minHz) % b.stepHz, 0, `${s.id} off raster`);
  }
  assert.equal(new Set(STATIONS.map((s) => s.id)).size, STATIONS.length);
  assert.equal(bandForFrequency(121_500_000).id, 'air');
  assert.equal(bandForFrequency(50_000_000), undefined);
});

// ---------- tuning ----------
test('stepFrequency always progresses and respects band limits', () => {
  const fm = getBand('fm');
  assert.equal(stepFrequency(98_300_000, fm, 1), 98_400_000);
  assert.equal(stepFrequency(98_300_000, fm, -1), 98_200_000);
  assert.equal(stepFrequency(98_350_000, fm, 1), 98_400_000); // off raster
  assert.equal(stepFrequency(98_350_000, fm, -1), 98_300_000);
  assert.equal(stepFrequency(fm.maxHz, fm, 1), fm.maxHz);
  assert.equal(stepFrequency(fm.minHz, fm, -1), fm.minHz);
  assert.equal(stepFrequency(98_300_000, fm, 1, 'coarse'), 99_300_000);
  assert.equal(stepFrequency(98_300_000, fm, 1, 'fine'), 98_310_000);
});

test('position <-> frequency round trip and snapping', () => {
  const mw = getBand('mw');
  assert.equal(positionToFrequency(0, mw), mw.minHz);
  assert.equal(positionToFrequency(1, mw), mw.maxHz);
  assert.equal(positionToFrequency(-3, mw), mw.minHz);
  assert.equal(frequencyToPosition(mw.maxHz + 1, mw), 1);
  assert.equal(snapToRaster(1_014_000, mw), 1_010_000);
  assert.equal(snapToRaster(1_014_000, mw, 'fine'), 1_014_000);
  assert.equal(stepSizeHz(mw, 'fine'), 1000);
  for (const b of BANDS) {
    const f = positionToFrequency(0.37, b);
    assert.ok(Math.abs(frequencyToPosition(f, b) - 0.37) < 1e-5);
  }
});

test('niceTicks gives unique, in-range, non-overlapping ticks', () => {
  const t = niceTicks(88, 108, 6);
  assert.deepEqual(t.major, [90, 95, 100, 105]);
  assert.ok(t.minor.every((m) => !t.major.includes(m)));
  assert.ok([...t.major, ...t.minor].every((v) => v >= 88 && v <= 108));
  assert.deepEqual(niceTicks(5, 5), { majorStep: 0, minorStep: 0, major: [], minor: [] });
  assert.deepEqual(niceTicks(0, 100, 5).major, [0, 20, 40, 60, 80, 100]);
});

// ---------- signal model ----------
test('signal strength peaks at the station and falls off', () => {
  const mw = getBand('mw');
  const s = stationsForBand('mw').find((x) => x.id === 'mw-kettle');
  const at = stationStrength(s.hz, s, mw);
  assert.equal(at, s.power);
  assert.ok(stationStrength(s.hz + 2_000, s, mw) < at);
  assert.ok(stationStrength(s.hz + 10_000, s, mw) < 0.05);
  assert.equal(stationStrength(s.hz + 5_000, s, mw), stationStrength(s.hz - 5_000, s, mw));
});

test('receive picks the strongest station and reports no signal between stations', () => {
  const mw = getBand('mw');
  const st = stationsForBand('mw');
  const r = receive(1_010_000, st, mw);
  assert.equal(r.station.id, 'mw-kettle');
  assert.ok(r.strength > 0.9);
  const none = receive(700_000, st, mw);
  assert.equal(none.station, null);
  assert.equal(none.quality, 'No signal');
  assert.ok(none.noise > 0.9);
  assert.equal(receive(1_000_000, [], mw).strength, 0);
});

test('FM capture effect suppresses the weaker overlapping station', () => {
  const fm = getBand('fm');
  const strong = { id: 'a', hz: 100_000_000, power: 1, fading: 0 };
  const weak = { id: 'b', hz: 100_200_000, power: 0.5, fading: 0 };
  const r = receive(100_000_000, [strong, weak], fm);
  assert.ok(r.weights[1] < r.contribs[1].strength);
  const am = { ...fm, modulation: 'AM' };
  const ra = receive(100_000_000, [strong, weak], am);
  assert.equal(ra.weights[1], ra.contribs[1].strength);
});

test('noise falls as strength rises, for AM and FM, and stays within 0..1', () => {
  for (const mod of ['AM', 'FM', 'NFM']) {
    let prev = Infinity;
    for (let s = 0; s <= 1.0001; s += 0.05) {
      const n = noiseLevel(s, mod);
      assert.ok(n >= 0 && n <= 1);
      assert.ok(n <= prev + 1e-12);
      prev = n;
    }
  }
  assert.ok(noiseLevel(0.5, 'FM') < noiseLevel(0.5, 'AM'));
});

test('S-meter mapping', () => {
  assert.equal(strengthToSMeter(0).label, 'S0');
  assert.equal(strengthToSMeter(0.75).label, 'S9');
  assert.equal(strengthToSMeter(1).label, 'S9+40');
  assert.equal(strengthToSMeter(5).label, 'S9+40');
  assert.equal(strengthToSMeter(-1).label, 'S0');
});

test('fading reduces strength but never below power*(1-fading)', () => {
  const sw = getBand('sw49');
  const s = stationsForBand('sw49')[0];
  for (let t = 0; t < 30; t += 0.5) {
    const v = stationStrength(s.hz, s, sw, t);
    assert.ok(v <= s.power + 1e-9 && v >= s.power * (1 - s.fading) - 1e-9);
  }
});

test('rfSpectrum is deterministic, bounded, and peaks at stations', () => {
  const mw = getBand('mw');
  const st = stationsForBand('mw');
  const a = rfSpectrum(mw, st, 1171);
  const b = rfSpectrum(mw, st, 1171);
  assert.deepEqual(a, b);
  assert.ok(a.every((v) => v >= 0 && v <= 1));
  const idx = (1_010_000 - mw.minHz) / 1000;
  assert.ok(a[idx] > 0.9);
  assert.ok(a[(700_000 - mw.minHz) / 1000] < 0.12);
});

// ---------- programmes ----------
test('morse timing follows standard unit rules', () => {
  const e = morseEvents('E', 1, 1000);
  assert.deepEqual(e.events, [{ start: 0, dur: 1, freq: 1000 }]);
  assert.equal(e.period, 8);
  const a = morseEvents('A', 1, 1000); // .-
  assert.deepEqual(a.events.map((x) => [x.start, x.dur]), [[0, 1], [2, 3]]);
  assert.equal(morseEvents('SOS', 1, 1).events.length, 9);
  assert.equal(morseEvents('??', 1, 1).events.length, 0);
});

test('melody loop, rests, and gap-free event windows', () => {
  const prog = { type: 'melody', wave: 'sine', notes: [69, null, 72], step: 0.5, gate: 0.8 };
  const loop = periodicProgram(prog);
  assert.equal(loop.period, 1.5);
  assert.equal(loop.events.length, 2);
  assert.ok(Math.abs(loop.events[0].freq - 440) < 1e-9);
  const all = eventsBetween(prog, 0, 4.5);
  assert.equal(all.length, 6);
  const split = [...eventsBetween(prog, 0, 1.7), ...eventsBetween(prog, 1.7, 4.5)];
  assert.deepEqual(split.map((e) => e.start), all.map((e) => e.start));
  assert.deepEqual(eventsBetween(prog, 2, 2), []);
  assert.equal(midiToFreq(81), 880);
});

test('pips fire once per interval; unknown types throw', () => {
  const pips = { type: 'pips', interval: 1, dur: 0.1, freq: 1000 };
  assert.equal(eventsBetween(pips, 0, 10).length, 10);
  assert.throws(() => periodicProgram({ type: 'nope' }), RangeError);
});

test('every station programme yields events', () => {
  for (const s of STATIONS) {
    const loop = periodicProgram(s.program);
    assert.ok(loop.period > 0 && loop.events.length > 0, s.id);
    for (const e of loop.events) assert.ok(e.freq > 0 && e.dur > 0 && e.start >= 0 && e.start + e.dur <= loop.period + 1e-9, s.id);
  }
});

// ---------- modulation ----------
test('AM: zero depth is the bare carrier; envelope spans 1±m', () => {
  const p = { carrierHz: 100, messageHz: 5, depth: 0 };
  for (const t of [0, 0.0013, 0.0071]) assert.ok(Math.abs(amSample(t, p) - Math.cos(2 * Math.PI * 100 * t)) < 1e-12);
  const q = { messageHz: 5, depth: 0.6 };
  assert.ok(Math.abs(amEnvelope(0, q) - 1.6) < 1e-12);
  assert.ok(Math.abs(amEnvelope(0.1, q) - 0.4) < 1e-12);
});

test('FM: constant amplitude, and bandwidth rules', () => {
  const p = { carrierHz: 100, messageHz: 5, deviationHz: 20 };
  for (let t = 0; t < 1; t += 0.001) assert.ok(Math.abs(fmSample(t, p)) <= 1 + 1e-12);
  assert.equal(carsonBandwidthHz(75_000, 15_000), 180_000);
  assert.equal(amBandwidthHz(5_000), 10_000);
});

// ---------- fft helpers ----------
test('peakFromDb locates a tone between bins (naive DFT, Hann window)', () => {
  const sr = 8000;
  const N = 1024;
  const f0 = 1234;
  const x = Array.from({ length: N }, (_, n) => Math.sin(2 * Math.PI * f0 * n / sr) * (0.5 - 0.5 * Math.cos(2 * Math.PI * n / N)));
  const db = new Float32Array(N / 2);
  for (let k = 0; k < N / 2; k++) {
    let re = 0, im = 0;
    for (let n = 0; n < N; n++) { re += x[n] * Math.cos(2 * Math.PI * k * n / N); im -= x[n] * Math.sin(2 * Math.PI * k * n / N); }
    db[k] = 20 * Math.log10(Math.hypot(re, im) / N + 1e-12);
  }
  const p = peakFromDb(db, sr, N);
  assert.ok(Math.abs(p.freq - f0) < 3, `got ${p.freq}`);
  assert.equal(peakFromDb(new Float32Array(512).fill(-120), sr, N), null);
  assert.equal(peakFromDb(new Float32Array(512).fill(-Infinity), sr, N), null);
});

test('note names, rms, axis scaling', () => {
  assert.deepEqual(noteFromFrequency(440), { midi: 69, name: 'A4', cents: 0 });
  assert.equal(noteFromFrequency(261.63).name, 'C4');
  assert.equal(noteFromFrequency(0), null);
  assert.equal(noteFromFrequency(NaN), null);
  assert.equal(rmsDbfs(new Float32Array(100)), -120);
  assert.ok(Math.abs(rmsDbfs(new Float32Array(100).fill(1))) < 1e-9);
  assert.equal(dbToUnit(-Infinity), 0);
  assert.equal(dbToUnit(0), 1);
  assert.equal(dbToUnit(-60), 0.5);
  assert.ok(Math.abs(freqToUnit(unitToFreq(0.3, 20, 20000, true), 20, 20000, true) - 0.3) < 1e-9);
  assert.equal(freqToUnit(1, 20, 20000, true), 0);
  assert.equal(formatAxisHz(2500), '2.5k');
  assert.equal(formatAxisHz(20000), '20k');
  assert.equal(formatAxisHz(500), '500');
});

// ---------- microphone errors ----------
test('microphone error messages and support checks', () => {
  assert.equal(describeMicError({ name: 'NotAllowedError' }).code, 'denied');
  assert.equal(describeMicError({ name: 'NotFoundError' }).code, 'no-device');
  assert.equal(describeMicError({ name: 'NotReadableError' }).code, 'busy');
  assert.equal(describeMicError({ name: 'Weird' }).code, 'unknown');
  assert.equal(describeMicError(null).code, 'unknown');
  assert.equal(micSupport({ isSecureContext: false, mediaDevices: {} }).ok, false);
  assert.equal(micSupport({ isSecureContext: true }).ok, false);
  assert.equal(micSupport({ isSecureContext: true, mediaDevices: { getUserMedia() {} } }).ok, true);
});

// ---------- share links ----------
test('share state round-trips and rejects bad input', () => {
  const s = encodeState({ mode: 'receiver', bandId: 'fm', hz: 95_700_000 });
  assert.deepEqual(decodeState('#' + s), { mode: 'receiver', bandId: 'fm', hz: 95_700_000 });
  assert.deepEqual(decodeState(encodeState({ mode: 'analyzer' })), { mode: 'analyzer' });
  assert.deepEqual(decodeState('#b=nope&f=abc'), { mode: 'receiver' });
  assert.equal(decodeState('#b=fm&f=999999999999').hz, getBand('fm').maxHz);
  assert.equal(decodeState('#f=121500000').bandId, 'air');
  assert.deepEqual(decodeState(''), { mode: 'receiver' });
});
