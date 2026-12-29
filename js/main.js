/**
 * Frequency Station: application wiring.
 * Core logic lives in js/core, audio in js/audio, drawing in js/ui.
 */

import { getBand, BANDS, bandForFrequency, DEFAULT_BAND_ID, modulationLabel } from './core/bands.js';
import { stationsForBand } from './core/stations.js';
import { receive, strengthToSMeter } from './core/signal.js';
import { clampToBand, snapToRaster, stepFrequency } from './core/tuning.js';
import { splitFrequency, parseFrequency, formatWavelength, wavelengthMeters } from './core/units.js';
import { rmsDbfs, dbfsToMeter, noteFromFrequency } from './core/fft.js';
import { encodeState, decodeState } from './core/share.js';
import { carsonBandwidthHz } from './core/modulation.js';

import { AudioEngine, audioSupported, DEFAULT_VOLUME } from './audio/engine.js';
import { ReceiverAudio } from './audio/receiver.js';
import { ToneSource } from './audio/tone.js';
import { MicInput } from './audio/mic.js';

import { createDial } from './ui/dial.js';
import { createMeter } from './ui/meter.js';
import { createRfView } from './ui/rfview.js';
import { createSpectrum } from './ui/spectrum.js';
import { createModulationView } from './ui/modulation.js';
import { createBandPanel, fmt } from './ui/bandPanel.js';
import { createExperiments } from './ui/experiments.js';
import { buildGuide } from './ui/guide.js';
import { $, copyText, toast, setPressed } from './utils/dom.js';
import { load, save, clearAll } from './utils/storage.js';

/* ------------------------------------------------------------------ state */

const prefs = load('prefs', {});
const fromHash = decodeState(location.hash);
const hasHash = location.hash.length > 1;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  mode: hasHash ? fromHash.mode : prefs.mode === 'analyzer' ? 'analyzer' : 'receiver',
  bandId: getBand(fromHash.bandId) ? fromHash.bandId : getBand(prefs.bandId) ? prefs.bandId : DEFAULT_BAND_ID,
  hz: 0,
  freqs: prefs.freqs && typeof prefs.freqs === 'object' ? prefs.freqs : {},
  powered: false,
  source: prefs.source === 'mic' ? 'mic' : 'tone',
  activeExp: null,
};
let band = getBand(state.bandId);
let stations = stationsForBand(band.id);

const engine = new AudioEngine();
engine.volume = typeof prefs.volume === 'number' ? Math.min(1, Math.max(0, prefs.volume)) : DEFAULT_VOLUME;
const receiver = new ReceiverAudio(engine);
const tone = new ToneSource(engine);
const mic = new MicInput(engine, onMicChange);

const els = {
  receiverPanel: $('#receiver-panel'), analyzerPanel: $('#analyzer-panel'),
  specEmpty: $('#spec-empty'), specBadge: $('#spectrum-badge'), srcNote: $('#audio-source-note'),
};

/* ------------------------------------------------------------- components */

const dial = createDial({
  root: $('#dial'), canvas: $('#dial-canvas'), knob: $('#knob'), rotor: $('#knob-rotor'),
  onTune: (hz) => tune(hz),
});
const meterR = createMeter($('#meter-canvas'));
meterR.setScale('s');
const meterA = createMeter($('#meter-canvas-a'));
meterA.setScale('level');
const rf = createRfView({ canvas: $('#rf-canvas'), onTune: (hz) => tune(hz) });
const spectrum = createSpectrum({
  canvas: $('#spec-canvas'), waterfall: $('#wf-canvas'),
  onCursor: (c) => {
    $('#cursor-readout').textContent = c
      ? `${c.freq.toFixed(c.freq < 100 ? 1 : 0)} Hz${c.note ? ` (${c.note.name})` : ''} · ${c.db.toFixed(0)} dB`
      : 'hover the plot';
  },
});
const modView = createModulationView($('#mod-canvas'));
const bandPanel = createBandPanel({
  onBand: (id) => setBand(id),
  onTune: (hz) => tune(hz, { jump: false }),
});
const experiments = createExperiments({ onLoad: loadExperiment });
buildGuide();

/* ---------------------------------------------------------------- tuning */

function remember() {
  state.freqs[band.id] = state.hz;
  queueSave();
}

