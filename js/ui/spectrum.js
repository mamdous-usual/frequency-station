/**
 * Audio spectrum (FFT from an AnalyserNode) and waterfall.
 * Axes: frequency in Hz (log or linear) and level in dB, both labelled.
 */

import { createView, cssVar } from '../utils/canvas.js';
import {
  MIN_DB, MAX_DB, dbToUnit, freqToUnit, unitToFreq, frequencyBin, audioTicks, formatAxisHz, peakFromDb, noteFromFrequency,
} from '../core/fft.js';

const LEFT = 40;
const RIGHT = 10;
const TOP = 10;
const BOTTOM = 24;

// warm colour ramp for the waterfall (0..1 -> RGB), precomputed
const STOPS = [[0, 10, 7, 5], [0.25, 70, 25, 10], [0.5, 190, 80, 20], [0.75, 255, 170, 60], [1, 255, 240, 200]];
const LUT = new Uint8ClampedArray(256 * 3);
for (let i = 0; i < 256; i++) {
  const u = i / 255;
  let s = 0;
  while (s < STOPS.length - 2 && u > STOPS[s + 1][0]) s++;
  const [u0, r0, g0, b0] = STOPS[s];
  const [u1, r1, g1, b1] = STOPS[s + 1];
  const f = (u - u0) / (u1 - u0);
  LUT[i * 3] = r0 + (r1 - r0) * f;
  LUT[i * 3 + 1] = g0 + (g1 - g0) * f;
  LUT[i * 3 + 2] = b0 + (b1 - b0) * f;
}

