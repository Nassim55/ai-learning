// Lesson 4: Loss functions and the training loop.
// Builds on lesson 1 (loss, MSE), lesson 2 (vectors, dot product, linear model, matrix, transpose, norm)
// and lesson 3 (derivative, gradient, gradient descent, learning rate, curvature limit on the learning rate).
// Introduces: mean absolute error, outlier, median, feature, linear regression, training loop, epoch,
// loss curve, root mean squared error, feature scaling, standard deviation, standardisation, convex.

import { m, M } from '../js/tex.js';
import { part, term, callout, widget, code } from '../js/ui.js';
import { frame, panels, slider, button, segmented, readout, fmt, clamp, h, animate } from '../js/widgets/kit.js';
import { Stage, Plot, line, dot, handleDot, label } from '../js/widgets/canvas.js';
import { revision, moments, leastSquares, flats } from '../js/lib/data.js';

/* ------------------------------------------------------------------------ */
/* Shared helpers                                                            */
/* ------------------------------------------------------------------------ */

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const dotv = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

/** "ŷ = 6.03x + 30.1" with a proper minus sign. */
function lineEq(w, b) {
  return `ŷ = ${fmt(w, 2)}x ${b < 0 ? '−' : '+'} ${fmt(Math.abs(b), 1)}`;
}

/** Tick label for a log10 value: 10², 10⁻³ … (blank between whole powers). */
function powerOfTen(v) {
  if (Math.abs(v - Math.round(v)) > 1e-6) return '';
  const sup = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  return `10${String(Math.round(v)).split('').map((ch) => sup[ch]).join('')}`;
}

/* ------------------------------------------------------------------------ */
/* Fitting a line under squared and absolute error                           */
/* ------------------------------------------------------------------------ */

/** Least squares: the line with the smallest mean squared error (closed form). */
function fitSquared(x, y) {
  return leastSquares(moments({ x, y }));
}

/**
 * The line with the smallest mean absolute error. Absolute error is made of straight pieces, so its
 * lowest point is at a corner, where the line passes exactly through two of the points. Trying every
 * pair of points therefore finds the exact best line (276 pairs for 24 points).
 */
function fitAbsolute(x, y) {
  const n = x.length;
  let best = null;
  let bestLoss = Infinity;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(x[i] - x[j]) < 1e-9) continue;
      const w = (y[j] - y[i]) / (x[j] - x[i]);
      const b = y[i] - w * x[i];
      let L = 0;
      for (let k = 0; k < n; k++) L += Math.abs(w * x[k] + b - y[k]);
      if (L < bestLoss - 1e-9) { bestLoss = L; best = { w, b }; }
    }
  }
  return best;
}

/* ------------------------------------------------------------------------ */
/* Widget 1: squared versus absolute error, with an outlier                  */
/* ------------------------------------------------------------------------ */

