// Canvas drawing for widgets.
//  Stage: a responsive, high-DPI canvas with draggable handles that work with mouse and touch.
//  Plot:  maps data coordinates to pixels and draws grids, axes, arrows and labels.

import { h, palette, onThemeChange, clamp } from './kit.js';

export class Stage {
  /**
   * @param parent element to append the canvas to
   * @param opts.aspect height / width
   * @param opts.minHeight, opts.maxHeight in CSS pixels
   * @param opts.draw (ctx, stage) => void, called on every redraw
   */
  constructor(parent, { aspect = 0.62, minHeight = 220, maxHeight = 560, draw = null, label = '' } = {}) {
    this.aspect = aspect;
    this.minHeight = minHeight;
    this.maxHeight = maxHeight;
    this.draw = draw;
    this.handles = [];
    this.onClick = null;      // (p, event) => void, for taps / clicks not on a handle
    this.onHover = null;      // (p | null) => void
    this.onResize = null;     // (width, height) => void
    this.canvas = h('canvas', { class: 'stage-canvas', role: 'img', 'aria-label': label || null });
    parent.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.colors = palette();
    this.width = 0;
    this.height = 0;
    this.raf = 0;
    this.drag = null;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(parent);
    this.offTheme = onThemeChange((c) => { this.colors = c; this.onTheme?.(c); this.redraw(); });
    this.bindPointer();
    this.ready = false;
    this.resize();
    // First draw after the widget's mount code has finished defining everything draw() uses.
    queueMicrotask(() => { this.ready = true; this.drawNow(); });
    // Canvas text does not re-render when a web font arrives, so draw again once fonts have loaded.
    document.fonts?.ready.then(() => { if (!this.destroyed) this.redraw(); });
  }

  resize() {
    const w = Math.floor(this.canvas.parentElement.clientWidth);
    if (!w || w === this.width) return;
    const hgt = Math.round(clamp(w * this.aspect, this.minHeight, this.maxHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.dpr = dpr;
    this.width = w;
    this.height = hgt;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(hgt * dpr);
    this.canvas.style.height = `${hgt}px`;
    this.onResize?.(w, hgt);
    this.drawNow();
  }

  /** Schedule a redraw on the next animation frame (coalesces many calls). */
  redraw() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.drawNow(); });
  }

  drawNow() {
    if (!this.width || !this.ready) return;
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this.draw?.(ctx, this);
  }

  /**
   * Register a draggable handle.
   * pos(): [px, py] in canvas pixels (or null if hidden); move(px, py, event); start?(), end?()
   */
  addHandle(handle) {
    this.handles.push({ radius: 11, ...handle });
    return handle;
  }

  local(e) {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  hit([x, y], pointerType) {
    const extra = pointerType === 'touch' || pointerType === 'pen' ? 14 : 4;
    let best = null;
    let bestD = Infinity;
    for (const hd of this.handles) {
      if (hd.enabled && !hd.enabled()) continue;
      const p = hd.pos();
      if (!p) continue;
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d <= hd.radius + extra && d < bestD) { best = hd; bestD = d; }
    }
    // Handles may also define a custom hit test (e.g. "anywhere on this line").
    if (!best) best = this.handles.find((hd) => hd.hitTest?.(x, y, extra)) || null;
    return best;
  }

  bindPointer() {
    const c = this.canvas;
    // Block page scrolling only when a touch starts on a handle, so the page still scrolls past the canvas.
    this.onTouchStart = (e) => {
      const t = e.touches[0];
      if (t && this.hit(this.local(t), 'touch')) e.preventDefault();
    };
    c.addEventListener('touchstart', this.onTouchStart, { passive: false });

    c.addEventListener('pointerdown', (e) => {
      const p = this.local(e);
      const target = this.hit(p, e.pointerType);
      if (target) {
        e.preventDefault();
        c.setPointerCapture(e.pointerId);
        // Keep the grab offset, so the handle doesn't jump to the pointer.
        const hp = target.hitTest ? null : target.pos();
        const off = hp ? [hp[0] - p[0], hp[1] - p[1]] : [0, 0];
        this.drag = { target, id: e.pointerId, off };
        target.start?.(p);
        c.style.cursor = 'grabbing';
        this.redraw();
      } else if (this.onClick) {
        this.onClick(p, e);
        this.redraw();
      }
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.local(e);
      if (this.drag && this.drag.id === e.pointerId) {
        const { off } = this.drag;
        this.drag.target.move(p[0] + off[0], p[1] + off[1], e);
        this.redraw();
        return;
      }
      if (e.pointerType === 'mouse') {
        c.style.cursor = this.hit(p, 'mouse') ? 'grab' : (this.onClick ? 'crosshair' : 'default');
      }
      if (this.onHover) { this.onHover(p); this.redraw(); }
    });
    const end = (e) => {
      if (this.drag && this.drag.id === e.pointerId) {
        this.drag.target.end?.();
        this.drag = null;
        c.style.cursor = 'grab';
        this.redraw();
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => { if (!this.drag && this.onHover) { this.onHover(null); this.redraw(); } });
  }

  destroy() {
    this.destroyed = true;
    this.ro.disconnect();
    this.offTheme();
    cancelAnimationFrame(this.raf);
  }
}

