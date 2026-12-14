// Lesson 3: Derivatives and gradient descent.
// Builds on lesson 1 (loss, parameters, parameter space, loss surface) and lesson 2 (vectors, dot product).
// Introduces: derivative, tangent, chain rule, gradient descent, learning rate, hyperparameter,
// local minimum, partial derivative, gradient, saddle point, convergence, numerical gradient.

import { m, M } from '../js/tex.js';
import { part, term, callout, widget, code } from '../js/ui.js';
import { frame, panels, slider, toggle, button, segmented, readout, fmt, alpha, clamp, h, animate } from '../js/widgets/kit.js';
import { Stage, Plot, line, arrow, dot, handleDot, label, curve, star } from '../js/widgets/canvas.js';
import { renderHeatmap, drawHeatmap } from '../js/widgets/heatmap.js';
import { revision, moments, mseFromMoments, mseGrad, leastSquares } from '../js/lib/data.js';

/* ------------------------------------------------------------------------ */
/* Widget 1: from secant to tangent                                          */
/* ------------------------------------------------------------------------ */

const SLOPE_FNS = {
  square: { label: 'x²', f: (x) => x * x, d: (x) => 2 * x, y: [-1.5, 9.5], x0: 1 },
  cubic: { label: 'x³ − 3x', f: (x) => x ** 3 - 3 * x, d: (x) => 3 * x * x - 3, y: [-6, 6], x0: -0.5 },
  sine: { label: 'sin x', f: Math.sin, d: Math.cos, y: [-1.6, 1.6], x0: 0.6 },
};

function mountSlope(host) {
  const START = { fn: 'square', x0: 1, h: 1.5, tangent: false };
  const st = { ...START };
  const fnDef = () => SLOPE_FNS[st.fn];

  const f = frame(host, {
    title: 'The slope at a point',
    onReset: () => { Object.assign(st, START); seg.set(st.fn); hS.set(st.h); tT.set(st.tangent); update(); },
    caption: `<strong>Try this</strong><ul>
      <li>The magenta line passes through two points on the curve, a distance <i>h</i> apart. Its slope is rise ÷ run.</li>
      <li>Shrink <i>h</i> towards zero. The two points merge, and the line settles onto the curve's direction at that point. Its slope settles too: that limit is the <b>derivative</b>.</li>
      <li>Switch on the tangent to see the exact answer. Drag the teal point: where is the slope zero? Positive? Negative?</li></ul>`,
  });
  const plot = new Plot({ x: [-3, 3], y: fnDef().y, pad: { l: 34, r: 10, t: 10, b: 26 } });
  const stage = new Stage(f.stage, { aspect: 0.55, minHeight: 260, maxHeight: 400, draw, label: 'A curve with a secant line through two points' });
  stage.addHandle({
    pos: () => [plot.X(st.x0), plot.Y(fnDef().f(st.x0))],
    move: (px) => { st.x0 = Math.round(clamp(plot.ix(px), -2.8, 2.8) * 100) / 100; update(); },
  });

  const seg = segmented(Object.entries(SLOPE_FNS).map(([value, d]) => ({ value, label: d.label })), st.fn, (v) => { st.fn = v; st.x0 = SLOPE_FNS[v].x0; plot.yr = SLOPE_FNS[v].y; update(); }, { label: 'f(x) =' });
  const hS = slider({ label: { tex: 'h', aria: 'h, the run' }, min: 0.001, max: 2, value: st.h, scale: 'log', format: (v) => fmt(v, v < 0.01 ? 3 : 2), onInput: (v) => { st.h = v; update(); }, color: 'var(--c-magenta)' });
  const tT = toggle('Show tangent', st.tangent, (v) => { st.tangent = v; update(); });
  f.controls.append(seg.el, hS.el, tT.el);

  const rX = readout({ tex: 'x' });
  const rSec = readout({ tex: '\\dfrac{f(x+h) - f(x)}{h}' }, { cls: 'big' });
  const rDer = readout({ tex: "f'(x)" }, { cls: 'big' });
  const rGap = readout('Difference');
  f.readouts.append(rX.el, rSec.el, rDer.el, rGap.el);

  function update() {
    const { f: fn, d } = fnDef();
    const sec = (fn(st.x0 + st.h) - fn(st.x0)) / st.h;
    rX.set(fmt(st.x0, 2));
    rSec.set(fmt(sec, 4));
    rDer.set(st.tangent ? fmt(d(st.x0), 4) : '?');
    rGap.set(st.tangent ? fmt(sec - d(st.x0), 4) : '—');
    stage.redraw();
  }

  function draw(ctx, s) {
    const c = s.colors;
    const { f: fn, d } = fnDef();
    plot.layout(s.width, s.height);
    plot.frame(ctx, c, { axesAtZero: true, xLabel: 'x', yLabel: 'f(x)' });
    ctx.save();
    plot.clip(ctx);
    curve(ctx, plot, fn, { color: c.text, width: 2.5 });
    const x0 = st.x0;
    const y0 = fn(x0);
    const x1 = x0 + st.h;
    const y1 = fn(x1);
    const sec = (y1 - y0) / st.h;
    const L = (x, slope) => y0 + slope * (x - x0);
    line(ctx, plot.X(plot.x0), plot.Y(L(plot.x0, sec)), plot.X(plot.x1), plot.Y(L(plot.x1, sec)), { color: c.magenta, width: 2.2 });
    if (st.tangent) line(ctx, plot.X(plot.x0), plot.Y(L(plot.x0, d(x0))), plot.X(plot.x1), plot.Y(L(plot.x1, d(x0))), { color: c.green, width: 2, dash: [6, 5] });
    // Rise and run
    if (plot.X(x1) - plot.X(x0) > 14) {
      line(ctx, plot.X(x0), plot.Y(y0), plot.X(x1), plot.Y(y0), { color: c.muted, width: 1.5, dash: [3, 3] });
      line(ctx, plot.X(x1), plot.Y(y0), plot.X(x1), plot.Y(y1), { color: c.muted, width: 1.5, dash: [3, 3] });
      label(ctx, 'run = h', (plot.X(x0) + plot.X(x1)) / 2, plot.Y(y0) + (y1 >= y0 ? 12 : -12), { color: c.muted, align: 'center', c });
      label(ctx, 'rise', plot.X(x1) + 6, (plot.Y(y0) + plot.Y(y1)) / 2, { color: c.muted, c });
    }
    dot(ctx, plot.X(x1), plot.Y(y1), 5.5, { fill: c.magenta, stroke: c.bg, width: 2 });
    ctx.restore();
    handleDot(ctx, plot.X(x0), plot.Y(y0), c.teal, c, s.drag != null);
  }

  update();
  return () => stage.destroy();
}