export function createSpectrum({ canvas, waterfall, onCursor }) {
  const view = createView(canvas);
  const wview = createView(waterfall);
  const opts = { log: true, maxHz: 20000, minHz: 20, frozen: false };
  let columns = new Float32Array(0);
  let cursorX = null;
  let frame = 0;
  let wfImage = null;
  let peak = null;

  wview.onResize(() => { wfImage = null; wview.ctx.setTransform(1, 0, 0, 1, 0, 0); wview.ctx.fillStyle = '#0b0705'; wview.ctx.fillRect(0, 0, waterfall.width, waterfall.height); });

  const plotW = () => view.w - LEFT - RIGHT;
  const plotH = () => view.h - TOP - BOTTOM;

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    cursorX = e.clientX - r.left;
    report(e.clientY - r.top);
  });
  canvas.addEventListener('pointerleave', () => { cursorX = null; onCursor(null); });

  let lastData = null;
  let lastRate = 48000;
  let lastFft = 4096;
  function report(y) {
    if (cursorX === null || cursorX < LEFT || cursorX > view.w - RIGHT) { onCursor(null); return; }
    const f = unitToFreq((cursorX - LEFT) / plotW(), opts.minHz, opts.maxHz, opts.log);
    const db = MAX_DB - ((y - TOP) / plotH()) * (MAX_DB - MIN_DB);
    onCursor({ freq: f, db, note: noteFromFrequency(f) });
  }

  /** Reduce the FFT to one dB value per pixel column (max-pooled so peaks survive). */
  function computeColumns(data, rate, fft, n) {
    if (columns.length !== n) columns = new Float32Array(n);
    for (let px = 0; px < n; px++) {
      const f0 = unitToFreq(px / n, opts.minHz, opts.maxHz, opts.log);
      const f1 = unitToFreq((px + 1) / n, opts.minHz, opts.maxHz, opts.log);
      const b0 = frequencyBin(f0, rate, fft);
      const b1 = frequencyBin(f1, rate, fft);
      if (b1 - b0 < 1) {
        const c = (b0 + b1) / 2;
        const lo = Math.max(0, Math.min(data.length - 2, Math.floor(c)));
        const fr = c - lo;
        columns[px] = data[lo] * (1 - fr) + data[lo + 1] * fr;
      } else {
        let m = -Infinity;
        for (let b = Math.max(0, Math.floor(b0)); b <= Math.min(data.length - 1, Math.ceil(b1)); b++) if (data[b] > m) m = data[b];
        columns[px] = m;
      }
    }
  }

  function drawFrame(data, rate, fft) {
    const { ctx, w, h } = view;
    const pw = plotW();
    const ph = plotH();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0b0705';
    ctx.fillRect(0, 0, w, h);

    ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
    ctx.lineWidth = 1;

    // dB grid
    ctx.textAlign = 'right';
    ctx.fillStyle = cssVar('--muted');
    ctx.strokeStyle = 'rgba(255,181,74,0.10)';
    ctx.beginPath();
    for (let db = MIN_DB; db <= MAX_DB; db += 20) {
      const y = Math.round(TOP + (1 - dbToUnit(db)) * ph) + 0.5;
      ctx.moveTo(LEFT, y); ctx.lineTo(LEFT + pw, y);
    }
    ctx.stroke();
    for (let db = MIN_DB; db <= MAX_DB; db += 20) ctx.fillText(String(db), LEFT - 5, TOP + (1 - dbToUnit(db)) * ph + 4);
    ctx.save();
    ctx.translate(11, TOP + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('dB', 0, 0);
    ctx.restore();

    // frequency grid
    ctx.textAlign = 'center';
    const ticks = audioTicks(opts.minHz, opts.maxHz, opts.log);
    ctx.strokeStyle = 'rgba(255,181,74,0.10)';
    ctx.beginPath();
    for (const f of ticks) { const x = Math.round(LEFT + freqToUnit(f, opts.minHz, opts.maxHz, opts.log) * pw) + 0.5; ctx.moveTo(x, TOP); ctx.lineTo(x, TOP + ph); }
    ctx.stroke();
    for (const f of ticks) ctx.fillText(formatAxisHz(f), LEFT + freqToUnit(f, opts.minHz, opts.maxHz, opts.log) * pw, h - 8);
    ctx.textAlign = 'left';
    ctx.fillText('Hz', 6, h - 8);

    if (!data) return;
    const n = Math.max(1, Math.floor(pw));
    computeColumns(data, rate, fft, n);

    ctx.beginPath();
    ctx.moveTo(LEFT, TOP + ph);
    for (let i = 0; i < n; i++) ctx.lineTo(LEFT + i + 0.5, TOP + (1 - dbToUnit(columns[i])) * ph);
    ctx.lineTo(LEFT + n, TOP + ph);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, TOP, 0, TOP + ph);
    g.addColorStop(0, 'rgba(255,181,74,0.5)'); g.addColorStop(1, 'rgba(255,181,74,0.03)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = cssVar('--amber');
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const y = TOP + (1 - dbToUnit(columns[i])) * ph;
      if (i === 0) ctx.moveTo(LEFT, y); else ctx.lineTo(LEFT + i + 0.5, y);
    }
    ctx.stroke();

    // peak marker
    if (peak) {
      const px = LEFT + freqToUnit(peak.freq, opts.minHz, opts.maxHz, opts.log) * pw;
      ctx.strokeStyle = cssVar('--teal');
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(px, TOP); ctx.lineTo(px, TOP + ph); ctx.stroke();
      ctx.setLineDash([]);
    }
    // cursor
    if (cursorX !== null && cursorX >= LEFT && cursorX <= LEFT + pw) {
      ctx.strokeStyle = 'rgba(241,229,205,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cursorX, TOP); ctx.lineTo(cursorX, TOP + ph); ctx.stroke();
    }
  }

  function pushWaterfallRow(data, rate, fft) {
    const ctx = wview.ctx;
    const W = waterfall.width;
    const H = waterfall.height;
    if (W < 2 || H < 2) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(waterfall, 0, 0, W, H - 1, 0, 1, W, H - 1); // scroll down one row
    if (!wfImage || wfImage.width !== W) wfImage = ctx.createImageData(W, 1);
    const px = wfImage.data;
    // sample the same frequency mapping as the spectrum, across the full waterfall width
    const pwCols = Math.max(1, Math.floor(plotW()));
    const left = Math.round((LEFT / view.w) * W);
    const span = Math.round((pwCols / view.w) * W);
    for (let x = 0; x < W; x++) {
      let u = 0;
      if (data && x >= left && x < left + span) {
        const col = Math.min(columns.length - 1, Math.floor(((x - left) / span) * columns.length));
        u = dbToUnit(columns[col]);
      }
      const k = Math.round(u * 255) * 3;
      px[x * 4] = LUT[k]; px[x * 4 + 1] = LUT[k + 1]; px[x * 4 + 2] = LUT[k + 2]; px[x * 4 + 3] = 255;
    }
    ctx.putImageData(wfImage, 0, 0);
  }

  return {
    options: opts,
    get peak() { return peak; },
    /** Call every animation frame. `getData` fills a Float32Array of dB values. */
    draw({ data, sampleRate, fftSize, live }) {
      if (opts.frozen && lastData) {
        data = lastData; sampleRate = lastRate; fftSize = lastFft;
      } else if (data) {
        lastData = data; lastRate = sampleRate; lastFft = fftSize;
      }
      const shown = live ? data : null;
      peak = shown ? peakFromDb(shown, sampleRate, fftSize, { minHz: opts.minHz, maxHz: opts.maxHz }) : null;
      drawFrame(shown, sampleRate, fftSize);
      if (!opts.frozen && (frame++ & 1) === 0) pushWaterfallRow(shown, sampleRate, fftSize);
    },
    clearHistory() { lastData = null; wview.ctx.setTransform(1, 0, 0, 1, 0, 0); wview.ctx.fillStyle = '#0b0705'; wview.ctx.fillRect(0, 0, waterfall.width, waterfall.height); },
    toBlob(cb) {
      // combine spectrum and waterfall into one PNG
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height + waterfall.height * (canvas.width / waterfall.width);
      const c = out.getContext('2d');
      c.fillStyle = '#0b0705'; c.fillRect(0, 0, out.width, out.height);
      c.drawImage(canvas, 0, 0);
      c.drawImage(waterfall, 0, canvas.height, out.width, out.height - canvas.height);
      out.toBlob(cb, 'image/png');
    },
  };
}