/* ---------- Plot: data <-> pixel mapping ---------- */

export class Plot {
  /**
   * @param x [min, max] data range, y [min, max]
   * @param pad { l, r, t, b } pixels around the plotting area (room for tick labels)
   * @param equal keep one data unit the same length on both axes (for geometry)
   */
  constructor({ x, y, pad = { l: 40, r: 12, t: 12, b: 32 }, equal = false }) {
    this.xr = x.slice();
    this.yr = y.slice();
    this.pad = { l: 40, r: 12, t: 12, b: 32, ...pad };
    this.equal = equal;
  }

  /** Recompute the mapping for a canvas of w × h CSS pixels. */
  layout(w, h) {
    const { l, r, t, b } = this.pad;
    this.left = l; this.top = t;
    this.w = Math.max(10, w - l - r);
    this.h = Math.max(10, h - t - b);
    let [x0, x1] = this.xr;
    let [y0, y1] = this.yr;
    if (this.equal) {
      // Expand whichever range is too small so that units are square, keeping the centre.
      const sx = this.w / (x1 - x0);
      const sy = this.h / (y1 - y0);
      if (sx > sy) { const cx = (x0 + x1) / 2; const half = this.w / sy / 2; x0 = cx - half; x1 = cx + half; }
      else { const cy = (y0 + y1) / 2; const half = this.h / sx / 2; y0 = cy - half; y1 = cy + half; }
    }
    this.x0 = x0; this.x1 = x1; this.y0 = y0; this.y1 = y1;
    this.sx = this.w / (x1 - x0);
    this.sy = this.h / (y1 - y0);
    return this;
  }

  X(x) { return this.left + (x - this.x0) * this.sx; }
  Y(y) { return this.top + this.h - (y - this.y0) * this.sy; }
  ix(px) { return this.x0 + (px - this.left) / this.sx; }
  iy(py) { return this.y0 + (this.top + this.h - py) / this.sy; }
  inside(px, py) { return px >= this.left && px <= this.left + this.w && py >= this.top && py <= this.top + this.h; }

  clip(ctx) {
    ctx.beginPath();
    ctx.rect(this.left, this.top, this.w, this.h);
    ctx.clip();
  }