function tune(hz, { jump = false } = {}) {
  state.hz = clampToBand(snapToRaster(hz, band, 'fine'), band);
  dial.setFrequency(state.hz, { jump });
  rf.setFrequency(state.hz);
  bandPanel.setFrequency(state.hz);
  renderReadout();
  remember();
}

function renderReadout() {
  const { text, unit } = splitFrequency(state.hz, { unit: band.unit, decimals: band.decimals, minDecimals: band.minDecimals });
  $('#freq-value').textContent = text;
  $('#freq-unit').textContent = unit;
  $('#fact-band').textContent = `${band.name} (${band.short})`;
  $('#fact-mod').textContent = modulationLabel(band.modulation);
  $('#fact-wave').textContent = formatWavelength(wavelengthMeters(state.hz));
}

function setBand(id, { hz } = {}) {
  const next = getBand(id);
  if (!next) return;
  band = next;
  state.bandId = next.id;
  stations = stationsForBand(next.id);
  dial.setBand(band, stations);
  rf.setBand(band, stations);
  bandPanel.setBand(band);
  const start = hz ?? state.freqs[band.id] ?? stations[0]?.hz ?? band.minHz;
  tune(start, { jump: true });
  if (state.powered) receiver.retune(band, stations).catch(audioFailed);
  queueSave();
}

/* ---------------------------------------------------------------- modes */

function setMode(mode) {
  if (mode !== state.mode) {
    if (mode === 'receiver') { tone.stop(); mic.stop(); } else { stopReceiver(); }
    state.mode = mode;
    spectrum.clearHistory();
    queueSave();
  }
  applyMode();
}

function applyMode() {
  const rx = state.mode === 'receiver';
  els.receiverPanel.hidden = !rx;
  $('#bands-panel').hidden = !rx;
  els.analyzerPanel.hidden = rx;
  $('#rf-block').hidden = !rx;
  $('#experiments-panel').hidden = false;
  setPressed([$('#mode-receiver'), $('#mode-analyzer')], rx ? 'mode-receiver' : 'mode-analyzer');
  engine.setMonitoring(rx ? true : $('#tone-hear').checked);
  setSource(state.source, { quiet: true });
  syncAudioUi();
}

function setSource(src, { quiet = false } = {}) {
  if (src !== state.source) {
    if (src === 'mic') tone.stop(); else mic.stop();
    spectrum.clearHistory();
  }
  state.source = src;
  setPressed([$('#src-tone'), $('#src-mic')], src === 'tone' ? 'src-tone' : 'src-mic');
  $('#tone-controls').hidden = src !== 'tone';
  $('#mic-controls').hidden = src !== 'mic';
  if (!quiet) queueSave();
  syncAudioUi();
}

/** Which source is currently feeding the audio spectrum, and is it live? */
function activeSource() {
  if (state.mode === 'receiver') return { kind: 'receiver', live: state.powered };
  return state.source === 'mic' ? { kind: 'mic', live: mic.active } : { kind: 'tone', live: tone.running };
}

function syncAudioUi() {
  const src = activeSource();
  const badges = {
    receiver: ['Simulated', 'badge badge-sim', '(simulated receiver audio)', 'Power on the receiver to see the spectrum of its audio.'],
    tone: ['Generated', 'badge badge-gen', '(generated test tone)', 'Press Start tone to see its spectrum.'],
    mic: ['Live microphone', 'badge badge-mic', '(live microphone)', 'Press Start microphone and allow access to see your sound.'],
  }[src.kind];
  els.specBadge.textContent = badges[0];
  els.specBadge.className = badges[1];
  els.srcNote.textContent = badges[2];
  els.specEmpty.textContent = badges[3];
  els.specEmpty.hidden = src.live;
  const ab = $('#analyzer-badge');
  ab.textContent = src.kind === 'mic' ? 'Live microphone' : 'Generated';
  ab.className = src.kind === 'mic' ? 'badge badge-mic' : 'badge badge-gen';

  const pb = $('#power-btn');
  pb.setAttribute('aria-pressed', String(state.powered));
  pb.classList.toggle('is-on', state.powered);
  $('#power-label').textContent = state.powered ? 'Power off audio' : 'Power on audio';
  const tt = $('#tone-toggle');
  tt.classList.toggle('is-on', tone.running);
  tt.querySelector('span:last-child').textContent = tone.running ? 'Stop tone' : 'Start tone';
}