/* ------------------------------------------------------------------------ */
/* Widget 2: gradient descent in one dimension                               */
/* ------------------------------------------------------------------------ */

const f1 = (x) => 0.1 * x ** 4 - 0.8 * x ** 2 + 0.35 * x + 2;
const d1 = (x) => 0.4 * x ** 3 - 1.6 * x + 0.35;

function mountDescent1D(host) {
  const START = { x0: 2.9, lr: 0.05 };
  const st = { x0: START.x0, lr: START.lr, path: [START.x0], status: '' };
  let runner = null;

  const f = frame(host, {
    title: 'Rolling downhill in one dimension',
    onReset: () => { stop(); st.x0 = START.x0; st.lr = START.lr; lrS.set(st.lr); restart(); },
    caption: `<strong>Try this</strong><ol>
      <li>Press <em>Step</em> a few times. Each step moves against the slope, by the slope times the learning rate. Steps shrink as the ground flattens.</li>
      <li>Press <em>Run</em>. It settles in the right-hand valley, though the left one is deeper: a <b>local minimum</b>. Drag the start point to the left side and run again.</li>
      <li>Now restart from the right with learning rates of 0.4, 0.5, 0.8 and 1.1. Bigger steps overshoot. At 0.5 one lucky overshoot jumps the hump into the deeper valley; at 0.8 it bounces about forever without settling; at 1.1 it flies off.</li></ol>`,
  });
  const plot = new Plot({ x: [-3.3, 3.3], y: [-0.8, 6.5], pad: { l: 34, r: 10, t: 10, b: 26 } });
  const stage = new Stage(f.stage, { aspect: 0.5, minHeight: 250, maxHeight: 380, draw, label: 'A curve with two valleys and a ball descending it' });
  stage.addHandle({
    pos: () => (st.path.length === 1 ? [plot.X(st.x0), plot.Y(f1(st.x0))] : null),
    move: (px) => { st.x0 = Math.round(clamp(plot.ix(px), -3.2, 3.2) * 100) / 100; restart(); },
  });
  stage.onClick = (p) => { if (plot.inside(...p)) { stop(); st.x0 = Math.round(clamp(plot.ix(p[0]), -3.2, 3.2) * 100) / 100; restart(); } };

  const lrS = slider({ label: 'Learning rate η', min: 0.005, max: 1.2, value: st.lr, scale: 'log', format: (v) => fmt(v, 3), onInput: (v) => { st.lr = v; restart(); } });
  const stepBtn = button('Step', () => { stop(); step(); }, {});
  const runBtn = button('▶ Run', () => (runner ? stop() : run()), { primary: true });
  f.controls.append(lrS.el, h('div', { class: 'ctl-group' }, stepBtn, runBtn, button('Restart', () => { stop(); restart(); }, { ghost: true })));

  const rN = readout('Steps');
  const rX = readout({ tex: 'x' });
  const rF = readout({ tex: 'f(x)' });
  const rD = readout({ tex: "f'(x)\\ \\text{(slope)}" });
  const rS = readout({ tex: "-\\eta\\, f'(x)\\ \\text{(next step)}" }, { cls: 'big' });
  const status = h('div', { class: 'widget-status' });
  f.readouts.append(rN.el, rX.el, rF.el, rD.el, rS.el, h('div', { class: 'readout wide', style: { background: 'none', border: 'none', padding: '0 2px' } }, status));

  const cur = () => st.path[st.path.length - 1];

  function restart() {
    st.path = [st.x0];
    st.status = '';
    update();
  }

  function step() {
    if (st.status === 'diverged') return false;
    const x = cur();
    const nx = x - st.lr * d1(x);
    st.path.push(nx);
    if (!Number.isFinite(nx) || Math.abs(nx) > 40) st.status = 'diverged';
    else if (Math.abs(nx - x) < 1e-5) st.status = 'converged';
    else st.status = '';
    update();
    return !st.status;
  }

  function run() {
    if (st.status) restart();
    runBtn.textContent = '❚❚ Pause';
    const t0 = performance.now();
    let done = 0;
    runner = animate(() => {
      const due = Math.floor(((performance.now() - t0) / 1000) * 14) + 1; // 14 steps a second
      while (done < due) {
        done++;
        if (!step()) { stop(); return false; }
        if (st.path.length > 400) { st.status = 'stopped'; update(); stop(); return false; }
      }
      return true;
    });
  }

  function stop() {
    runner?.stop();
    runner = null;
    runBtn.textContent = '▶ Run';
  }

  function update() {
    const x = cur();
    rN.set(String(st.path.length - 1));
    rX.set(fmt(x, 3));
    rF.set(fmt(f1(x), 3));
    rD.set(fmt(d1(x), 3));
    rS.set(st.status === 'diverged' ? '—' : fmtSignedPlain(-st.lr * d1(x), 3));
    status.textContent = st.status === 'diverged' ? 'Diverged: the steps grew without limit. The learning rate is too large.'
      : st.status === 'converged' ? `Converged after ${st.path.length - 1} steps${x > 0 ? ', in the shallower valley: a local minimum.' : ', at the lowest point.'}`
        : st.status === 'stopped' ? 'Stopped after 400 steps without settling: every step overshoots.' : '';
    status.className = `widget-status${st.status === 'diverged' ? ' bad' : st.status === 'converged' ? ' good' : ''}`;
    stage.redraw();
  }

  function draw(ctx, s) {
    const c = s.colors;
    plot.layout(s.width, s.height);
    plot.frame(ctx, c, { xLabel: 'x', yLabel: 'f(x)' });
    ctx.save();
    plot.clip(ctx);
    curve(ctx, plot, f1, { color: c.text, width: 2.5 });
    // Path of steps
    const pts = st.path.slice(-200);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (Math.abs(b) > 10) break;
      arrow(ctx, plot.X(a), plot.Y(f1(a)), plot.X(b), plot.Y(f1(b)), { color: alpha(c.magenta, 0.7), width: 1.6, head: 7 });
    }
    for (const p of pts) if (Math.abs(p) < 10) dot(ctx, plot.X(p), plot.Y(f1(p)), 3, { fill: c.magenta });
    const x = cur();
    if (Math.abs(x) < 10) {
      // Tangent at the current point and the next step along the x axis
      const t = 0.7;
      line(ctx, plot.X(x - t), plot.Y(f1(x) - t * d1(x)), plot.X(x + t), plot.Y(f1(x) + t * d1(x)), { color: c.green, width: 2, dash: [5, 4] });
      if (st.status !== 'diverged') {
        const nx = x - st.lr * d1(x);
        const yA = plot.top + plot.h - 12;
        arrow(ctx, plot.X(x), yA, plot.X(nx), yA, { color: c.teal, width: 2.5, head: 8 });
        line(ctx, plot.X(x), plot.Y(f1(x)), plot.X(x), yA, { color: alpha(c.teal, 0.35), width: 1, dash: [2, 3] });
      }
      dot(ctx, plot.X(x), plot.Y(f1(x)), 8, { fill: c.teal, stroke: c.bg, width: 2.5 });
    }
    ctx.restore();
  }

  update();
  return () => { stop(); stage.destroy(); };
}

