// Heatmaps of a function of two variables, with contour lines, for loss surfaces.
// Colour is the viridis scale (perceptually even, colour-blind safe); contours are equal-height lines.

const VIRIDIS = ['#440154', '#472c7a', '#3b518b', '#2c718e', '#21908d', '#27ad81', '#5cc863', '#aadc32', '#fde725']
  .map((hx) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16)));

/** t in [0, 1] -> [r, g, b] */
export function viridis(t) {
  const x = Math.min(1, Math.max(0, t)) * (VIRIDIS.length - 1);
  const i = Math.min(VIRIDIS.length - 2, Math.floor(x));
  const f = x - i;
  const a = VIRIDIS[i];
  const b = VIRIDIS[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

export function viridisCss(t, alpha = 1) {
  const [r, g, b] = viridis(t);
  return `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${alpha})`;
}

/**
 * Render f(x, y) over the plot area into an offscreen canvas (one cell per CSS pixel).
 * @param plot a laid-out Plot
 * @param f (x, y) => number
 * @param levels number of contour bands
 * @param scale 'log' (good for losses, which span orders of magnitude) or 'linear'
 * @returns { canvas, min, max, argmin: [x, y], norm: v => t }
 */
export function renderHeatmap(plot, f, { levels = 14, scale = 'log', fade = 0 } = {}) {
  const W = Math.max(1, Math.round(plot.w));
  const H = Math.max(1, Math.round(plot.h));
  const vals = new Float64Array(W * H);
  let min = Infinity;
  let max = -Infinity;
  let argmin = [0, 0];
  for (let j = 0; j < H; j++) {
    const y = plot.iy(plot.top + j + 0.5);
    for (let i = 0; i < W; i++) {
      const x = plot.ix(plot.left + i + 0.5);
      const v = f(x, y);
      vals[j * W + i] = v;
      if (v < min) { min = v; argmin = [x, y]; }
      if (v > max) max = v;
    }
  }
  const span = max - min || 1;
  const delta = span * 2e-3;
  const lo = Math.log(delta);
  const hi = Math.log(span + delta);
  const norm = scale === 'log'
    ? (v) => (Math.log(Math.max(0, v - min) + delta) - lo) / (hi - lo)
    : (v) => (v - min) / span;

  const bands = new Int16Array(W * H);
  const ts = new Float32Array(W * H);
  for (let k = 0; k < vals.length; k++) {
    const t = norm(vals[k]);
    ts[k] = t;
    bands[k] = Math.min(levels - 1, Math.floor(t * levels));
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      let [r, g, b] = viridis(ts[k] * (1 - fade) + fade * 0.5);
      const edge = (i > 0 && bands[k - 1] !== bands[k]) || (j > 0 && bands[k - W] !== bands[k]);
      if (edge) { r = r * 0.55 + 255 * 0.45; g = g * 0.55 + 255 * 0.45; b = b * 0.55 + 255 * 0.45; }
      const o = k * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, min, max, argmin, norm };
}

/** Draw a rendered heatmap into the plot area. */
export function drawHeatmap(ctx, plot, hm) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(hm.canvas, plot.left, plot.top, plot.w, plot.h);
  ctx.restore();
}