/* ----------------------------------------------------------- audio control */

function audioFailed(err) {
  console.error(err);
  state.powered = false;
  toast(err && err.message ? err.message : 'Audio could not start.');
  syncAudioUi();
}

function releaseEngineSoon() {
  setTimeout(() => { if (!state.powered && !tone.running && !mic.active) engine.idle(); }, 400);
}

async function startReceiver() {
  try {
    await receiver.start(band, stations);
    state.powered = true;
    engine.setMonitoring(true);
  } catch (err) { audioFailed(err); }
  spectrum.clearHistory();
  syncAudioUi();
}

function stopReceiver() {
  receiver.stop();
  state.powered = false;
  syncAudioUi();
  releaseEngineSoon();
}

$('#power-btn').addEventListener('click', () => (state.powered ? stopReceiver() : startReceiver()));

function bindVolume(sliderId, outId) {
  const s = $(sliderId);
  const o = $(outId);
  s.value = String(Math.round(engine.volume * 100));
  o.textContent = `${s.value}%`;
  s.addEventListener('input', () => {
    engine.setVolume(Number(s.value) / 100);
    for (const [a, b] of [['#volume', '#volume-out'], ['#volume-a', '#volume-a-out']]) {
      $(a).value = s.value;
      $(b).textContent = `${s.value}%`;
    }
    queueSave();
  });
}
bindVolume('#volume', '#volume-out');
bindVolume('#volume-a', '#volume-a-out');

/* ---------------------------------------------------------------- tone UI */

const toneFromSlider = (v) => 20 * 1000 ** (Number(v) / 1000);
const sliderFromTone = (f) => Math.round((1000 * Math.log(f / 20)) / Math.log(1000));

function readToneUi() {
  const a = toneFromSlider($('#tone-a').value);
  const b = toneFromSlider($('#tone-b').value);
  const second = $('#tone-second').checked;
  $('#tone-a-out').textContent = `${Math.round(a)} Hz`;
  $('#tone-b-out').textContent = `${Math.round(b)} Hz`;
  $('#tone-b').disabled = !second;
  const noise = $('#tone-wave').value === 'noise';
  $('#tone-a').disabled = noise;
  $('#tone-second').disabled = noise;
  $('#tone-a').setAttribute('aria-valuetext', `${Math.round(a)} hertz`);
  $('#tone-b').setAttribute('aria-valuetext', `${Math.round(b)} hertz`);
  tone.configure({
    wave: $('#tone-wave').value, freqA: a, freqB: b, secondTone: second && !noise,
    level: Number($('#tone-level').value) / 100,
  });
  queueSave();
}
for (const id of ['#tone-wave', '#tone-a', '#tone-b', '#tone-second', '#tone-level']) $(id).addEventListener('input', readToneUi);

function applyToneSettings(s) {
  $('#tone-wave').value = s.wave;
  $('#tone-a').value = String(sliderFromTone(s.freqA));
  $('#tone-second').checked = !!s.secondTone;
  $('#tone-b').value = String(sliderFromTone(s.freqB ?? 660));
  $('#tone-level').value = String(Math.round((s.level ?? 0.5) * 100));
  $('#tone-hear').checked = s.monitor !== false;
  engine.setMonitoring($('#tone-hear').checked);
  readToneUi();
}
$('#tone-hear').addEventListener('change', () => engine.setMonitoring($('#tone-hear').checked));

$('#tone-toggle').addEventListener('click', async () => {
  if (tone.running) {
    tone.stop();
    syncAudioUi();
    releaseEngineSoon();
    return;
  }
  try {
    readToneUi();
    engine.setMonitoring($('#tone-hear').checked);
    await tone.start();
    spectrum.clearHistory();
  } catch (err) { audioFailed(err); }
  syncAudioUi();
});

/* ---------------------------------------------------------- microphone UI */