function mountOutliers(host) {
  const N = revision.n;
  // Students in order of hours revised, so the bars line up with the scatter plot.
  const order = [...Array(N).keys()].sort((a, b) => revision.x[a] - revision.x[b] || a - b);
  const OUTLIER = order[N - 1]; // the student who revised the most
  const st = { x: revision.x.slice(), y: revision.y.slice(), sel: -1 };
  let fits = null;

  const f = frame(host, {
    title: 'Squared versus absolute error',
    wide: true,
    onReset: () => { st.x = revision.x.slice(); st.y = revision.y.slice(); st.sel = -1; update(); },
    caption: `<strong>Try this</strong><ol>
      <li>Press <em>Add an outlier</em>: the student who revised the most now scores 4 (perhaps they were ill on the day). The <b style="color:var(--c-teal)">squared-error line</b> tilts towards them. The <b style="color:var(--c-purple)">absolute-error line</b> barely moves.</li>
      <li>Look at the bars: how hard each student pulls on each line. Under squared error the pull grows with the error, so the outlier pulls hardest by far. Under absolute error every student pulls equally hard, however far away they are, so one student can't drag the line far.</li>
      <li>Drag the outlier slowly back up towards the others. The teal line follows it smoothly. The purple line hardly notices.</li>
      <li>Drag any student anywhere. The purple line always passes exactly through two students, and their purple bars are empty: with no error, they don't pull at all. The maths section explains why.</li></ol>`,
  });
  const [left, right] = panels(f.stage, [
    'Data <span class="hint">drag any student</span>',
    'How hard each student pulls on the line <span class="hint"><b style="color:var(--c-teal)">squared</b> · <b style="color:var(--c-purple)">absolute</b></span>',
  ]);
  const plot = new Plot({ x: [0, 10], y: [0, 100], pad: { l: 34, r: 10, t: 10, b: 26 } });
  const stage = new Stage(left.body, { aspect: 0.72, minHeight: 240, maxHeight: 380, draw, label: 'Exam marks against hours revised, with the best line under squared error and under absolute error' });
  const bars = new Plot({ x: [-0.5, N - 0.5], y: [0, 30], pad: { l: 38, r: 8, t: 10, b: 26 } });
  const barStage = new Stage(right.body, { aspect: 0.72, minHeight: 200, maxHeight: 380, draw: drawBars, label: 'Bar chart of how hard each student pulls on the best line, as a share of the total pull, under each loss' });

  for (let i = 0; i < N; i++) {
    stage.addHandle({
      radius: 8,
      pos: () => [plot.X(st.x[i]), plot.Y(st.y[i])],
      start: () => { st.sel = i; },
      move: (px, py) => {
        st.x[i] = Math.round(clamp(plot.ix(px), 0, 10) * 10) / 10;
        st.y[i] = Math.round(clamp(plot.iy(py), 0, 100));
        update();
      },
    });
  }

  const outBtn = button('Add an outlier', () => { st.x[OUTLIER] = revision.x[OUTLIER]; st.y[OUTLIER] = 4; st.sel = OUTLIER; update(); }, { primary: true });
  f.controls.append(h('div', { class: 'ctl-group' }, outBtn));

  const rSq = readout('Squared-error line');
  const rAbs = readout('Absolute-error line');
  const rSqShare = readout('Strongest pull, squared', { cls: 'big' });
  const rAbsShare = readout('Strongest pull, absolute', { cls: 'big' });
  f.readouts.append(rSq.el, rAbs.el, rSqShare.el, rAbsShare.el);

  /** How hard each student pulls on the line: the size of the derivative of their term of the loss
   *  with respect to their prediction, as a percentage of the total over all students. */
  function pulls(fit, slope) {
    const p = st.x.map((x, i) => Math.abs(slope(fit.w * x + fit.b - st.y[i])));
    const total = p.reduce((s, v) => s + v, 0) || 1;
    return p.map((v) => (100 * v) / total);
  }

  function update() {
    const sq = fitSquared(st.x, st.y);
    const ab = fitAbsolute(st.x, st.y) || sq;
    // Slope of e² is 2e; slope of |e| is ±1, and 0 at exactly zero error (as code usually takes it).
    fits = { sq, ab, sqShare: pulls(sq, (e) => 2 * e), abShare: pulls(ab, (e) => (Math.abs(e) < 1e-9 ? 0 : Math.sign(e))) };
    rSq.set(lineEq(sq.w, sq.b));
    rAbs.set(lineEq(ab.w, ab.b));
    const ms = Math.max(...fits.sqShare);
    const ma = Math.max(...fits.abShare);
    rSqShare.set(`${fmt(ms, 0)}%`);
    rAbsShare.set(`${fmt(ma, 0)}%`);
    stage.redraw();
    barStage.redraw();
  }

  function draw(ctx, s) {
    const c = s.colors;
    plot.layout(s.width, s.height);
    plot.frame(ctx, c, { xLabel: 'hours', yLabel: 'mark', xTicks: 5, yTicks: 5 });
    ctx.save();
    plot.clip(ctx);
    const { sq, ab } = fits;
    line(ctx, plot.X(0), plot.Y(ab.b), plot.X(10), plot.Y(10 * ab.w + ab.b), { color: c.purple, width: 2.5, dash: [7, 5] });
    line(ctx, plot.X(0), plot.Y(sq.b), plot.X(10), plot.Y(10 * sq.w + sq.b), { color: c.teal, width: 2.5 });
    for (let i = 0; i < N; i++) {
      if (i === st.sel) continue;
      dot(ctx, plot.X(st.x[i]), plot.Y(st.y[i]), 4.5, { fill: c.magenta, stroke: c.bg, width: 1.2 });
    }
    ctx.restore();
    if (st.sel >= 0) handleDot(ctx, plot.X(st.x[st.sel]), plot.Y(st.y[st.sel]), c.magenta, c, s.drag != null);
  }

  function drawBars(ctx, s) {
    const c = s.colors;
    const top = Math.max(10, Math.ceil(Math.max(...fits.sqShare, ...fits.abShare) / 5) * 5);
    bars.yr = [0, top];
    bars.layout(s.width, s.height);
    bars.frame(ctx, c, { xTicks: 0, yTicks: 4, yFmt: (v) => `${fmt(v, 0)}%`, xFmt: () => '' });
    const bw = Math.max(1.5, (bars.w / N) * 0.36);
    order.forEach((i, k) => {
      const cx = bars.X(k);
      const y0 = bars.Y(0);
      ctx.fillStyle = c.teal;
      ctx.fillRect(cx - bw, bars.Y(fits.sqShare[i]), bw, y0 - bars.Y(fits.sqShare[i]));
      ctx.fillStyle = c.purple;
      ctx.fillRect(cx, bars.Y(fits.abShare[i]), bw, y0 - bars.Y(fits.abShare[i]));
      if (i === st.sel) {
        ctx.strokeStyle = c.magenta;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - bw - 2.5, bars.Y(Math.max(fits.sqShare[i], fits.abShare[i])) - 2.5, 2 * bw + 5, y0 - bars.Y(Math.max(fits.sqShare[i], fits.abShare[i])) + 2.5);
      }
    });
    label(ctx, 'students, by hours revised →', bars.left + bars.w, bars.top + bars.h + 14, { color: c.muted, align: 'right', font: `11px ${c.fontUi}`, c });
  }

  update();
  return () => { stage.destroy(); barStage.destroy(); };
}

/* ------------------------------------------------------------------------ */
/* Widget 2: the training loop on the flats                                  */
/* ------------------------------------------------------------------------ */

const D = flats.d;
const MU = [...Array(D).keys()].map((j) => mean(flats.X.map((r) => r[j])));
const SIGMA = [...Array(D).keys()].map((j) => Math.sqrt(mean(flats.X.map((r) => (r[j] - MU[j]) ** 2))));
const Z_RAW = flats.X;
const Z_STD = flats.X.map((r) => r.map((v, j) => (v - MU[j]) / SIGMA[j]));

/** Solve A x = b by Gaussian elimination with partial pivoting (small systems only). */
function solve(A, b) {
  const n = b.length;
  const M_ = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M_[r][c]) > Math.abs(M_[p][c])) p = r;
    [M_[c], M_[p]] = [M_[p], M_[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = M_[r][c] / M_[c][c];
      for (let k2 = c; k2 <= n; k2++) M_[r][k2] -= k * M_[c][k2];
    }
  }
  return M_.map((row, i) => row[n] / row[i]);
}

/** The lowest possible MSE for a linear model on the flats, solved exactly. Used only as a reference line. */
const BEST_MSE = (() => {
  const A = Z_STD.map((r) => [...r, 1]);
  const k = D + 1;
  const AtA = [...Array(k).keys()].map((i) => [...Array(k).keys()].map((j) => A.reduce((s, r) => s + r[i] * r[j], 0)));
  const Aty = [...Array(k).keys()].map((i) => A.reduce((s, r, n) => s + r[i] * flats.y[n], 0));
  const sol = solve(AtA, Aty);
  return mean(A.map((r, n) => (dotv(sol, r) - flats.y[n]) ** 2));
})();

