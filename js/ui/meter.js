/**
 * Analogue-style meter with simple ballistics (fast attack, slow release).
 * Two scales: simulated S-units for the receiver, dBFS for the analyzer.
 */

import { createView, cssVar } from '../utils/canvas.js';

const SCALES = {
  s: {
    // S1…S9 then +20 and +40 dB over S9, positioned on the 0..1 scale
    ticks: [
      { at: 0.75 * (1 / 9), label: '1' }, { at: 0.75 * (3 / 9), label: '3' }, { at: 0.75 * (5 / 9), label: '5' },
      { at: 0.75 * (7 / 9), label: '7' }, { at: 0.75, label: '9' }, { at: 0.875, label: '+20' }, { at: 1, label: '+40' },
    ],
    title: 'S',
  },
  level: {
    ticks: [-60, -48, -36, -24, -12, 0].map((db) => ({ at: (db + 60) / 60, label: String(db) })),
    title: 'dBFS',
  },
};

export function createMeter(canvas) {
  const view = createView(canvas);
  let scale = 'level';
  let target = 0;
  let value = 0;
  let active = true;

  return {
    setScale(name) { scale = name; },
    setValue(v) { target = Math.min(1, Math.max(0, v)); },
    setActive(on) { active = on; if (!on) target = 0; },
    draw(dt) {
      const { ctx, w, h } = view;
      const rate = target > value ? 18 : 3.5;
      value += (target - value) * Math.min(1, dt * rate);

      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2c1d0d'); bg.addColorStop(1, '#150d06');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 1.02;
      const r = Math.min(w * 0.46, h * 0.86);
      const a0 = Math.PI * 1.17;
      const a1 = Math.PI * 1.83;
      const ang = (u) => a0 + (a1 - a0) * u;

      ctx.lineCap = 'round';
      ctx.strokeStyle = cssVar('--amber-dim');
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();

      // red "over" zone
      const overStart = scale === 's' ? 0.75 : 0.8;
      ctx.strokeStyle = cssVar('--needle');
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r, ang(overStart), a1); ctx.stroke();

      ctx.fillStyle = cssVar('--amber-hi');
      ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = cssVar('--amber');
      ctx.lineWidth = 1.5;
      for (const t of SCALES[scale].ticks) {
        const a = ang(t.at);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
        ctx.fillText(t.label, cx + Math.cos(a) * (r - 21), cy + Math.sin(a) * (r - 21));
      }
      ctx.fillStyle = cssVar('--muted');
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(SCALES[scale].title, cx, h * 0.74);

      // needle
      const a = ang(active ? value : 0);
      ctx.save();
      ctx.strokeStyle = cssVar('--needle');
      ctx.shadowColor = cssVar('--needle');
      ctx.shadowBlur = 6;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r * 0.28), cy + Math.sin(a) * (r * 0.28));
      ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#3b2b1c';
      ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
    },
  };
}