/** Tick label for a log10 value: 10², 10⁻³ … (blank between whole powers). */
function powerOfTen(v) {
  if (Math.abs(v - Math.round(v)) > 1e-6) return '';
  const sup = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  return `10${String(Math.round(v)).split('').map((ch) => sup[ch]).join('')}`;
}

function fmtSignedPlain(x, d) {
  return x > 0 ? `+${fmt(x, d)}` : fmt(x, d);
}

/* ------------------------------------------------------------------------ */
/* Widget 3: gradient descent on a loss surface                              */
/* ------------------------------------------------------------------------ */

const mo = moments(revision);
const best = leastSquares(mo);

const SURFACES = {
  bowl: {
    label: 'Round bowl', x: [-3, 3], y: [-2.2, 2.2], equal: true, names: ['x', 'y'],
    f: (x, y) => x * x + y * y, g: (x, y) => [2 * x, 2 * y],
    lr: [0.01, 1.2, 0.1], start: [-2.4, 1.6], speed: 12, min: [0, 0],
  },
  valley: {
    label: 'Long valley', x: [-4, 4], y: [-2.4, 2.4], equal: true, names: ['x', 'y'],
    f: (x, y) => 0.1 * x * x + 2 * y * y, g: (x, y) => [0.2 * x, 4 * y],
    lr: [0.01, 0.6, 0.42], start: [-3.6, 1.5], speed: 12, min: [0, 0],
  },
  saddle: {
    label: 'Two valleys', x: [-1.9, 1.9], y: [-1.3, 1.3], equal: true, names: ['x', 'y'],
    f: (x, y) => (x * x - 1) ** 2 + 0.5 * y * y, g: (x, y) => [4 * x * (x * x - 1), y],
    lr: [0.005, 0.4, 0.05], start: [0, 1.2], speed: 12, min: [1, 0], mins: [[-1, 0], [1, 0]],
  },
  exam: {
    label: 'Lesson 1’s data', x: [-5, 15], y: [-10, 90], equal: false, names: ['w', 'b'],
    f: (w, b) => mseFromMoments(mo, w, b), g: (w, b) => mseGrad(mo, w, b),
    lr: [0.001, 0.035, 0.02], start: [-3, 80], speed: 300, min: [best.w, best.b],
  },
};