const MODES = {
  raw: { label: 'Raw', lr: [1e-6, 2.5e-4, 1e-4], Z: Z_RAW },
  std: { label: 'Standardised', lr: [0.003, 1.2, 0.3], Z: Z_STD },
};
const NAMES = ['area', 'bedrooms', 'distance'];
const MAX_EPOCHS = 5000;

function mountLoop(host) {
  const st = { mode: 'raw', lr: MODES.raw.lr[2], w: [0, 0, 0], b: 0, epoch: 0, losses: [], grad: null, status: '' };
  let runner = null;
  let stepping = null;
  let lrS = null;
  const Z = () => MODES[st.mode].Z;

  const f = frame(host, {
    title: 'The training loop',
    wide: true,
    onReset: () => { halt(); seg.set('raw'); choose('raw'); },
    caption: `<strong>Try this</strong><ol>
      <li>With <em>Raw</em> features, press <em>Step</em> a few times and watch the four stages light up in order. Then press <em>Run</em>. The loss falls fast, then flattens far above the best possible loss (the dashed line).</li>
      <li>Raise the learning rate. Just past 0.00018 the loss curve shoots upwards: it diverges. The area feature, whose values are in the tens, sets that limit.</li>
      <li>Switch to <em>Standardised</em> and run again. It reaches the best possible loss in a few dozen epochs, and copes with learning rates up to about 0.5.</li>
      <li>Compare the model in pounds at the end of each run. The raw run's bias is stuck at around £30; the standardised run finds the best value, about £370. Lower its learning rate to 0.1 and it takes a few times longer, but still gets there.</li></ol>`,
  });

  const loopEl = h('div', { class: 'loop-steps', 'aria-label': 'The four stages of one epoch' });
  const STAGES = ['Predict', 'Measure the loss', 'Differentiate', 'Update'];
  const chips = STAGES.map((s, i) => h('span', { class: 'loop-step' }, h('b', {}, String(i + 1)), ` ${s}`));
  chips.forEach((ch, i) => { loopEl.append(ch); if (i < 3) loopEl.append(h('span', { class: 'loop-arrow', 'aria-hidden': 'true' }, '→')); });
  loopEl.append(h('span', { class: 'loop-arrow', 'aria-hidden': 'true' }, '↺ repeat'));
  f.stage.append(loopEl);

  const [left, right] = panels(f.stage, [
    'Predicted against actual rent <span class="hint">one dot per flat</span>',
    'Loss curve <span class="hint">MSE, log scale</span>',
  ]);
  const sPlot = new Plot({ x: [0, 2400], y: [-300, 2700], pad: { l: 44, r: 10, t: 10, b: 26 } });
  const sStage = new Stage(left.body, { aspect: 0.8, minHeight: 240, maxHeight: 400, draw: drawScatter, label: 'Each flat’s predicted rent against its actual rent' });
  const lPlot = new Plot({ x: [0, 30], y: [4, 6.5], pad: { l: 40, r: 10, t: 10, b: 26 } });
  const lStage = new Stage(right.body, { aspect: 0.55, minHeight: 160, maxHeight: 240, draw: drawLoss, label: 'Loss against epoch, on a log scale' });

  const tbody = h('tbody');
  const unitHint = h('span', { class: 'hint' });
  right.body.append(
    h('div', { class: 'panel-label', style: { marginTop: '10px' } }, h('span', {}, 'Parameters'), unitHint),
    h('table', { class: 'param-table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Parameter'), h('th', {}, 'Value'), h('th', {}, 'Gradient'))), tbody),
  );
  const rows = [...NAMES.map((n) => `w (${n})`), 'b'].map((name) => {
    const val = h('td');
    const grad = h('td', { class: 'grad' });
    tbody.append(h('tr', {}, h('td', {}, name), val, grad));
    return { val, grad };
  });

  const seg = segmented(Object.entries(MODES).map(([value, d]) => ({ value, label: d.label })), st.mode, (v) => { halt(); choose(v); }, { label: 'Features' });
  const lrHost = h('div', { style: { display: 'contents' } });
  const stepBtn = button('Step', () => { if (!runner) stepSlowly(); });
  const runBtn = button('▶ Run', () => (runner ? halt() : run()), { primary: true });
  f.controls.append(seg.el, lrHost, h('div', { class: 'ctl-group' }, stepBtn, runBtn, button('Restart', () => { halt(); restart(); }, { ghost: true })));

  const rE = readout('Epoch');
  const rL = readout('Loss (MSE)');
  const rT = readout('Typical error (√MSE)', { cls: 'big' });
  const rB = readout('Best possible');
  const rModel = readout('The model, in pounds', { cls: 'wide' });
  const status = h('div', { class: 'widget-status' });
  f.readouts.append(rE.el, rL.el, rT.el, rB.el, rModel.el, h('div', { class: 'readout wide', style: { background: 'none', border: 'none', padding: '0 2px' } }, status));
  rB.set(`£${fmt(Math.sqrt(BEST_MSE), 0)}`);

  /* ----- the maths of one epoch ----- */
  const predict = () => Z().map((z) => dotv(st.w, z) + st.b);
  const lossOf = (yhat) => mean(yhat.map((p, i) => (p - flats.y[i]) ** 2));
  function gradient(yhat) {
    const err = yhat.map((p, i) => p - flats.y[i]);
    const n = err.length;
    return {
      w: st.w.map((_, j) => (2 / n) * err.reduce((s, e, i) => s + e * Z()[i][j], 0)),
      b: (2 / n) * err.reduce((s, e) => s + e, 0),
    };
  }
  function applyUpdate(g) {
    st.w = st.w.map((wj, j) => wj - st.lr * g.w[j]);
    st.b -= st.lr * g.b;
    st.epoch++;
    const L = lossOf(predict());
    st.losses.push(L);
    const prev = st.losses[st.losses.length - 2];
    if (!Number.isFinite(L) || L > 1e14) st.status = 'diverged';
    else if (Math.abs(prev - L) < 1e-8 * L) st.status = 'converged';
    else if (st.epoch >= MAX_EPOCHS) st.status = 'stopped';
    else st.status = '';
    return !st.status;
  }

  function choose(mode) {
    st.mode = mode;
    const d = MODES[mode];
    st.lr = d.lr[2];
    lrS = slider({ label: 'Learning rate η', min: d.lr[0], max: d.lr[1], value: st.lr, scale: 'log', format: (v) => fmt(v, v < 0.001 ? 6 : v < 0.01 ? 4 : 3), onInput: (v) => { st.lr = v; halt(); restart(); } });
    lrHost.replaceChildren(lrS.el);
    unitHint.textContent = mode === 'std' ? 'weights in £ per standard deviation' : 'weights in £ per unit';
    restart();
  }

  function restart() {
    st.w = [0, 0, 0];
    st.b = 0;
    st.epoch = 0;
    st.grad = null;
    st.status = '';
    st.losses = [lossOf(predict())];
    setPhase(-1);
    update();
  }

  function setPhase(p) {
    chips.forEach((ch, i) => ch.classList.toggle('on', p === 'all' || i === p));
  }

  /** One epoch, one stage at a time, so you can watch the loop run. */
  function stepSlowly() {
    if (stepping || st.status === 'diverged' || st.status === 'stopped') return;
    let yhat = null;
    const stages = [
      () => { setPhase(0); yhat = predict(); sStage.redraw(); },
      () => { setPhase(1); rL.el.classList.add('flash'); },
      () => { setPhase(2); st.grad = gradient(yhat); update(); rows.forEach((r) => r.grad.classList.add('flash')); },
      () => { setPhase(3); applyUpdate(st.grad); update(); rows.forEach((r) => r.val.classList.add('flash')); },
    ];
    let k = 0;
    const next = () => {
      rL.el.classList.remove('flash');
      rows.forEach((r) => { r.grad.classList.remove('flash'); r.val.classList.remove('flash'); });
      if (k === stages.length) { stepping = null; setPhase(-1); return; }
      stages[k++]();
      stepping = setTimeout(next, 420);
    };
    stepping = setTimeout(next, 0);
  }

  function run() {
    if (stepping) { clearTimeout(stepping); stepping = null; }
    if (st.status) restart();
    runBtn.textContent = '❚❚ Pause';
    setPhase('all');
    const t0 = performance.now();
    const e0 = st.epoch;
    runner = animate(() => {
      const t = (performance.now() - t0) / 1000;
      const due = e0 + Math.floor(8 * t + 60 * t * t) + 1; // slow at first, then faster
      let ok = true;
      while (st.epoch < due && ok) {
        st.grad = gradient(predict());
        ok = applyUpdate(st.grad);
      }
      update();
      if (!ok) { halt(); return false; }
      return true;
    });
  }

  function halt() {
    if (stepping) { clearTimeout(stepping); stepping = null; }
    runner?.stop();
    runner = null;
    runBtn.textContent = '▶ Run';
    setPhase(-1);
  }

  function money(v) {
    return Number.isFinite(v) && Math.abs(v) < 1e7 ? `£${fmt(v, Math.abs(v) < 100 ? 1 : 0)}` : 'huge';
  }

  function update() {
    const L = st.losses[st.losses.length - 1];
    rE.set(String(st.epoch));
    rL.set(Number.isFinite(L) && L < 1e12 ? Math.round(L).toLocaleString('en-GB') : 'huge');
    rT.set(Number.isFinite(L) && L < 1e12 ? `£${fmt(Math.sqrt(L), 0)}` : 'huge', st.status === 'converged' ? 'good' : st.status === 'diverged' ? 'bad' : null);
    const vals = [...st.w, st.b];
    rows.forEach((r, i) => {
      r.val.textContent = Number.isFinite(vals[i]) && Math.abs(vals[i]) < 1e9 ? fmt(vals[i], 2) : 'huge';
      const g = st.grad ? (i < D ? st.grad.w[i] : st.grad.b) : null;
      r.grad.textContent = g == null ? '—' : Number.isFinite(g) && Math.abs(g) < 1e9 ? fmt(g, Math.abs(g) < 1 ? 4 : 1) : 'huge';
    });
    // The same model written in the original units: undo the standardisation if it was used.
    const std = st.mode === 'std';
    const wRaw = st.w.map((wj, j) => (std ? wj / SIGMA[j] : wj));
    const bRaw = std ? st.b - dotv(wRaw, MU) : st.b;
    const term_ = (wj, name) => `${wj < 0 ? '−' : '+'} ${money(Math.abs(wj))} × ${name}`;
    rModel.set(`rent ≈ ${money(bRaw)} ${NAMES.map((n, j) => term_(wRaw[j], n)).join(' ')}`);
    status.textContent = st.status === 'diverged' ? 'Diverged: the loss grew without limit. The learning rate is too large for the steepest direction.'
      : st.status === 'converged' ? `Converged after ${st.epoch} epochs, at the best possible loss.`
        : st.status === 'stopped' ? `Stopped after ${MAX_EPOCHS.toLocaleString('en-GB')} epochs. The typical error is still £${fmt(Math.sqrt(L) - Math.sqrt(BEST_MSE), 0)} worse than the best possible, and the bias has barely moved.` : '';
    status.className = `widget-status${st.status === 'diverged' || st.status === 'stopped' ? ' bad' : st.status === 'converged' ? ' good' : ''}`;
    sStage.redraw();
    lStage.redraw();
  }

  function drawScatter(ctx, s) {
    const c = s.colors;
    sPlot.layout(s.width, s.height);
    sPlot.frame(ctx, c, { xLabel: 'actual £', yLabel: 'predicted £', xTicks: 4, yTicks: 5 });
    ctx.save();
    sPlot.clip(ctx);
    line(ctx, sPlot.X(0), sPlot.Y(0), sPlot.X(2400), sPlot.Y(2400), { color: c.green, width: 1.5, dash: [6, 5] });
    label(ctx, 'perfect', sPlot.X(2150), sPlot.Y(2150) - 12, { color: c.green, align: 'right', c });
    const yhat = predict();
    flats.y.forEach((y, i) => {
      const p = clamp(yhat[i], -1e5, 1e5);
      line(ctx, sPlot.X(y), sPlot.Y(y), sPlot.X(y), sPlot.Y(p), { color: c.red, width: 1.2 });
    });
    flats.y.forEach((y, i) => dot(ctx, sPlot.X(y), sPlot.Y(clamp(yhat[i], -1e5, 1e5)), 3.8, { fill: c.teal, stroke: c.bg, width: 1 }));
    ctx.restore();
  }

  function drawLoss(ctx, s) {
    const c = s.colors;
    const n = Math.max(30, st.losses.length - 1);
    const ys = st.losses.map((v) => (Number.isFinite(v) ? Math.log10(Math.max(v, 1)) : 20));
    lPlot.xr = [0, n];
    lPlot.yr = [4, Math.max(6.5, Math.min(9, Math.max(...ys) + 0.2))];
    lPlot.layout(s.width, s.height);
    lPlot.frame(ctx, c, { xLabel: 'epoch', xTicks: 4, yTicks: 4, yFmt: powerOfTen });
    ctx.save();
    lPlot.clip(ctx);
    const yb = lPlot.Y(Math.log10(BEST_MSE));
    line(ctx, lPlot.left, yb, lPlot.left + lPlot.w, yb, { color: c.green, width: 1.5, dash: [6, 5] });
    label(ctx, 'best possible', lPlot.left + 6, yb - 10, { color: c.green, c });
    ctx.strokeStyle = c.teal;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ys.forEach((y, i) => (i ? ctx.lineTo(lPlot.X(i), lPlot.Y(y)) : ctx.moveTo(lPlot.X(i), lPlot.Y(y))));
    ctx.stroke();
    const last = ys.length - 1;
    dot(ctx, lPlot.X(last), lPlot.Y(ys[last]), 4, { fill: c.teal, stroke: c.bg, width: 1.5 });
    ctx.restore();
  }

  choose('raw');
  return () => { halt(); sStage.destroy(); lStage.destroy(); };
}

