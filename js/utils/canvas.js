export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Keep a canvas crisp at any size and pixel ratio. Drawing code works in CSS
 * pixels (view.w × view.h); the backing store is scaled by the device ratio.
 */
export function createView(canvas) {
  const view = {
    canvas,
    ctx: canvas.getContext('2d'),
    w: 300, h: 150, dpr: 1,
    listeners: [],
    onResize(fn) { this.listeners.push(fn); },
  };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.w = r.width;
    view.h = r.height;
    const bw = Math.round(r.width * view.dpr);
    const bh = Math.round(r.height * view.dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    view.ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    view.listeners.forEach((fn) => fn(view));
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  return view;
}

/** Rounded rectangle path (works in browsers without ctx.roundRect). */
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