function onMicChange(st, error) {
  const status = $('#mic-status');
  const errBox = $('#mic-error');
  $('#mic-banner').hidden = st !== 'active';
  const startBtn = $('#mic-start');
  startBtn.disabled = st === 'requesting' || st === 'active';
  startBtn.classList.toggle('is-live', st === 'active');
  $('#mic-stop').disabled = !(st === 'active' || st === 'requesting');
  errBox.hidden = !(st === 'error' && error);
  if (st === 'error' && error) errBox.textContent = `${error.title}. ${error.message}`;
  status.textContent = {
    idle: 'Microphone is off.',
    requesting: 'Waiting for you to allow microphone access…',
    active: `Listening${mic.label ? `: ${mic.label}` : ''}. Nothing is recorded or played back.`,
    error: 'Microphone is off.',
  }[st];
  if (st !== 'active') releaseEngineSoon();
  spectrum.clearHistory();
  syncAudioUi();
}

$('#mic-start').addEventListener('click', async () => {
  try { await engine.ensure(); } catch (err) { audioFailed(err); return; }
  mic.start();
});
$('#mic-stop').addEventListener('click', () => mic.stop());
$('#mic-banner-stop').addEventListener('click', () => mic.stop());
$('#src-tone').addEventListener('click', () => setSource('tone'));
$('#src-mic').addEventListener('click', () => setSource('mic'));
$('#mode-receiver').addEventListener('click', () => setMode('receiver'));
$('#mode-analyzer').addEventListener('click', () => setMode('analyzer'));

/** Release every audio resource when the page goes away. */
function shutdown() {
  mic.stop();
  tone.stop();
  receiver.stop();
  engine.close();
}
window.addEventListener('pagehide', shutdown);
window.addEventListener('pageshow', (e) => {
  if (e.persisted) { state.powered = false; onMicChange('idle'); syncAudioUi(); }
});

window.addEventListener('hashchange', () => {
  const d = decodeState(location.hash);
  setMode(d.mode);
  if (d.bandId) setBand(d.bandId, { hz: d.hz });
});

/* -------------------------------------------------------- tuning controls */

const step = (dir, size) => tune(stepFrequency(state.hz, band, dir, size));
$('#step-down').addEventListener('click', () => step(-1));
$('#step-up').addEventListener('click', () => step(1));
$('#step-coarse-down').addEventListener('click', () => step(-1, 'coarse'));
$('#step-coarse-up').addEventListener('click', () => step(1, 'coarse'));

$('#goto-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = $('#goto-msg');
  const raw = $('#goto-input').value;
  msg.classList.remove('ok');
  if (!raw.trim()) { msg.textContent = 'Type a frequency first, for example 95.7 MHz or 1010 kHz.'; return; }
  const hz = parseFrequency(raw, band.unit);
  if (hz === null) { msg.textContent = `“${raw.trim()}” is not a valid frequency. Use a positive number with an optional unit, such as 95.7 MHz.`; return; }
  const target = hz >= band.minHz && hz <= band.maxHz ? band : bandForFrequency(hz);
  if (!target) {
    msg.textContent = `${hz.toLocaleString('en-US')} Hz is outside every band in this app (153 kHz to 162.6 MHz, in separate ranges). Pick a band from the list.`;
    return;
  }
  if (target !== band) setBand(target.id, { hz }); else tune(hz);
  const snapped = state.hz;
  msg.classList.add('ok');
  msg.textContent = `Tuned to ${fmt(band, snapped)}${snapped !== hz ? ' (rounded to the nearest fine step)' : ''}.`;
  $('#goto-input').value = '';
});

function tuningSummary() {
  const rx = receive(state.hz, stations, band, 0);
  return `Frequency Station (simulation): ${band.name} ${fmt(band, state.hz)}${rx.station ? `, ${rx.station.name} (fictional)` : ', between stations'}`;
}
$('#copy-tuning').addEventListener('click', async () => toast((await copyText(tuningSummary())) ? 'Tuning copied' : 'Could not copy. Select the text manually.'));
$('#copy-link').addEventListener('click', async () => {
  const url = `${location.origin === 'null' ? '' : location.origin}${location.pathname}#${encodeState({ mode: 'receiver', bandId: band.id, hz: state.hz })}`;
  toast((await copyText(url)) ? 'Share link copied' : 'Could not copy the link.');
});
$('#reset-receiver').addEventListener('click', () => {
  stopReceiver();
  clearAll();
  state.freqs = {};
  engine.setVolume(DEFAULT_VOLUME);
  for (const [a, b] of [['#volume', '#volume-out'], ['#volume-a', '#volume-a-out']]) {
    $(a).value = String(DEFAULT_VOLUME * 100);
    $(b).textContent = `${DEFAULT_VOLUME * 100}%`;
  }
  history.replaceState(null, '', location.pathname);
  setBand(DEFAULT_BAND_ID);
  toast('Receiver reset');
});