function mountDescent2D(host) {
  const st = { key: 'bowl', lr: 0.1, path: [], status: '', showMin: false };
  let runner = null;
  let hm = null;
  let hmKey = '';
  const S = () => SURFACES[st.key];

  const f = frame(host, {
    title: 'Descending a loss surface',
    wide: true,
    onReset: () => { stop(); choose(st.key); },
    caption: `<strong>Try this</strong> (click anywhere on the map to choose a starting point)<ul>
      <li><em>Round bowl:</em> the arrows point straight at the bottom. Raise the learning rate past 1 and it bounces outwards.</li>
      <li><em>Long valley:</em> steep across, gentle along. It zigzags across the valley and creeps along it. Lower the learning rate: the zigzag stops, but the creep gets slower.</li>
      <li><em>Two valleys:</em> the default start sits exactly on the ridge between them. Run it: descent slides down to the flat point in the middle and stops there. Then click a little to either side of the ridge and run again.</li>
      <li><em>Lesson 1's data:</em> this is the real loss surface from lesson 1. Gradient descent fits the line for you; watch the right-hand panel. Push the learning rate up to 0.03 and it blows up.</li></ul>`,
  });
  const [left, right] = panels(f.stage, ['Loss surface <span class="hint">click or tap to start there</span>', 'Loss above the lowest point <span class="hint">log scale</span>'], { ratio: 'three-two' });
  const plot = new Plot({ x: S().x, y: S().y, equal: S().equal, pad: { l: 34, r: 8, t: 8, b: 26 } });
  const stage = new Stage(left.body, { aspect: 0.72, minHeight: 280, maxHeight: 460, draw, label: 'Heatmap of a loss surface with a gradient descent path' });
  const lossPlot = new Plot({ x: [0, 50], y: [0, 1], pad: { l: 44, r: 8, t: 8, b: 26 } });
  const lossStage = new Stage(right.body, { aspect: 0.62, minHeight: 170, maxHeight: 240, draw: drawLoss, label: 'Loss against step number, on a log scale' });
  const lineLabel = h('div', { class: 'panel-label', style: { marginTop: '10px' } }, 'The line these parameters draw');
  const lineHost = h('div', {});
  right.body.append(lineLabel, lineHost);
  const linePlot = new Plot({ x: [0, 10], y: [0, 100], pad: { l: 30, r: 8, t: 8, b: 22 } });
  const lineStage = new Stage(lineHost, { aspect: 0.55, minHeight: 150, maxHeight: 200, draw: drawLine, label: 'The exam data with the current line' });

  stage.addHandle({
    pos: () => { const p = cur(); return p ? [plot.X(p[0]), plot.Y(p[1])] : null; },
    move: (px, py) => { stop(); setStart([plot.ix(px), plot.iy(py)]); },
  });
  stage.onClick = (p) => { if (plot.inside(...p)) { stop(); setStart([plot.ix(p[0]), plot.iy(p[1])]); } };

  const seg = segmented(Object.entries(SURFACES).map(([value, d]) => ({ value, label: d.label })), st.key, (v) => { stop(); choose(v); }, { label: 'Surface' });
  let lrS = null;
  const lrHost = h('div', { style: { display: 'contents' } });
  const stepBtn = button('Step', () => { stop(); step(); });
  const runBtn = button('▶ Run', () => (runner ? stop() : run()), { primary: true });
  const minT = toggle('Mark the minimum', st.showMin, (v) => { st.showMin = v; stage.redraw(); });
  f.controls.append(seg.el, lrHost, h('div', { class: 'ctl-group' }, stepBtn, runBtn), minT.el);

  const rN = readout('Steps');
  const rP = readout('Position');
  const rL = readout('Loss', { cls: 'big' });
  const rG = readout({ tex: '\\lVert \\nabla L \\rVert\\ \\text{(steepness)}' });
  const status = h('div', { class: 'widget-status' });
  f.readouts.append(rN.el, rP.el, rL.el, rG.el, h('div', { class: 'readout wide', style: { background: 'none', border: 'none', padding: '0 2px' } }, status));

  const cur = () => st.path[st.path.length - 1];

  function choose(key) {
    st.key = key;
    const s = S();
    plot.xr = s.x; plot.yr = s.y; plot.equal = s.equal;
    hmKey = '';
    st.lr = s.lr[2];
    lrS = slider({ label: 'Learning rate η', min: s.lr[0], max: s.lr[1], value: st.lr, scale: 'log', format: (v) => fmt(v, v < 0.01 ? 4 : 3), onInput: (v) => { st.lr = v; setStart(st.path[0]); } });
    lrHost.replaceChildren(lrS.el);
    const exam = key === 'exam';
    lineLabel.style.display = exam ? '' : 'none';
    lineHost.style.display = exam ? '' : 'none';
    if (stage.width) plot.layout(stage.width, stage.height);
    setStart(s.start);
  }

  function setStart(p) {
    const s = S();
    st.path = [[clamp(p[0], plot.x0 ?? s.x[0], plot.x1 ?? s.x[1]), clamp(p[1], plot.y0 ?? s.y[0], plot.y1 ?? s.y[1])]];
    if (lrS) lrS.set(st.lr);
    st.losses = [s.f(...st.path[0])];
    st.status = '';
    update();
  }

  function step() {
    if (st.status === 'diverged') return false;
    const s = S();
    const [x, y] = cur();
    const [gx, gy] = s.g(x, y);
    const nx = x - st.lr * gx;
    const ny = y - st.lr * gy;
    st.path.push([nx, ny]);
    const L = s.f(nx, ny);
    st.losses.push(L);
    const gn = Math.hypot(...s.g(nx, ny));
    if (!Number.isFinite(L) || Math.hypot(nx, ny) > 1e4) st.status = 'diverged';
    else if (gn < 1e-4) st.status = 'converged';
    else if (st.path.length > 4000) st.status = 'stopped';
    else st.status = '';
    return !st.status;
  }

  function run() {
    if (st.status) setStart(st.path[0]);
    runBtn.textContent = '❚❚ Pause';
    const t0 = performance.now();
    let done = 0;
    runner = animate(() => {
      const due = Math.floor(((performance.now() - t0) / 1000) * S().speed) + 1;
      let ok = true;
      while (done < due && ok) { ok = step(); done++; }
      update();
      if (!ok) { stop(); return false; }
      return true;
    });
  }

  function stop() {
    runner?.stop();
    runner = null;
    runBtn.textContent = '▶ Run';
  }

  function update() {
    const s = S();
    const p = cur();
    const L = s.f(...p);
    const gn = Math.hypot(...s.g(...p));
    rN.set(String(st.path.length - 1));
    rP.set(`${s.names[0]} = ${fmt(p[0], 2)}, ${s.names[1]} = ${fmt(p[1], 2)}`);
    rL.set(Number.isFinite(L) && Math.abs(L) < 1e9 ? fmt(L, st.key === 'exam' ? 2 : 4) : 'huge');
    rG.set(Number.isFinite(gn) && gn < 1e9 ? fmt(gn, 4) : 'huge');
    status.textContent = st.status === 'diverged' ? 'Diverged: each step overshoots by more than the last. Lower the learning rate.'
      : st.status === 'converged' ? `Converged after ${st.path.length - 1} steps: the slope here is essentially zero.`
        : st.status === 'stopped' ? 'Stopped after 4,000 steps without fully converging.' : '';
    status.className = `widget-status${st.status === 'diverged' ? ' bad' : st.status === 'converged' ? ' good' : ''}`;
    stage.redraw();
    lossStage.redraw();
    if (st.key === 'exam') lineStage.redraw();
  }

  function draw(ctx, s) {
    const c = s.colors;
    const surf = S();
    plot.layout(s.width, s.height);
    const key = `${st.key}:${s.width}x${s.height}`;
    if (key !== hmKey) { hm = renderHeatmap(plot, surf.f, { levels: 16 }); hmKey = key; }
    plot.frame(ctx, c, { xLabel: surf.names[0], yLabel: surf.names[1], background: false, grid: false, xTicks: 6, yTicks: 5 });
    drawHeatmap(ctx, plot, hm);
    ctx.save();
    plot.clip(ctx);
    // Path
    const pts = st.path;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const px = clamp(plot.X(x), -1e4, 1e4);
      const py = clamp(plot.Y(y), -1e4, 1e4);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    });
    ctx.stroke();
    if (pts.length < 300) for (const [x, y] of pts) dot(ctx, plot.X(x), plot.Y(y), 2.6, { fill: '#fff' });
    if (st.showMin) for (const mn of surf.mins || [surf.min]) star(ctx, plot.X(mn[0]), plot.Y(mn[1]), 9, { fill: c.green, stroke: '#fff' });
    const p = cur();
    const px = plot.X(p[0]);
    const py = plot.Y(p[1]);
    if (st.status !== 'diverged') {
      // Downhill direction: minus the gradient, drawn in the plot's own coordinates
      const [gx, gy] = surf.g(...p);
      const vx = -gx * plot.sx;
      const vy = gy * plot.sy;
      const vl = Math.hypot(vx, vy);
      if (vl > 1e-9) arrow(ctx, px, py, px + (vx / vl) * 34, py + (vy / vl) * 34, { color: c.magenta, width: 3, head: 10 });
    }
    ctx.restore();
    if (plot.inside(px, py)) dot(ctx, px, py, 8, { fill: c.teal, stroke: '#fff', width: 2.5 });
    else label(ctx, 'off the map', plot.left + plot.w / 2, plot.top + 14, { color: '#fff', halo: 'rgba(0,0,0,0.6)', align: 'center', c });
  }

  function drawLoss(ctx, s) {
    const c = s.colors;
    const L = st.losses.filter((v) => Number.isFinite(v));
    const n = Math.max(10, st.losses.length - 1);
    const surf = S();
    // Log scale of (loss − minimum loss), so convergence shows as a straight-ish line.
    const fmin = surf.f(...surf.min);
    const ys = L.map((v) => Math.log10(Math.max(v - fmin, 1e-12)));
    const lo = Math.max(-10, Math.min(...ys, 0) - 0.3);
    const hi = Math.max(...ys, lo + 1) + 0.3;
    lossPlot.xr = [0, n];
    lossPlot.yr = [lo, Math.min(hi, 12)];
    lossPlot.layout(s.width, s.height);
    lossPlot.frame(ctx, c, { xLabel: 'step', xTicks: 4, yTicks: 4, yFmt: powerOfTen });
    ctx.save();
    lossPlot.clip(ctx);
    ctx.strokeStyle = c.teal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ys.forEach((y, i) => (i ? ctx.lineTo(lossPlot.X(i), lossPlot.Y(y)) : ctx.moveTo(lossPlot.X(i), lossPlot.Y(y))));
    ctx.stroke();
    ctx.restore();
  }

  function drawLine(ctx, s) {
    const c = s.colors;
    linePlot.layout(s.width, s.height);
    linePlot.frame(ctx, c, { xTicks: 5, yTicks: 4, xLabel: 'hours', yLabel: 'mark' });
    ctx.save();
    linePlot.clip(ctx);
    const [w, b] = cur();
    line(ctx, linePlot.X(0), linePlot.Y(b), linePlot.X(10), linePlot.Y(10 * w + b), { color: c.teal, width: 2.5 });
    for (let i = 0; i < revision.n; i++) dot(ctx, linePlot.X(revision.x[i]), linePlot.Y(revision.y[i]), 3.2, { fill: c.magenta });
    ctx.restore();
  }

  choose('bowl');
  return () => { stop(); stage.destroy(); lossStage.destroy(); lineStage.destroy(); };
}

