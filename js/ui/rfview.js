/**
 * Simulated RF band view: a computed picture of the fictional stations in the
 * selected band, with the tuned frequency marked. Click or drag to tune.
 */

import { createView, cssVar } from '../utils/canvas.js';
import { rfSpectrum } from '../core/signal.js';
import { niceTicks } from '../core/ticks.js';
import { splitFrequency, unitFactor } from '../core/units.js';
import { snapToRaster, positionToFrequency } from '../core/tuning.js';

const L = 14;
const R = 14;
const TOP = 22;
const BOTTOM = 26;

export function createRfView({ canvas, onTune }) {
  const view = createView(canvas);
  let band = null;
  let stations = [];
  let hz = 0;
  let dragging = false;

  const posFromEvent = (e) => {
    const r = canvas.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left - L) / (r.width - L - R)));
  };
  const tune = (e) => { if (band) onTune(snapToRaster(positionToFrequency(posFromEvent(e), band), band, 'fine')); };
  canvas.addEventListener('pointerdown', (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); tune(e); });
  canvas.addEventListener('pointermove', (e) => { if (dragging) tune(e); });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });

  return {
    setBand(b, st) { band = b; stations = st; },
    setFrequency(f) { hz = f; },
    draw(t) {
      if (!band) return;
      const { ctx, w, h } = view;
      const pw = w - L - R;
      const ph = h - TOP - BOTTOM;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0b0705';
      ctx.fillRect(0, 0, w, h);

      const xOf = (f) => L + ((f - band.minHz) / (band.maxHz - band.minHz)) * pw;

      // grid + axis labels
      const unit = band.unit;
      const k = unitFactor(unit);
      const ticks = niceTicks(band.minHz / k, band.maxHz / k, Math.max(3, Math.floor(pw / 90)));
      ctx.strokeStyle = 'rgba(255,181,74,0.12)';
      ctx.fillStyle = cssVar('--muted');
      ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const v of ticks.major) { const x = Math.round(xOf(v * k)) + 0.5; ctx.moveTo(x, TOP); ctx.lineTo(x, TOP + ph); }
      ctx.stroke();
      for (const v of ticks.major) {
        ctx.fillText(splitFrequency(v * k, { unit, decimals: 4, minDecimals: 0 }).text, xOf(v * k), h - 9);
      }
      ctx.textAlign = 'right';
      ctx.fillText(unit, w - 4, h - 9);

      // spectrum curve
      const points = Math.min(900, Math.max(60, Math.floor(pw)));
      const data = rfSpectrum(band, stations, points, t);
      ctx.beginPath();
      ctx.moveTo(L, TOP + ph);
      for (let i = 0; i < points; i++) ctx.lineTo(L + (i / (points - 1)) * pw, TOP + ph - data[i] * ph);
      ctx.lineTo(L + pw, TOP + ph);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, TOP, 0, TOP + ph);
      g.addColorStop(0, 'rgba(255,181,74,0.55)'); g.addColorStop(1, 'rgba(255,181,74,0.05)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = cssVar('--amber');
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < points; i++) {
        const x = L + (i / (points - 1)) * pw;
        const y = TOP + ph - data[i] * ph;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // station labels, skipping any that would overlap
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = cssVar('--amber-hi');
      let lastRight = -Infinity;
      for (const s of [...stations].sort((a, b) => a.hz - b.hz)) {
        const x = xOf(s.hz);
        const tw = ctx.measureText(s.name).width;
        if (x - tw / 2 > lastRight + 6 && x - tw / 2 > 2 && x + tw / 2 < w - 2) {
          ctx.fillText(s.name, x, 13);
          lastRight = x + tw / 2;
        }
      }

      // tuned channel + marker
      const x = xOf(hz);
      const cw = (band.channelHz / (band.maxHz - band.minHz)) * pw;
      ctx.fillStyle = 'rgba(255,77,58,0.14)';
      ctx.fillRect(x - cw / 2, TOP, Math.max(cw, 2), ph);
      ctx.strokeStyle = cssVar('--needle');
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, TOP); ctx.lineTo(x, TOP + ph); ctx.stroke();
    },
  };
}