/* -------------------------------------------------------- spectrum controls */

$('#axis-log').addEventListener('click', () => setAxis(true));
$('#axis-lin').addEventListener('click', () => setAxis(false));
function setAxis(log) {
  spectrum.options.log = log;
  setPressed([$('#axis-log'), $('#axis-lin')], log ? 'axis-log' : 'axis-lin');
  spectrum.clearHistory();
  queueSave();
}
$('#axis-max').addEventListener('change', (e) => { spectrum.options.maxHz = Number(e.target.value); spectrum.clearHistory(); queueSave(); });
$('#freeze-btn').addEventListener('click', (e) => {
  spectrum.options.frozen = !spectrum.options.frozen;
  e.currentTarget.setAttribute('aria-pressed', String(spectrum.options.frozen));
  e.currentTarget.textContent = spectrum.options.frozen ? 'Resume' : 'Freeze';
});
$('#snapshot-btn').addEventListener('click', () => {
  spectrum.toBlob((blob) => {
    if (!blob) { toast('Could not create the image.'); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'frequency-station-spectrum.png';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Spectrum image saved');
  });
});

/* ---------------------------------------------------------- experiments */

function loadExperiment(exp) {
  const s = exp.setup;
  state.activeExp = exp.id;
  experiments.setActive(exp.id);
  if (s.mode === 'receiver') {
    setMode('receiver');
    setBand(s.bandId, { hz: s.hz });
  } else {
    setMode('analyzer');
    setSource(s.source);
    if (s.tone) applyToneSettings(s.tone);
  }
  const panel = s.mode === 'receiver' ? els.receiverPanel : els.analyzerPanel;
  panel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  const press = s.mode === 'receiver' ? 'Power on audio' : s.source === 'mic' ? 'Start microphone' : 'Start tone';
  toast(`Experiment loaded. Press “${press}” to begin.`, 3600);
}

/* ------------------------------------------------------------ modulation */

const modEls = { depth: $('#mod-depth'), out: $('#mod-depth-out'), label: $('#mod-depth-label'), pitch: $('#mod-pitch') };
function syncModulation() {
  const st = modView.state;
  st.pitch = Number(modEls.pitch.value);
  $('#mod-pitch-out').textContent = `${st.pitch} cycle${st.pitch === 1 ? '' : 's'}`;
  const v = Number(modEls.depth.value);
  if (st.type === 'am') {
    st.depth = v / 100;
    modEls.out.textContent = `${v}%`;
    $('#mod-explain').textContent =
      `Depth m = ${v}%. The dashed outline (the envelope) follows the message. ` +
      (v > 100 ? 'Above 100% the envelope crosses zero and the audio distorts: this is overmodulation. ' : '') +
      'An AM signal needs about twice the highest audio frequency of bandwidth, so 5 kHz audio needs roughly 10 kHz of spectrum.';
  } else {
    st.deviation = v;
    const beta = v / st.pitch;
    modEls.out.textContent = `Δf ${v}`;
    $('#mod-explain').textContent =
      `Deviation Δf = ${v}, message = ${st.pitch}, so β = Δf / fₘ = ${beta.toFixed(1)}. The height never changes: the wave bunches up and spreads out. ` +
      `Real broadcast FM uses Δf = 75 kHz with audio up to 15 kHz, about ${carsonBandwidthHz(75000, 15000) / 1000} kHz by Carson’s rule.`;
  }
}
function setModType(type) {
  modView.state.type = type;
  setPressed([$('#mod-am'), $('#mod-fm')], type === 'am' ? 'mod-am' : 'mod-fm');
  if (type === 'am') {
    modEls.label.textContent = 'Depth (m)'; modEls.depth.min = '0'; modEls.depth.max = '150'; modEls.depth.value = '60';
  } else {
    modEls.label.textContent = 'Deviation (Δf)'; modEls.depth.min = '0'; modEls.depth.max = '30'; modEls.depth.value = '12';
  }
  syncModulation();
}
$('#mod-am').addEventListener('click', () => setModType('am'));
$('#mod-fm').addEventListener('click', () => setModType('fm'));
modEls.depth.addEventListener('input', syncModulation);
modEls.pitch.addEventListener('input', syncModulation);
$('#mod-anim').checked = !reducedMotion;
modView.state.animate = !reducedMotion;
$('#mod-anim').addEventListener('change', (e) => { modView.state.animate = e.target.checked; });
setModType('am');

/* ------------------------------------------------------------ preferences */

let saveTimer = 0;
function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    save('prefs', {
      mode: state.mode, bandId: state.bandId, freqs: state.freqs, source: state.source, volume: engine.volume,
      axisLog: spectrum.options.log, axisMax: spectrum.options.maxHz,
      tone: { wave: $('#tone-wave').value, a: $('#tone-a').value, b: $('#tone-b').value, second: $('#tone-second').checked, level: $('#tone-level').value },
    });
  }, 300);
}

