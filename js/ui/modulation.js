/**
 * Conceptual AM / FM illustration: message, carrier and modulated signal.
 * The carrier is drawn far slower than any real radio carrier.
 */

import { createView, cssVar } from '../utils/canvas.js';
import { messageSample, amSample, amEnvelope, fmSample } from '../core/modulation.js';

const CARRIER_CYCLES = 40; // per window (illustrative)

export function createModulationView(canvas) {
  const view = createView(canvas);
  const state = { type: 'am', pitch: 2, depth: 0.6, deviation: 12, animate: true, offset: 0 };

  function trace(ctx, x0, w, yMid, amp, fn, color, width = 1.6) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    const n = Math.floor(w * 1.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = yMid - fn(t + state.offset) * amp;
      if (i === 0) ctx.moveTo(x0, y); else ctx.lineTo(x0 + t * w, y);
    }
    ctx.stroke();
  }

  return {
    state,
    draw(dt) {
      if (state.animate) state.offset = (state.offset + dt * 0.08) % 1;
      const { ctx, w, h } = view;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0b0705';
      ctx.fillRect(0, 0, w, h);

      const L = 12;
      const pw = w - L - 12;
      const rowH = h / 3;
      const amber = cssVar('--amber');
      const teal = cssVar('--teal');
      const muted = cssVar('--muted');
      const hi = cssVar('--amber-hi');
      const msgHz = state.pitch;

      const rows = [
        { label: 'Message (the sound)', color: teal },
        { label: 'Carrier (steady, fast)', color: muted },
        { label: state.type === 'am' ? 'AM signal: height follows the message' : 'FM signal: frequency follows the message', color: amber },
      ];
      ctx.font = '600 11px system-ui, sans-serif';
      rows.forEach((r, i) => {
        const yMid = rowH * i + rowH / 2;
        ctx.strokeStyle = 'rgba(255,181,74,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(L, yMid); ctx.lineTo(L + pw, yMid); ctx.stroke();
        ctx.fillStyle = hi;
        ctx.textAlign = 'left';
        ctx.fillText(r.label, L + 2, rowH * i + 14);
      });

      const amp = rowH * 0.32;
      trace(ctx, L, pw, rowH * 0.5 + 6, amp, (t) => messageSample(t, msgHz), teal, 2);
      trace(ctx, L, pw, rowH * 1.5 + 6, amp, (t) => Math.cos(2 * Math.PI * CARRIER_CYCLES * t), muted, 1.2);

      const y3 = rowH * 2.5 + 6;
      if (state.type === 'am') {
        const p = { carrierHz: CARRIER_CYCLES, messageHz: msgHz, depth: state.depth };
        const scale = amp / Math.max(1, 1 + state.depth);
        trace(ctx, L, pw, y3, scale, (t) => amSample(t, p), amber, 1.2);
        // dashed envelope
        ctx.setLineDash([5, 4]);
        for (const s of [1, -1]) trace(ctx, L, pw, y3, scale * s, (t) => amEnvelope(t, p), hi, 1.2);
        ctx.setLineDash([]);
      } else {
        const p = { carrierHz: CARRIER_CYCLES, messageHz: msgHz, deviationHz: state.deviation };
        trace(ctx, L, pw, y3, amp, (t) => fmSample(t, p), amber, 1.2);
      }
    },
  };
}