/* ------------------------------------------------------------------------ */
/* Lesson content                                                            */
/* ------------------------------------------------------------------------ */

function flatsTable() {
  const rows = flats.X.slice(0, 5).map((r, i) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${fmt(r[2], 1)}</td><td>£${flats.y[i].toLocaleString('en-GB')}</td></tr>`).join('');
  return `<table>
  <tr><th>Area (m²)</th><th>Bedrooms</th><th>Distance to centre (km)</th><th>Rent a month</th></tr>
  ${rows}
  <tr><td colspan="4">… and ${flats.n - 5} more</td></tr>
</table>`;
}

export default {
  render() {
    return `
${part('intuition', 'One recipe for every model')}

<p>You now have every ingredient. Lesson 1 gave you a model with parameters and a loss that scores it. Lesson 3 gave you gradient descent, which walks the parameters downhill. This lesson puts them together into the ${term('training loop')}: the four-step cycle that trains every model in this course, from a straight line to a large language model.</p>

<ol>
  <li><strong>Predict.</strong> Run the model on the examples.</li>
  <li><strong>Measure.</strong> Score the predictions with the loss.</li>
  <li><strong>Differentiate.</strong> Work out the gradient of the loss with respect to every parameter.</li>
  <li><strong>Update.</strong> Step every parameter a little way against its gradient.</li>
</ol>

<p>Then repeat. Along the way you will make two choices that decide whether training works well: what "wrong" means, and how your inputs are measured.</p>

<h3>What counts as wrong?</h3>
<p>The loss is a choice, not a law of nature. Lesson 1 used the mean squared error: square each error, then average. A natural alternative is the ${term('mean absolute error')} (MAE): take the size of each error, ignoring its sign, then average.</p>

<p>The difference shows up with an ${term('outlier')}: an example far from the pattern of the rest, such as a student who revised for nine hours and then was ill on the day of the exam. An error of 50 marks costs 50 under absolute error but 2,500 under squared error, as much as a hundred errors of 5. So under squared error, the line will tilt a long way to reduce that one huge error, even if it makes every other prediction slightly worse. Absolute error weighs every mark of error equally, and the outlier counts for no more than its size.</p>

<p>Neither is always right. If big mistakes really are much worse than small ones, and your data is clean, squared error is what you want. If your data has odd examples you don't trust, absolute error is more robust.</p>

<h3>More than one input</h3>
<p>Real predictions use many inputs. Lesson 2 imagined predicting a flat's rent from its area, its number of bedrooms and its distance from the centre. Each of those inputs is a ${term('feature')}. Here are some made-up flats:</p>

${flatsTable()}

<p>The model is the linear model from lesson 2: one weight per feature, a weighted sum, plus a bias. Fitting a linear model by minimising the squared error is called ${term('linear regression')}, one of the oldest and most used methods in statistics. Nothing about the training loop changes with more features. There is simply one more parameter for each, and one more partial derivative in the gradient.</p>

<h3>Epochs and loss curves</h3>
<p>One pass of the loop through the whole training set is an ${term('epoch')}. In this lesson every step uses all the examples, so one step is one epoch. (Lesson 7 splits the data into smaller batches.) Plot the loss after every epoch and you get a ${term('loss curve')}, the first thing anyone looks at when training a model. A healthy curve falls fast and then levels off near the best achievable loss. A curve that levels off far too high, or one that climbs, is a sign something is wrong.</p>

<p>Squared errors are in squared pounds, which is hard to picture. Take the square root and you are back in pounds: the ${term('root mean squared error')} (RMSE), roughly the size of a typical error.</p>

<h3>Units matter</h3>
<p>Look at the table again. Area is in the tens, bedrooms in single figures, and the bias's input is effectively always 1. Lesson 3 showed what happens when the loss surface is a long, narrow valley: the steep direction caps the learning rate, and the gentle direction then crawls. Features on very different scales make exactly that valley. Nudging the area weight by 1 moves predictions by around 70 pounds, while nudging the bias by 1 moves them by 1 pound. No single learning rate suits both.</p>

<p>The cure is ${term('feature scaling')}: rescale every feature so that they all span similar ranges before training. The usual way is ${term('standardisation')}: subtract each feature's mean, then divide by its spread. Every feature then sits around 0 and typically varies between about −2 and 2. The valley becomes a round bowl, and one learning rate suits every direction.</p>

${part('play', 'Outliers and the training loop')}

<p>First, the choice of loss. These are lesson 1's students. The widget finds the exact best line under each loss, every time you move a point.</p>

${widget('outliers')}

<p>Now the full loop on the flats. Each dot is one flat: actual rent across, predicted rent up. A perfect model would put every dot on the dashed diagonal, and each red segment is that flat's error. The parameters start at zero, so at first every prediction is £0.</p>

${widget('loop')}

${callout('note', 'What you just saw', `<ul>
  <li><strong>Squared error lets one outlier dominate.</strong> The squared-error line gives up a little on everyone to reduce one large error.</li>
  <li><strong>The loop is the same four steps every time.</strong> Only the model, the loss and the gradient formulas change from problem to problem.</li>
  <li><strong>Raw features make a long valley.</strong> The learning rate has to be tiny to stop the area weight bouncing, so the bias, which needs to reach several hundred pounds, creeps up by pennies an epoch. The loss curve flattens, but not because training is finished.</li>
  <li><strong>Standardised features make a round bowl.</strong> Same data, same model, same loop, and it reaches the best possible fit in a few dozen epochs.</li>
</ul>`)}

${part('maths', 'Losses, gradients and scaling')}

<h4>Two losses</h4>
<p>For predictions ${m`\hat{y}_i`} and targets ${m`y_i`}, over ${m`n`} examples:</p>
${M`\text{MSE} = \frac{1}{n}\sum_{i=1}^{n} (\hat{y}_i - y_i)^2 \qquad \text{MAE} = \frac{1}{n}\sum_{i=1}^{n} \lvert \hat{y}_i - y_i \rvert`}
<p>Their derivatives with respect to one prediction tell you how hard each example pulls on the model:</p>
${M`\frac{d}{d\hat{y}}\,(\hat{y} - y)^2 = 2\,(\hat{y} - y) \qquad \frac{d}{d\hat{y}}\,\lvert \hat{y} - y \rvert = \begin{cases} +1 & \hat{y} > y \\ -1 & \hat{y} < y \end{cases}`}
<p>Under squared error the pull is proportional to the error, so an example 50 marks out pulls ten times as hard as one 5 marks out. Under absolute error every example pulls equally hard; only the direction depends on its error. (At exactly zero error the absolute value has a corner and no slope. In practice code uses 0 there.)</p>

<h4>Mean versus median</h4>
<p>The clearest way to see the difference is the simplest possible model: predict the same number ${m`c`} for everyone. Under squared error, set the derivative to zero:</p>
${M`\frac{d}{dc}\,\frac{1}{n}\sum_i (c - y_i)^2 = \frac{2}{n}\sum_i (c - y_i) = 0 \quad\Longrightarrow\quad c = \frac{1}{n}\sum_i y_i`}
<p>The best constant is the mean. Under absolute error the derivative is (1/n) × (the number of targets below ${m`c`} minus the number above). That is zero when half the targets are on each side, which is the ${term('median')}: the middle value when they are sorted. For the marks 60, 62, 65, 70 and 5, the mean is 52.4, dragged down by the 5. The median is 62, and stays 62 however low that last mark goes.</p>

<p>Absolute error is made of straight pieces with corners where an error is zero. The lowest point of such a surface sits on corners, which is why the best line under absolute error always passes exactly through some of the points (two of them, for a line). Squared error is smooth everywhere, with a slope that shrinks to zero as you approach the bottom. That is one reason it is the default: gradient descent slows down and settles by itself.</p>

<h4>Many features at once</h4>
<p>Give flat ${m`i`} the feature vector ${m`\mathbf{x}_i = (x_{i1}, x_{i2}, x_{i3})`}. The model predicts ${m`\hat{y}_i = \mathbf{w}\cdot\mathbf{x}_i + b`}. Stack the feature vectors as the rows of a matrix ${m`X`}, with ${m`n`} rows and one column per feature. Then all the predictions at once are a single matrix–vector product, as in lesson 2:</p>
${M`\hat{\mathbf{y}} = X\mathbf{w} + b`}
<p>(with ${m`b`} added to every entry). The loss is the squared length of the error vector, divided by ${m`n`}: ${m`L = \frac{1}{n}\lVert \hat{\mathbf{y}} - \mathbf{y} \rVert^2`}. Its partial derivatives come straight from lesson 3, one per weight:</p>
${M`\frac{\partial L}{\partial w_j} = \frac{2}{n}\sum_{i=1}^{n} (\hat{y}_i - y_i)\,x_{ij} \qquad \frac{\partial L}{\partial b} = \frac{2}{n}\sum_{i=1}^{n} (\hat{y}_i - y_i)`}
<p>The sum for ${m`w_j`} is the dot product of feature ${m`j`}'s column with the error vector. Doing that for every column at once is a product with the transpose:</p>
${M`\nabla_{\mathbf{w}} L = \frac{2}{n}\,X^\top (\hat{\mathbf{y}} - \mathbf{y})`}
<p>Read it as: a weight should change in proportion to how strongly its feature lines up with the errors.</p>

<h4>The training loop</h4>
<p>Starting from some ${m`\mathbf{w}`} and ${m`b`} (often zero), with learning rate ${m`\eta`}, repeat for each epoch:</p>
<ol>
  <li>Predict: ${m`\hat{\mathbf{y}} = X\mathbf{w} + b`}</li>
  <li>Measure: ${m`L = \frac{1}{n}\lVert \hat{\mathbf{y}} - \mathbf{y} \rVert^2`}</li>
  <li>Differentiate: ${m`\nabla_{\mathbf{w}} L = \frac{2}{n} X^\top(\hat{\mathbf{y}} - \mathbf{y})`}, ${m`\ \frac{\partial L}{\partial b} = \frac{2}{n}\sum_i (\hat{y}_i - y_i)`}</li>
  <li>Update: ${m`\mathbf{w} \leftarrow \mathbf{w} - \eta\,\nabla_{\mathbf{w}} L`}, ${m`\ b \leftarrow b - \eta\,\frac{\partial L}{\partial b}`}</li>
</ol>

<h4>Why scaling matters</h4>
<p>Lesson 3 showed that a valley shaped like ${m`\tfrac{a}{2}x^2`} only allows learning rates below ${m`2/a`}, where ${m`a`} measures how sharply it curves. Differentiate ${m`\partial L/\partial w_j`} once more with respect to ${m`w_j`} and you get the curvature along that weight:</p>
${M`a_j = \frac{2}{n}\sum_{i=1}^{n} x_{ij}^2`}
<p>Twice the average squared size of the feature. For area, around 70 m², that is about 11,000. For the bias, whose "feature" is always 1, it is 2. So the learning rate must be below about ${m`2/11{,}000 \approx 0.00018`}, and at that rate each epoch closes only about ${m`0.00018 \times 2 \approx 0.04\%`} of the bias's remaining distance. (Correlated features tilt the valley too, but the size of each feature is the main effect.)</p>

<p>To standardise feature ${m`j`}, compute its mean ${m`\mu_j`} and its ${term('standard deviation')} ${m`\sigma_j`}, the typical distance of a value from the mean:</p>
${M`\mu_j = \frac{1}{n}\sum_i x_{ij} \qquad \sigma_j = \sqrt{\frac{1}{n}\sum_i (x_{ij} - \mu_j)^2} \qquad z_{ij} = \frac{x_{ij} - \mu_j}{\sigma_j}`}
<p>Every standardised feature has mean 0 and standard deviation 1, so every curvature is about 2, and a learning rate of 0.1 or more is safe in every direction at once.</p>

<p>Standardising doesn't change which predictions the model can make, only how easy they are to find. A weight ${m`w'_j`} on the standardised feature is the same as a weight ${m`w'_j/\sigma_j`} on the original one, which is how the widget writes the model in pounds:</p>
${M`w_j = \frac{w'_j}{\sigma_j} \qquad b = b' - \sum_j \frac{w'_j\,\mu_j}{\sigma_j}`}
<p>One rule follows: a new flat must be scaled with the <em>training</em> means and standard deviations before you predict, exactly as the training data was.</p>

<h4>One bowl, one bottom</h4>
<p>For a linear model, every error ${m`\hat{y}_i - y_i`} is a linear function of the parameters, and the MSE adds up their squares. A sum of squares of linear functions is always a single bowl: it is ${term('convex')}, meaning that the straight line between any two points on the surface never dips below it. A convex loss has no local minima other than the global one, so gradient descent with a small enough learning rate always finds the best fit. Linear regression can even be solved exactly in one go, without any loop; the widget does that to draw the "best possible" line. We train it with the loop anyway, because the loop is what carries over to every other model. Neural networks, from lesson 6 on, are not convex, and that is what makes training them interesting.</p>

${part('code', 'A training loop from scratch')}

<p>This is the whole of the widget's training loop, in plain JavaScript. Run it, then set <code>STANDARDISE</code> to <code>false</code> and the learning rate to <code>0.0001</code> to watch the crawl.</p>

${code('loop', 'Linear regression by gradient descent')}

<p>And here is the mean against the median. It fits one number to five marks by gradient descent, once under each loss. Notice that the absolute-error fit jitters around the median rather than settling: the slope of ${m`\lvert e \rvert`} never shrinks, so neither do the steps.</p>

${code('median', 'Squared versus absolute error on five marks')}
`;
  },

  widgets: {
    outliers: mountOutliers,
    loop: mountLoop,
  },

  code: {
    loop: `
// 40 made-up flats: [area in m², bedrooms, distance to centre in km], and rent in £ a month.
const X = ${JSON.stringify(flats.X)};
const y = ${JSON.stringify(flats.y)};
const n = y.length, d = X[0].length;

const STANDARDISE = true;  // try false, with lr = 0.0001
const lr = 0.1;            // the learning rate
const EPOCHS = 60;

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

// Feature scaling: subtract each feature's mean, divide by its standard deviation.
const mu = [], sigma = [];
for (let j = 0; j < d; j++) {
  const col = X.map((row) => row[j]);
  mu.push(STANDARDISE ? mean(col) : 0);
  sigma.push(STANDARDISE ? Math.sqrt(mean(col.map((v) => (v - mu[j]) ** 2))) : 1);
}
const Z = X.map((row) => row.map((v, j) => (v - mu[j]) / sigma[j]));

let w = new Array(d).fill(0), b = 0;
for (let epoch = 0; epoch <= EPOCHS; epoch++) {
  // 1. Predict
  const yhat = Z.map((z) => dot(w, z) + b);
  // 2. Measure: mean squared error
  const err = yhat.map((p, i) => p - y[i]);
  const loss = mean(err.map((e) => e * e));
  if (epoch % 10 === 0) console.log('epoch', epoch, ' loss', Math.round(loss), ' typical error £' + Math.sqrt(loss).toFixed(0));
  if (epoch === EPOCHS) break;
  // 3. Differentiate: dL/dw_j = (2/n) Σ err_i · z_ij,  dL/db = (2/n) Σ err_i
  const gw = w.map((_, j) => (2 / n) * dot(err, Z.map((z) => z[j])));
  const gb = (2 / n) * err.reduce((s, e) => s + e, 0);
  // 4. Update
  w = w.map((wj, j) => wj - lr * gw[j]);
  b -= lr * gb;
}

// Undo the scaling, to read the weights in pounds.
const wPounds = w.map((wj, j) => wj / sigma[j]);
const bPounds = b - dot(wPounds, mu);
const term = (v, name) => (v < 0 ? ' − £' : ' + £') + Math.abs(v).toFixed(1) + ' × ' + name;
console.log('rent ≈ £' + bPounds.toFixed(0) + term(wPounds[0], 'area') + term(wPounds[1], 'bedrooms') + term(wPounds[2], 'distance'));

// A new flat: 60 m², 2 bedrooms, 3 km out. Scale it with the TRAINING means and standard deviations.
const flat = [60, 2, 3];
const z = flat.map((v, j) => (v - mu[j]) / sigma[j]);
console.log('predicted rent for', flat, ': £' + (dot(w, z) + b).toFixed(0));
`,
    median: `
// Five marks. One student was ill on the day.
const marks = [60, 62, 65, 70, 5];

// The simplest model: predict the same number c for everyone.
// Fit c by gradient descent, given the derivative of the loss for one error e = c − mark.
// Returns c after each of the last four steps.
function fit(slopeOfOne, lr, steps) {
  let c = 0;
  const last = [];
  for (let s = 1; s <= steps; s++) {
    let g = 0;
    for (const mark of marks) g += slopeOfOne(c - mark) / marks.length;
    c -= lr * g;
    if (s > steps - 4) last.push(c.toFixed(3));
  }
  return last;
}

const squared = fit((e) => 2 * e, 0.1, 1000);          // slope of e² is 2e
const absolute = fit((e) => Math.sign(e), 0.05, 4000);  // slope of |e| is +1 or −1

const sorted = [...marks].sort((a, b) => a - b);
console.log('mean   =', marks.reduce((s, m) => s + m, 0) / marks.length, '  median =', sorted[2]);
console.log('squared error, last four steps: ', squared.join('  '));
console.log('absolute error, last four steps:', absolute.join('  '));
// Now change the 5 to −500 and run it again.
`,
  },

  keyIdeas: [
    'Training is a loop: <strong>predict, measure, differentiate, update</strong>, repeated for many <strong>epochs</strong>. Every model in this course trains this way.',
    'The loss is a choice. <strong>Squared error</strong> punishes big errors hardest, so outliers can dominate it; <strong>absolute error</strong> is more robust.',
    'Fitting a constant, squared error gives the <strong>mean</strong> and absolute error gives the <strong>median</strong>.',
    'With many <strong>features</strong>, all predictions are one matrix product, <em>Xw</em> + <em>b</em>, and the gradient is (2/<em>n</em>) <em>X</em>ᵀ(<em>ŷ</em> − <em>y</em>).',
    'Features on different scales make a long, narrow valley. <strong>Standardising</strong> them makes a round bowl and lets training converge in a few dozen epochs instead of thousands.',
    'A <strong>loss curve</strong> that flattens is not proof of a good model: compare it with what is achievable.',
  ],

  checks: [
    { q: 'Five marks: 40, 50, 55, 60 and 100. Which single number minimises the squared error, and which minimises the absolute error?', a: '<p>Squared error: the mean, (40 + 50 + 55 + 60 + 100) ÷ 5 = 61. Absolute error: the median, 55. The 100 pulls the mean up but not the median.</p>' },
    { q: 'Your loss curve falls for a few epochs, then starts to rise faster and faster. What is the likely cause?', a: '<p>The learning rate is too large: each step overshoots the bottom of the steepest direction by more than the last, so training diverges. Lower the learning rate (or scale the features).</p>' },
    { q: 'You measure distance in metres instead of kilometres, so its values become 1,000 times bigger. What happens to the largest safe learning rate?', a: '<p>The curvature along that weight is twice the average squared feature value, so it grows a million-fold. The largest safe learning rate shrinks by about the same factor, and every other direction then crawls. Standardising removes the problem: the result is the same whatever units you started in.</p>' },
    { q: 'Does standardising the features change the best predictions a linear model can make?', a: '<p>No. A weight on a standardised feature is equivalent to a different weight (divided by the standard deviation) on the original feature, with an adjusted bias. The same predictions are possible; they are just far quicker to find.</p>' },
    { q: 'You trained on standardised features. A new flat arrives. What must you do before predicting its rent?', a: '<p>Standardise its features with the means and standard deviations of the <em>training</em> data, the same numbers used during training, not statistics computed from the new flat.</p>' },
  ],

  terms: [
    { term: 'Training loop', def: 'Repeat: predict, measure the loss, compute the gradient, update the parameters. How every model in this course is trained.' },
    { term: 'Mean absolute error (MAE)', def: 'The average of the sizes of the errors, ignoring their signs. A loss that is less swayed by outliers than squared error.' },
    { term: 'Outlier', def: 'An example far from the pattern of the rest, such as a mistyped value or an unusual case.' },
    { term: 'Feature', def: 'One input variable of a model, such as a flat’s area. An example’s features form its input vector.' },
    { term: 'Linear regression', def: 'Fitting a linear model, ŷ = w · x + b, by minimising the mean squared error.' },
    { term: 'Epoch', def: 'One pass of the training loop through the whole training set.' },
    { term: 'Loss curve', def: 'The loss plotted against epochs (or steps) during training. The first diagnostic for any training run.' },
    { term: 'Root mean squared error (RMSE)', def: 'The square root of the MSE. Back in the units of the target, roughly the size of a typical error.' },
    { term: 'Feature scaling', def: 'Rescaling features to similar ranges before training, so that one learning rate suits every parameter.' },
    { term: 'Standardisation', def: 'Feature scaling by subtracting each feature’s mean and dividing by its standard deviation.' },
    { term: 'Median', def: 'The middle value of a sorted list. The single number with the smallest absolute error.' },
    { term: 'Standard deviation', def: 'The typical distance of a value from the mean: the square root of the average squared distance, written σ.' },
    { term: 'Convex', def: 'Shaped like a single bowl: the straight line between any two points on the surface never goes below it. A convex loss has no local minima except the global one.' },
  ],
};