/* -------------------------------------------------------------- main loop */

let freqData = new Float32Array(0);
let timeData = new Float32Array(0);
let last = performance.now();
let frameNo = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  frameNo++;

  const analyser = engine.analyser;
  const src = activeSource();
  const live = src.live && engine.running && !!analyser;
  let data = null;
  if (live) {
    if (freqData.length !== analyser.frequencyBinCount) freqData = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(freqData);
    data = freqData;
  }

  if (state.mode === 'receiver') {
    const rx = receive(state.hz, stations, band, t);
    if (state.powered) receiver.update(rx);
    const sm = strengthToSMeter(rx.strength);
    meterR.setValue(rx.strength);
    if (frameNo % 6 === 0) {
      $('#meter-text').textContent = `${sm.label} · ${rx.quality}`;
      $('#fact-station').textContent = rx.station ? `${rx.station.name} (fictional)` : 'None: static';
    }
    dial.draw(dt);
    meterR.draw(dt);
    rf.draw(t);
  } else {
    if (live && analyser) {
      if (timeData.length !== analyser.fftSize) timeData = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(timeData);
      const db = rmsDbfs(timeData);
      meterA.setValue(dbfsToMeter(db));
      if (frameNo % 6 === 0) $('#meter-text-a').textContent = db <= -119 ? 'Silent' : `${db.toFixed(0)} dBFS`;
    } else {
      meterA.setValue(0);
      if (frameNo % 6 === 0) $('#meter-text-a').textContent = 'No input';
    }
    meterA.draw(dt);
  }

  spectrum.draw({ data, sampleRate: engine.sampleRate, fftSize: engine.fftSize, live });
  if (frameNo % 6 === 0) {
    const p = spectrum.peak;
    const n = p && noteFromFrequency(p.freq);
    $('#peak-readout').textContent = p ? `${p.freq.toFixed(p.freq < 100 ? 1 : 0)} Hz${n ? ` · ${n.name}${n.cents ? ` ${n.cents > 0 ? '+' : ''}${n.cents}¢` : ''}` : ''} · ${p.db.toFixed(0)} dB` : '—';
  }
  modView.draw(dt);
}

/* ------------------------------------------------------------------- boot */

(function boot() {
  const p = prefs.tone;
  if (p) {
    $('#tone-wave').value = p.wave ?? 'sine';
    $('#tone-a').value = p.a ?? '300';
    $('#tone-b').value = p.b ?? '400';
    $('#tone-second').checked = !!p.second;
    $('#tone-level').value = p.level ?? '50';
  }
  readToneUi();
  spectrum.options.log = prefs.axisLog !== false;
  setPressed([$('#axis-log'), $('#axis-lin')], spectrum.options.log ? 'axis-log' : 'axis-lin');
  if ([20000, 8000, 4000, 2000].includes(prefs.axisMax)) {
    spectrum.options.maxHz = prefs.axisMax;
    $('#axis-max').value = String(prefs.axisMax);
  }

  setBand(state.bandId, { hz: fromHash.hz });
  applyMode();
  onMicChange('idle');

  if (!audioSupported()) {
    for (const id of ['#power-btn', '#tone-toggle']) $(id).disabled = true;
    $('#mic-status').textContent = 'This browser does not support the Web Audio API, so sound and the audio spectrum are unavailable. The dial and RF band view still work.';
    toast('Web Audio is not supported here. Sound is unavailable.', 5000);
  } else if (!MicInput.support().ok) {
    $('#mic-status').textContent = MicInput.support().reason;
  }
  requestAnimationFrame(frame);
})();

export { BANDS };