/* ------------------------------------------------------------------------ */
/* Lesson content                                                            */
/* ------------------------------------------------------------------------ */

export default {
  render() {
    return `
${part('intuition', 'Feeling your way downhill')}

<p>Lesson 1 ended with a problem. Learning means finding the lowest point of the loss surface, but with more than a handful of parameters we can neither draw the surface nor try every point on it.</p>

<p>Picture yourself on a hillside in thick fog. You can't see the valley, but you can feel which way the ground slopes under your feet. So you take a step downhill, feel again, take another step, and keep going until the ground is flat. You never needed a map. That is the whole of ${term('gradient descent')}, the method that trains essentially every neural network, from the smallest to the largest. All it needs is a way to compute the slope under your feet.</p>

<h3>The slope of a curve</h3>
<p>A straight line has one slope: rise over run. A curve's slope changes from place to place, so we ask for the slope <em>at a point</em>. The trick is to zoom in. Look closely enough at any smooth curve and it looks like a straight line, and that line's slope is the curve's slope there.</p>

<p>To compute it, take a second point a small step ${m`h`} to the right, and measure rise over run between the two. Then shrink ${m`h`}. As the two points merge, the rise-over-run settles on a single number: the ${term('derivative')} at that point. The straight line it describes, just touching the curve, is the ${term('tangent')}.</p>

<p>Read the derivative as an answer to a practical question: <em>if I nudge the input a little, how much does the output change, and in which direction?</em> A derivative of 3 means a tiny nudge right raises the output by about three times the nudge. A derivative of −0.5 means it lowers it by about half the nudge.</p>

<h3>Stepping downhill</h3>
<p>That tells us which way to go. If the derivative is positive, going right goes uphill, so step left. If it is negative, step right. Either way: <strong>step in the opposite direction to the derivative</strong>.</p>

<p>How far? We take a step proportional to the slope: steep ground, big step; gentle ground, small step. At the bottom the slope is zero, so the steps shrink to nothing and we stop by ourselves. The constant of proportionality is the ${term('learning rate')}, usually written ${m`\eta`} (the Greek letter eta). It is not learnt; you choose it. A setting like this, chosen by you rather than learnt from the data, is called a ${term('hyperparameter')}.</p>

<ul>
  <li>Too small a learning rate and progress is painfully slow.</li>
  <li>Too large and each step overshoots the bottom, lands on the far wall, and bounces. Larger still and every bounce is bigger than the last, and the parameters fly off to infinity.</li>
</ul>

<p>Gradient descent only ever feels the ground where it stands. If the landscape has several valleys, it settles in whichever one it started above, which may not be the deepest. A valley bottom that isn't the lowest point overall is a ${term('local minimum')}.</p>

<h3>Many knobs at once</h3>
<p>Our loss from lesson 1 depends on two parameters, ${m`w`} and ${m`b`}. Its slope depends on which direction you face. So we measure two slopes: how the loss changes if we nudge only ${m`w`} (holding ${m`b`} fixed), and how it changes if we nudge only ${m`b`}. Each is a ${term('partial derivative')}.</p>

<p>Put the two partial derivatives side by side and you have a vector (lesson 2): the ${term('gradient')}. It has a beautiful property: <strong>the gradient points in the direction of steepest ascent</strong>, and its length says how steep that is. So minus the gradient points straight downhill. Gradient descent, in full, is: compute the gradient, take a small step against it, repeat.</p>

<p>The same recipe works for two parameters or two hundred billion. There is just one partial derivative per parameter, and lesson 6 shows how to compute all of them at once for about the cost of computing the loss itself.</p>

${part('play', 'Slopes, steps and surfaces')}

<p>First, the derivative itself. Watch rise over run turn into a slope at a single point.</p>

${widget('slope')}

<p>Next, use the slope to walk downhill. The green dashed line is the tangent where the ball sits; the teal arrow along the bottom is the next step, ${m`-\eta \times \text{slope}`}.</p>

${widget('descent-1d')}

<p>Finally, two parameters. Each map is a loss surface drawn as a heatmap (darker is lower, with contour lines joining points of equal loss). The magenta arrow points along minus the gradient. The right-hand panel plots, after each step, how far the loss is above its lowest possible value, on a log scale: each gridline down is ten times closer, and steady progress looks like a straight line heading down.</p>

${widget('descent-2d')}

${callout('note', 'What you just saw', `<ul>
  <li><strong>On the bowl</strong>, minus the gradient points straight at the bottom, and descent goes there directly.</li>
  <li><strong>In the long valley</strong>, minus the gradient points mostly across the valley, not along it. The learning rate is capped by the steep direction (go faster and it bounces), so progress in the gentle direction crawls. Lesson 1's loss surface is exactly this shape, which is why it needs hundreds of steps. Lessons 4 and 7 fix it, with feature scaling and better optimisers.</li>
  <li><strong>In the two valleys</strong>, where you start decides where you finish. Started exactly on the ridge, descent stops at the ${term('saddle point')} in the middle: flat, so the gradient is zero, yet it is not a minimum. It is downhill along one direction and uphill along the other, and the slightest nudge sideways sends descent off into a valley.</li>
</ul>`)}

${part('maths', 'Derivatives, gradients and the update rule')}

<h4>The derivative</h4>
<p>The derivative of ${m`f`} at ${m`x`}, written ${m`f'(x)`} or ${m`\frac{df}{dx}`}, is the limit of rise over run as the run shrinks to zero:</p>
${M`f'(x) = \lim_{h \to 0} \frac{f(x + h) - f(x)}{h}`}
<p>For example, take ${m`f(x) = x^2`}. Then ${m`f(x+h) - f(x) = x^2 + 2xh + h^2 - x^2 = 2xh + h^2`}. Divide by ${m`h`} to get ${m`2x + h`}, and let ${m`h`} shrink to zero: ${m`f'(x) = 2x`}. (That is why, in the first widget with ${m`x^2`}, the difference between the two slopes was always exactly ${m`h`}.)</p>

<h4>The rules you need</h4>
<p>Nobody differentiates from the definition every time. A handful of rules cover everything in this course:</p>
<table class="rules">
  <tr><th>Rule</th><th>Function</th><th>Derivative</th></tr>
  <tr><td>Constant</td><td>${m`c`}</td><td>${m`0`}</td></tr>
  <tr><td>Power</td><td>${m`x^n`}</td><td>${m`n\,x^{n-1}`}</td></tr>
  <tr><td>Constant multiple</td><td>${m`c\,f(x)`}</td><td>${m`c\,f'(x)`}</td></tr>
  <tr><td>Sum</td><td>${m`f(x) + g(x)`}</td><td>${m`f'(x) + g'(x)`}</td></tr>
  <tr><td>Chain</td><td>${m`f(g(x))`}</td><td>${m`f'(g(x)) \cdot g'(x)`}</td></tr>
</table>

<p>The last one, the ${term('chain rule')}, is the most important rule in deep learning. It handles a function inside another function. Its meaning is that <strong>rates of change multiply</strong>: if ${m`g`} changes 3 times as fast as ${m`x`}, and ${m`f`} changes 2 times as fast as ${m`g`}, then ${m`f(g(x))`} changes ${m`2 \times 3 = 6`} times as fast as ${m`x`}. A neural network is a long chain of functions inside functions, and backpropagation (lesson 6) is the chain rule applied over and over.</p>

<p>Here it is on one term of our loss. Treat ${m`(w x + b - y)^2`} as a function of ${m`w`}. The inside is ${m`g(w) = wx + b - y`}, whose derivative with respect to ${m`w`} is ${m`x`}. The outside is ${m`f(u) = u^2`}, whose derivative is ${m`2u`}. Multiply:</p>
${M`\frac{d}{dw}\,(w x + b - y)^2 = 2\,(w x + b - y)\cdot x`}

<h4>Partial derivatives and the gradient</h4>
<p>For a function of several variables, the partial derivative ${m`\frac{\partial L}{\partial w}`} (the curly ${m`\partial`} says "partial") is the ordinary derivative with respect to ${m`w`}, treating every other variable as a constant. The gradient, written ${m`\nabla L`} ("nabla L" or "grad L"), collects them into a vector:</p>
${M`\nabla L(w, b) = \left( \frac{\partial L}{\partial w},\ \frac{\partial L}{\partial b} \right)`}
<p>For the mean squared error from lesson 1, ${m`L(w,b) = \frac{1}{n}\sum_i (w x_i + b - y_i)^2`}, apply the sum rule and the chain rule to each term. Writing ${m`\hat{y}_i - y_i`} for each error:</p>
${M`\frac{\partial L}{\partial w} = \frac{2}{n} \sum_{i=1}^{n} (\hat{y}_i - y_i)\, x_i \qquad \frac{\partial L}{\partial b} = \frac{2}{n} \sum_{i=1}^{n} (\hat{y}_i - y_i)`}
<p>Read them in words. The bias should move against the average error: if predictions are too high on average, lower ${m`b`}. The slope should move against the errors weighted by the inputs: errors on students who revised a lot say more about the slope than errors on students who barely revised.</p>

<h4>The update rule</h4>
<p>Collect all the parameters into one vector, conventionally called ${m`\boldsymbol{\theta}`} (theta); here ${m`\boldsymbol{\theta} = (w, b)`}. Gradient descent repeats</p>
${M`\boldsymbol{\theta} \leftarrow \boldsymbol{\theta} - \eta\, \nabla L(\boldsymbol{\theta})`}
<p>until the loss stops improving. When the steps have become negligible we say it has ${term('converged')}.</p>

<h4>Why the gradient points uphill</h4>
<p>Near a point, a smooth function looks flat, like a tilted plane. Move a small distance in the direction of a unit vector ${m`\mathbf{u}`} (length 1), and the loss changes by about ${m`\nabla L \cdot \mathbf{u}`} times the distance. That's a dot product, so by lesson 2 it equals ${m`\lVert \nabla L \rVert \cos\alpha`}, where ${m`\alpha`} is the angle between ${m`\mathbf{u}`} and the gradient. It is largest when ${m`\alpha = 0`}, pointing along the gradient, and most negative when ${m`\alpha = 180°`}, pointing against it. Steepest ascent along the gradient; steepest descent against it.</p>
<p>The same picture shows why a small enough step always helps. A step of ${m`-\eta \nabla L`} changes the loss by about ${m`\nabla L \cdot (-\eta \nabla L) = -\eta \lVert \nabla L \rVert^2`}, which is negative whenever the gradient isn't zero.</p>

<h4>How large can the learning rate be?</h4>
<p>Take the simplest valley, ${m`f(x) = \tfrac{a}{2}x^2`}, where ${m`a`} measures how sharply it curves. Its derivative is ${m`a x`}, so one step gives ${m`x \leftarrow x - \eta a x = (1 - \eta a)\,x`}. Each step multiplies the distance from the bottom by ${m`(1 - \eta a)`}:</p>
<ul>
  <li>${m`0 < \eta < 1/a`}: the factor is between 0 and 1. Smooth, steady approach.</li>
  <li>${m`1/a < \eta < 2/a`}: the factor is between −1 and 0. It overshoots and bounces, but each bounce is smaller.</li>
  <li>${m`\eta > 2/a`}: the factor is below −1. Every bounce grows. It diverges.</li>
</ul>
<p>In a long valley the curvature differs by direction. The sharpest direction sets the largest safe ${m`\eta`}, and the flattest direction then crawls along at that ${m`\eta`}. That is the zigzag-and-creep you saw.</p>

${part('code', 'Gradient descent from scratch')}

<p>This fits lesson 1's line by gradient descent, using the formulas above. It also checks the formulas: a ${term('numerical gradient')} estimates each partial derivative by nudging one parameter and measuring rise over run, just like the first widget. If the two disagree, the formula is wrong. Professionals use this check whenever they write gradients by hand.</p>

${code('gd', 'Fit the line by gradient descent')}

<p>Try a learning rate of 0.03: it diverges, just as the widget predicted. Try 0.002: it heads the right way but is still well short of the answer after 3,000 steps. Lesson 4 turns this into the training loop that every model uses, and fixes the slow valley.</p>
`;
  },

  widgets: {
    slope: mountSlope,
    'descent-1d': mountDescent1D,
    'descent-2d': mountDescent2D,
  },

  code: {
    gd: `
// The same 24 made-up students as lesson 1.
const hours = ${JSON.stringify(revision.x)};
const marks = ${JSON.stringify(revision.y)};
const n = hours.length;

function loss(w, b) {
  let total = 0;
  for (let i = 0; i < n; i++) {
    const err = w * hours[i] + b - marks[i];
    total += err * err;
  }
  return total / n;
}

// The gradient, from the formulas: dL/dw = (2/n) Σ err·x,  dL/db = (2/n) Σ err
function gradient(w, b) {
  let dw = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const err = w * hours[i] + b - marks[i];
    dw += (2 / n) * err * hours[i];
    db += (2 / n) * err;
  }
  return [dw, db];
}

// Check the formulas against rise-over-run with a tiny nudge h.
const h = 1e-5;
const [w0, b0] = [2, 50];
const numeric = [
  (loss(w0 + h, b0) - loss(w0 - h, b0)) / (2 * h),
  (loss(w0, b0 + h) - loss(w0, b0 - h)) / (2 * h),
];
console.log('formula gradient:  ', gradient(w0, b0).map((g) => g.toFixed(5)));
console.log('numerical gradient:', numeric.map((g) => g.toFixed(5)));

// Gradient descent.
const lr = 0.02;           // the learning rate (try 0.03, and 0.002)
let w = -3, b = 80;        // a deliberately bad starting line
for (let step = 0; step <= 3000; step++) {
  if (step % 500 === 0) {
    console.log('step', step, ' w =', w.toFixed(3), ' b =', b.toFixed(3), ' loss =', loss(w, b).toFixed(4));
  }
  const [dw, db] = gradient(w, b);
  w -= lr * dw;
  b -= lr * db;
}

// The exact answer, from a closed-form formula that only exists for straight lines.
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const mx = mean(hours), my = mean(marks);
const wBest = mean(hours.map((x, i) => (x - mx) * (marks[i] - my))) / mean(hours.map((x) => (x - mx) ** 2));
console.log('exact answer:      w =', wBest.toFixed(3), ' b =', (my - wBest * mx).toFixed(3));
`,
  },

  keyIdeas: [
    'The <strong>derivative</strong> is the slope at a point: how much the output changes per tiny nudge of the input.',
    '<strong>Gradient descent</strong> steps against the slope, by the slope times the <strong>learning rate</strong>, and repeats.',
    'Too small a learning rate is slow; too large overshoots and diverges. The sharpest curvature sets the limit.',
    'With many parameters, the partial derivatives form the <strong>gradient</strong>, a vector pointing steepest uphill. Minus the gradient is steepest downhill.',
    'The <strong>chain rule</strong> says rates of change multiply through nested functions. It is the engine of backpropagation.',
    'Gradient descent finds <em>a</em> low point near where it starts: it can stop in a local minimum or at a saddle point.',
  ],

  checks: [
    { q: 'At some point f′(x) = −2 and the learning rate is 0.1. Which way, and how far, does one step of gradient descent move x?', a: '<p>The step is −η f′(x) = −0.1 × (−2) = +0.2: right by 0.2. The slope is negative, so downhill is to the right.</p>' },
    { q: 'Using the power and chain rules, what is the derivative of (3x + 1)²?', a: '<p>Outside: u² has derivative 2u. Inside: 3x + 1 has derivative 3. Multiply: 2(3x + 1) × 3 = 6(3x + 1).</p>' },
    { q: 'The gradient at your current parameters is (0, 0). What can you conclude?', a: '<p>The ground is flat, so gradient descent stops. It could be a minimum, but it could also be a saddle point or (rarely) a maximum; the gradient alone can’t tell you which, or whether it is the lowest point overall.</p>' },
    { q: 'For f(x) = 5x², what is the largest learning rate that still converges?', a: '<p>Here f(x) = (a/2)x² with a = 10. Steps multiply the distance by (1 − 10η), which must stay between −1 and 1, so η must be below 2/10 = 0.2.</p>' },
    { q: 'Why would 201 values per parameter be hopeless, but gradient descent fine, for a billion parameters?', a: '<p>Grid search needs 201 to the power of a billion evaluations. Gradient descent needs one gradient per step, and (lesson 6) a gradient costs only a few times as much as computing the loss once, however many parameters there are.</p>' },
  ],

  terms: [
    { term: 'Derivative', def: 'The slope of a function at a point: the limit of rise over run as the run shrinks to zero. Written f′(x) or df/dx.' },
    { term: 'Tangent', def: 'The straight line that just touches a curve at a point, with the same slope as the curve there.' },
    { term: 'Gradient descent', def: 'Minimise a function by repeatedly stepping against its gradient: θ ← θ − η ∇L(θ).' },
    { term: 'Learning rate', def: 'The number η that scales each gradient descent step. Too small is slow; too large diverges.' },
    { term: 'Hyperparameter', def: 'A setting chosen by you rather than learnt from data, such as the learning rate.' },
    { term: 'Local minimum', def: 'A point lower than everything near it, but not necessarily the lowest point overall.' },
    { term: 'Partial derivative', def: 'The derivative with respect to one variable while holding the others fixed, written ∂L/∂w.' },
    { term: 'Gradient', def: 'The vector of all partial derivatives, ∇L. It points in the direction of steepest increase.' },
    { term: 'Saddle point', def: 'A flat point (zero gradient) that is a minimum along some directions and a maximum along others.' },
    { term: 'Chain rule', def: 'The derivative of f(g(x)) is f′(g(x)) · g′(x): rates of change multiply through nested functions.' },
    { term: 'Converged', def: 'Said of an iterative method once its steps have become negligibly small.' },
    { term: 'Numerical gradient', def: 'A gradient estimated by nudging each parameter slightly and measuring rise over run. Used to check gradient formulas.' },
  ],
};