  /** Background, grid lines, axes and tick labels. */
  frame(ctx, c, { xLabel = '', yLabel = '', xTicks = 6, yTicks = 5, axesAtZero = false, grid = true, xFmt = null, yFmt = null, background = true, step = 0, axisNumbers = false } = {}) {
    const L = this.left, T = this.top, W = this.w, H = this.h;
    if (background) {
      ctx.fillStyle = c.bg;
      ctx.fillRect(L, T, W, H);
    }
    const xt = step ? stepTicks(this.x0, this.x1, step) : niceTicks(this.x0, this.x1, xTicks);
    const yt = step ? stepTicks(this.y0, this.y1, step) : niceTicks(this.y0, this.y1, yTicks);
    ctx.lineWidth = 1;
    if (grid) {
      ctx.strokeStyle = c.grid;
      ctx.beginPath();
      for (const v of xt) { const px = Math.round(this.X(v)) + 0.5; ctx.moveTo(px, T); ctx.lineTo(px, T + H); }
      for (const v of yt) { const py = Math.round(this.Y(v)) + 0.5; ctx.moveTo(L, py); ctx.lineTo(L + W, py); }
      ctx.stroke();
    }
    ctx.strokeStyle = c.axis;
    ctx.beginPath();
    if (axesAtZero) {
      if (this.y0 <= 0 && this.y1 >= 0) { const py = Math.round(this.Y(0)) + 0.5; ctx.moveTo(L, py); ctx.lineTo(L + W, py); }
      if (this.x0 <= 0 && this.x1 >= 0) { const px = Math.round(this.X(0)) + 0.5; ctx.moveTo(px, T); ctx.lineTo(px, T + H); }
    } else {
      ctx.moveTo(L + 0.5, T); ctx.lineTo(L + 0.5, T + H + 0.5); ctx.lineTo(L + W, T + H + 0.5);
    }
    ctx.stroke();

    ctx.fillStyle = c.muted;
    ctx.font = `11px ${c.fontUi}`;
    const xf = xFmt || tickFormatter(xt);
    const yf = yFmt || tickFormatter(yt);
    if (axisNumbers && axesAtZero) {
      // Small numbers along the zero axes (for geometry plots with no margins).
      const ox = this.X(0);
      const oy = this.Y(0);
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const v of xt) if (v !== 0 && this.X(v) > L + 8 && this.X(v) < L + W - 8) ctx.fillText(xf(v), this.X(v), oy + 4);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (const v of yt) if (v !== 0 && this.Y(v) > T + 8 && this.Y(v) < T + H - 8) ctx.fillText(yf(v), ox - 5, this.Y(v));
    }
    if (this.pad.b >= 18) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const v of xt) ctx.fillText(xf(v), this.X(v), T + H + 5);
    }
    if (this.pad.l >= 20) {
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      for (const v of yt) ctx.fillText(yf(v), L - 6, this.Y(v));
    }
    ctx.font = `600 11.5px ${c.fontUi}`;
    ctx.fillStyle = c.text2 || c.muted;
    if (xLabel) { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(xLabel, L + W - 4, T + H - 4); }
    if (yLabel) { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(yLabel, L + 6, T + 5); }
  }
}

/** Round tick positions: steps of 1, 2 or 5 × 10^k. */
export function niceTicks(min, max, count = 5) {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out;
}

function stepTicks(min, max, step) {
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return out;
}

function tickFormatter(ticks) {
  const step = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : 1;
  const dp = Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));
  return (v) => v.toFixed(dp).replace('-', '−');
}

/* ---------- Drawing helpers ---------- */

export function line(ctx, x0, y0, x1, y1, { color, width = 2, dash = null, cap = 'round' } = {}) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = cap;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.restore();
}

/** Arrow from (x0, y0) to (x1, y1) in pixels. */
export function arrow(ctx, x0, y0, x1, y1, { color, width = 2.5, head = 10, dash = null } = {}) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const ux = dx / len;
  const uy = dy / len;
  const hl = Math.min(head, len * 0.6);
  const bx = x1 - ux * hl;
  const by = y1 - uy * hl;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(bx + ux * 1, by + uy * 1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(bx - uy * hl * 0.5, by + ux * hl * 0.5);
  ctx.lineTo(bx + uy * hl * 0.5, by - ux * hl * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function dot(ctx, x, y, r, { fill = null, stroke = null, width = 2 } = {}) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

/** A draggable handle: filled circle with a white rim, slightly larger when active. */
export function handleDot(ctx, x, y, color, c, active = false) {
  dot(ctx, x, y, active ? 9 : 7.5, { fill: color, stroke: c.bg, width: 2.5 });
  if (active) dot(ctx, x, y, 14, { stroke: color, width: 1.5 });
}

/** Text with a halo so it stays legible over lines and heatmaps. */
export function label(ctx, text, x, y, { color, font = null, align = 'left', baseline = 'middle', halo = null, c = null } = {}) {
  const pal = c || palette();
  ctx.save();
  ctx.font = font || `600 12.5px ${pal.fontUi}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = halo || pal.bg;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || pal.text;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Plot y = f(x) across the plot's x range. */
export function curve(ctx, plot, f, { color, width = 2.5, dash = null, samples = null } = {}) {
  const n = samples || Math.max(60, Math.round(plot.w / 2));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= n; i++) {
    const x = plot.x0 + ((plot.x1 - plot.x0) * i) / n;
    const y = f(x);
    if (!Number.isFinite(y)) { started = false; continue; }
    const py = plot.Y(y);
    if (!started) { ctx.moveTo(plot.X(x), py); started = true; } else ctx.lineTo(plot.X(x), py);
  }
  ctx.stroke();
  ctx.restore();
}

/** A five-pointed star marker (used for "the best answer"). */
export function star(ctx, x, y, r, { fill, stroke = null, width = 1.5 } = {}) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
