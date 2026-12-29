/**
 * Vintage slide-rule tuning dial (canvas) plus the tuning knob.
 * Rendering and pointer handling only: frequency rules live in core/tuning.js.
 */

import { createView, cssVar } from '../utils/canvas.js';
import { niceTicks } from '../core/ticks.js';
import { splitFrequency, unitFactor } from '../core/units.js';
import { positionToFrequency, frequencyToPosition, snapToRaster, stepFrequency } from '../core/tuning.js';

const PAD = 26; // horizontal padding inside the glass, in CSS px

export function createDial({ root, canvas, knob, rotor, onTune }) {
  const view = createView(canvas);
  let band = null;
  let stations = [];
  let target = 0.5;   // where the needle should be (0..1)
  let shown = 0.5;    // where it is drawn (eases toward target)
  let dragging = false;
  const colors = {};
  const readColors = () => {
    colors.amber = cssVar('--amber');
    colors.amberHi = cssVar('--amber-hi');
    colors.dim = cssVar('--amber-dim');
    colors.needle = cssVar('--needle');
    colors.muted = cssVar('--muted');
  };
  readColors();

  const posFromEvent = (e) => {
    const r = canvas.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left - PAD) / (r.width - 2 * PAD)));
  };

  const tuneToPos = (pos) => {
    if (!band) return;
    const hz = snapToRaster(positionToFrequency(pos, band), band, 'fine');
    target = frequencyToPosition(hz, band);
    shown = target; // follow the pointer exactly while dragging
    onTune(hz);
  };

  // --- pointer: drag the glass ---
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    root.focus({ preventScroll: true });
    tuneToPos(posFromEvent(e));
  });
  canvas.addEventListener('pointermove', (e) => { if (dragging) tuneToPos(posFromEvent(e)); });
  const endDrag = (e) => { dragging = false; if (e.pointerId !== undefined && canvas.hasPointerCapture?.(e.pointerId)) canvas.releasePointerCapture(e.pointerId); };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // --- pointer: turn the knob (relative drag) ---
  let knobStart = null;
  knob.addEventListener('pointerdown', (e) => {
    knob.setPointerCapture(e.pointerId);
    knobStart = { x: e.clientX, pos: target };
  });
  knob.addEventListener('pointermove', (e) => {
    if (!knobStart) return;
    tuneToPos(knobStart.pos + (e.clientX - knobStart.x) / 320);
  });
  const endKnob = () => { knobStart = null; };
  knob.addEventListener('pointerup', endKnob);
  knob.addEventListener('pointercancel', endKnob);

  // --- wheel over dial or knob: one regular step per notch ---
  const wheel = (e) => {
    if (!band) return;
    e.preventDefault();
    const dir = e.deltaY < 0 || e.deltaX > 0 ? 1 : -1;
    onTune(stepFrequency(currentHz(), band, dir, e.shiftKey ? 'fine' : 'step'));
  };
  canvas.addEventListener('wheel', wheel, { passive: false });
  knob.addEventListener('wheel', wheel, { passive: false });

  // --- keyboard (slider semantics on the wrapper) ---
  root.addEventListener('keydown', (e) => {
    if (!band) return;
    let hz = null;
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (dir) hz = stepFrequency(currentHz(), band, dir, e.shiftKey ? 'fine' : 'step');
    else if (e.key === 'PageUp') hz = stepFrequency(currentHz(), band, 1, 'coarse');
    else if (e.key === 'PageDown') hz = stepFrequency(currentHz(), band, -1, 'coarse');
    else if (e.key === 'Home') hz = band.minHz;
    else if (e.key === 'End') hz = band.maxHz;
    if (hz !== null) { e.preventDefault(); onTune(hz); }
  });

  let hzNow = 0;
  const currentHz = () => hzNow;

  function drawScale(ctx, w, h) {
    const x0 = PAD;
    const x1 = w - PAD;
    const base = h * 0.66;
    const unit = band.unit;
    const f = unitFactor(unit);
    const target = Math.max(3, Math.floor((x1 - x0) / 70));
    const t = niceTicks(band.minHz / f, band.maxHz / f, target);
    const xOf = (v) => x0 + ((v * f - band.minHz) / (band.maxHz - band.minHz)) * (x1 - x0);

    ctx.lineCap = 'round';
    // baseline
    ctx.strokeStyle = colors.dim;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(x1, base); ctx.stroke();

    ctx.strokeStyle = colors.dim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const v of t.minor) { const x = xOf(v); ctx.moveTo(x, base); ctx.lineTo(x, base - 9); }
    ctx.stroke();

    ctx.strokeStyle = colors.amber;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (const v of t.major) { const x = xOf(v); ctx.moveTo(x, base); ctx.lineTo(x, base - 20); }
    ctx.stroke();

    ctx.fillStyle = colors.amberHi;
    ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    for (const v of t.major) {
      const { text } = splitFrequency(v * f, { unit, decimals: 4, minDecimals: 0 });
      ctx.fillText(text, xOf(v), base + 20);
    }
    ctx.fillStyle = colors.muted;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(unit, w - 8, h - 8);
    ctx.textAlign = 'left';
    ctx.fillText(band.short + ' · ' + band.modulation, 10, h - 8);

    // printed station notches (like names on an old dial)
    ctx.fillStyle = colors.amber;
    for (const s of stations) {
      const x = x0 + ((s.hz - band.minHz) / (band.maxHz - band.minHz)) * (x1 - x0);
      ctx.beginPath(); ctx.moveTo(x - 4, 14); ctx.lineTo(x + 4, 14); ctx.lineTo(x, 23); ctx.closePath(); ctx.fill();
    }
  }

  function draw(dt) {
    if (!band) return;
    const { ctx, w, h } = view;
    shown += (target - shown) * (dragging || knobStart ? 1 : Math.min(1, dt * 14));
    if (Math.abs(target - shown) < 0.0002) shown = target;

    // backlit glass
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3b2610'); g.addColorStop(0.55, '#2a1a0b'); g.addColorStop(1, '#150c05');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * shown, h * 0.55, 4, w * shown, h * 0.55, w * 0.35);
    glow.addColorStop(0, 'rgba(255,170,60,0.28)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    drawScale(ctx, w, h);

    // needle
    const nx = PAD + shown * (w - 2 * PAD);
    ctx.save();
    ctx.shadowColor = colors.needle;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = colors.needle;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(nx, 6); ctx.lineTo(nx, h - 6); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = colors.needle;
    ctx.beginPath(); ctx.arc(nx, 6, 4, 0, Math.PI * 2); ctx.fill();

    // glass vignette
    const v = ctx.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(255,255,255,0.07)'); v.addColorStop(0.3, 'rgba(255,255,255,0)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);

    rotor.style.transform = `rotate(${shown * 720}deg)`;
  }

  return {
    setBand(b, st) { band = b; stations = st; },
    /** Move to a frequency; the needle glides unless the user is dragging. */
    setFrequency(hz, { jump = false } = {}) {
      hzNow = hz;
      if (!band) return;
      target = frequencyToPosition(hz, band);
      if (jump) shown = target;
      root.setAttribute('aria-valuemin', String(band.minHz));
      root.setAttribute('aria-valuemax', String(band.maxHz));
      root.setAttribute('aria-valuenow', String(hz));
      const { text, unit } = splitFrequency(hz, { unit: band.unit, decimals: band.decimals, minDecimals: band.minDecimals });
      root.setAttribute('aria-valuetext', `${text} ${unit}`);
    },
    draw,
    refreshColors: readColors,
  };
}
