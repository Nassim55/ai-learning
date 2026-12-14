// Lesson 2: Vectors, dot products and matrices.
// Builds on lesson 1 (model, parameter, input, prediction).
// Introduces: vector, dimension, scalar, vector addition, scaling, length, dot product, cosine similarity,
// perpendicular, weights, bias, linear model, matrix, matrix–vector product, matrix multiplication, transpose.

import { m, M, texInto } from '../js/tex.js';
import { part, term, callout, widget, code } from '../js/ui.js';
import { frame, slider, toggle, button, segmented, readout, fmt, alpha, clamp, h, animate, easeInOut, lerp } from '../js/widgets/kit.js';
import { Stage, Plot, line, arrow, dot, handleDot, label } from '../js/widgets/canvas.js';

const dotp = (a, b) => a.reduce((s, ai, i) => s + ai * b[i], 0);
const norm = (a) => Math.sqrt(dotp(a, a));

/* ------------------------------------------------------------------------ */
/* Widget 1: vectors as arrows (add, scale, dot product)                     */
/* ------------------------------------------------------------------------ */

function mountVectors(host) {
  const START = { mode: 'add', a: [3, 1], b: [1, 2], c: 1.5, snap: true };
  const st = structuredClone(START);

  const f = frame(host, {
    title: 'Vectors as arrows',
    onReset: () => { Object.assign(st, structuredClone(START)); modeSeg.set(st.mode); cS.set(st.c); snapT.set(st.snap); update(); },
    caption: `<strong>Try this</strong><ul>
      <li><em>Add:</em> drag the tips of <b style="color:var(--c-teal)">a</b> and <b style="color:var(--c-magenta)">b</b>. The sum is the same whichever arrow goes first.</li>
      <li><em>Scale:</em> make <i>c</i> negative and the arrow flips round; make it 0 and the arrow vanishes.</li>
      <li><em>Dot product:</em> swing <b style="color:var(--c-magenta)">b</b> round in a full circle and watch the sign of <b>a · b</b>. Where exactly is it zero? Then make <b style="color:var(--c-teal)">a</b> twice as long: what happens to <b>a · b</b>, and to cos θ?</li></ul>`,
  });
  const plot = new Plot({ x: [-5.5, 5.5], y: [-4, 4], equal: true, pad: { l: 4, r: 4, t: 4, b: 4 } });
  const stage = new Stage(f.stage, { aspect: 0.6, minHeight: 280, maxHeight: 440, draw, label: 'Two draggable arrows on a grid' });

  for (const key of ['a', 'b']) {
    stage.addHandle({
      pos: () => [plot.X(st[key][0]), plot.Y(st[key][1])],
      enabled: () => key === 'a' || st.mode !== 'scale',
      move: (px, py) => {
        let x = clamp(plot.ix(px), plot.x0 + 0.2, plot.x1 - 0.2);
        let y = clamp(plot.iy(py), plot.y0 + 0.2, plot.y1 - 0.2);
        if (st.snap) { x = Math.round(x); y = Math.round(y); } else { x = Math.round(x * 10) / 10; y = Math.round(y * 10) / 10; }
        st[key] = [x, y];
        update();
      },
    });
  }

  const modeSeg = segmented([
    { value: 'add', label: 'Add' },
    { value: 'scale', label: 'Scale' },
    { value: 'dot', label: 'Dot product' },
  ], st.mode, (v) => { st.mode = v; update(); });
  const cS = slider({ label: { tex: 'c', aria: 'scale factor c' }, min: -2, max: 3, step: 0.1, value: st.c, format: (v) => fmt(v, 1), onInput: (v) => { st.c = v; update(); }, color: 'var(--c-green)' });
  const snapT = toggle('Snap to whole numbers', st.snap, (v) => { st.snap = v; });
  f.controls.append(modeSeg.el, cS.el, snapT.el);

  const R = {
    a: readout({ tex: '\\mathbf{a}' }), b: readout({ tex: '\\mathbf{b}' }),
    sum: readout({ tex: '\\mathbf{a}+\\mathbf{b}' }), c: readout({ tex: 'c\\,\\mathbf{a}' }),
    na: readout({ tex: '\\lVert\\mathbf{a}\\rVert' }), nb: readout({ tex: '\\lVert\\mathbf{b}\\rVert' }), nca: readout({ tex: '\\lVert c\\,\\mathbf{a}\\rVert' }),
    dot: readout({ tex: '\\mathbf{a}\\cdot\\mathbf{b} = a_1 b_1 + a_2 b_2' }, { cls: 'big' }),
    cos: readout({ tex: '\\cos\\theta' }), theta: readout({ tex: '\\theta' }),
  };
  f.readouts.append(...Object.values(R).map((r) => r.el));
  const show = { add: ['a', 'b', 'sum', 'na', 'nb'], scale: ['a', 'c', 'na', 'nca'], dot: ['a', 'b', 'dot', 'na', 'nb', 'cos', 'theta'] };

  const vs = (v) => `(${fmt(v[0], st.snap ? 0 : 1)}, ${fmt(v[1], st.snap ? 0 : 1)})`;

  function update() {
    const { a, b, c } = st;
    cS.el.style.display = st.mode === 'scale' ? '' : 'none';
    for (const [k, r] of Object.entries(R)) r.el.style.display = show[st.mode].includes(k) ? '' : 'none';
    f.readouts.append(...show[st.mode].map((k) => R[k].el)); // reorder for this mode
    R.a.set(vs(a));
    R.b.set(vs(b));
    R.sum.set(vs([a[0] + b[0], a[1] + b[1]]));
    R.c.set(`(${fmt(c * a[0], 1)}, ${fmt(c * a[1], 1)})`);
    R.na.set(fmt(norm(a), 2));
    R.nb.set(fmt(norm(b), 2));
    R.nca.set(`${fmt(Math.abs(c) * norm(a), 2)}  (= |c| × ${fmt(norm(a), 2)})`);
    const d = dotp(a, b);
    const dp = st.snap ? 0 : 2;
    R.dot.set(`${fmt(a[0], dp)}×${fmt(b[0], dp)} + ${fmt(a[1], dp)}×${fmt(b[1], dp)} = ${fmt(d, dp)}`, Math.abs(d) < 1e-9 ? null : d > 0 ? 'good' : 'bad');
    const nn = norm(a) * norm(b);
    const cos = nn > 0 ? d / nn : NaN;
    R.cos.set(nn > 0 ? fmt(cos, 3) : '—');
    R.theta.set(nn > 0 ? `${fmt((Math.acos(clamp(cos, -1, 1)) * 180) / Math.PI, 1)}°` : '—');
    stage.redraw();
  }

  function vecLabel(ctx, c, v, text, color, from = [0, 0]) {
    const tip = [from[0] + v[0], from[1] + v[1]];
    const len = norm(v) || 1;
    label(ctx, text, plot.X(tip[0]) + (v[0] / len) * 14, plot.Y(tip[1]) - (v[1] / len) * 14, { color, align: 'center', font: `700 14px ${c.fontUi}`, c });
  }

  function draw(ctx, s) {
    const c = s.colors;
    plot.layout(s.width, s.height);
    plot.frame(ctx, c, { axesAtZero: true, step: 1, axisNumbers: true });
    const O = [plot.X(0), plot.Y(0)];
    const P = (v, from = [0, 0]) => [plot.X(from[0] + v[0]), plot.Y(from[1] + v[1])];
    const { a, b } = st;
    ctx.save();
    plot.clip(ctx);
    if (st.mode === 'add') {
      const sum = [a[0] + b[0], a[1] + b[1]];
      ctx.fillStyle = alpha(c.green, 0.07);
      ctx.beginPath(); ctx.moveTo(...O); ctx.lineTo(...P(a)); ctx.lineTo(...P(sum)); ctx.lineTo(...P(b)); ctx.closePath(); ctx.fill();
      arrow(ctx, ...P(a), ...P(b, a), { color: alpha(c.magenta, 0.55), width: 2, dash: [5, 5] });
      arrow(ctx, ...P(b), ...P(a, b), { color: alpha(c.teal, 0.55), width: 2, dash: [5, 5] });
      arrow(ctx, ...O, ...P(sum), { color: c.green, width: 3 });
      vecLabel(ctx, c, sum, 'a + b', c.green);
    }
    if (st.mode === 'scale') {
      const ca = [st.c * a[0], st.c * a[1]];
      arrow(ctx, ...O, ...P(ca), { color: c.green, width: 7, head: 16 });
      vecLabel(ctx, c, ca, `${fmt(st.c, 1)} a`, c.green);
    }
    if (st.mode === 'dot') {
      const na = norm(a);
      if (na > 0) {
        const u = [a[0] / na, a[1] / na];
        line(ctx, ...P([-20 * u[0], -20 * u[1]]), ...P([20 * u[0], 20 * u[1]]), { color: alpha(c.teal, 0.25), width: 1.5, dash: [2, 4] });
        const t = dotp(a, b) / (na * na);
        const proj = [t * a[0], t * a[1]];
        line(ctx, ...P(b), ...P(proj), { color: c.muted, width: 1.5, dash: [4, 4] });
        line(ctx, ...O, ...P(proj), { color: t >= 0 ? c.green : c.red, width: 8, cap: 'butt' });
        // Right-angle mark at the foot of the projection
        if (norm([b[0] - proj[0], b[1] - proj[1]]) > 0.3 && Math.abs(t) * na > 0.3) {
          const k = 0.25;
          const pu = [proj[0] - Math.sign(t) * u[0] * k, proj[1] - Math.sign(t) * u[1] * k];
          const n = [b[0] - proj[0], b[1] - proj[1]];
          const nl = norm(n);
          const pn = [n[0] / nl * k, n[1] / nl * k];
          ctx.strokeStyle = c.muted; ctx.lineWidth = 1.2; ctx.beginPath();
          ctx.moveTo(...P(pu)); ctx.lineTo(...P([pu[0] + pn[0], pu[1] + pn[1]])); ctx.lineTo(...P([proj[0] + pn[0], proj[1] + pn[1]])); ctx.stroke();
        }
        // Angle arc
        const nb = norm(b);
        if (nb > 0) {
          const angA = Math.atan2(-a[1], a[0]);
          let delta = Math.atan2(-b[1], b[0]) - angA;
          while (delta > Math.PI) delta -= 2 * Math.PI;
          while (delta < -Math.PI) delta += 2 * Math.PI;
          const r = 28;
          ctx.strokeStyle = c.purple; ctx.lineWidth = 2; ctx.beginPath();
          ctx.arc(O[0], O[1], r, angA, angA + delta, delta < 0); ctx.stroke();
          const mid = angA + delta / 2;
          label(ctx, 'θ', O[0] + Math.cos(mid) * (r + 12), O[1] + Math.sin(mid) * (r + 12), { color: c.purple, align: 'center', font: `italic 700 14px ${c.fontUi}`, c });
        }
      }
    }
    arrow(ctx, ...O, ...P(a), { color: c.teal, width: 3 });
    if (st.mode !== 'scale') arrow(ctx, ...O, ...P(b), { color: c.magenta, width: 3 });
    ctx.restore();
    vecLabel(ctx, c, a, 'a', c.teal);
    if (st.mode !== 'scale') vecLabel(ctx, c, b, 'b', c.magenta);
    const active = s.drag?.target;
    handleDot(ctx, ...P(a), c.teal, c, active === s.handles[0]);
    if (st.mode !== 'scale') handleDot(ctx, ...P(b), c.magenta, c, active === s.handles[1]);
  }

  update();
  return () => stage.destroy();
}

/* ------------------------------------------------------------------------ */
/* Widget 2: similarity search with dot products                             */
/* ------------------------------------------------------------------------ */

const FILMS = [
  { name: 'Steel Horizon', v: [0.95, 0.05, 0.1] },
  { name: 'Midnight Heist', v: [0.8, 0.2, 0.35] },
  { name: 'Bad Pilots', v: [0.6, 0.1, 0.85] },
  { name: 'A Summer in Lyon', v: [0.05, 0.9, 0.3] },
  { name: 'Letters to Nowhere', v: [0.0, 0.8, 0.05] },
  { name: 'The Best Man’s Speech', v: [0.1, 0.6, 0.85] },
  { name: 'Everything, Loudly', v: [0.9, 0.8, 0.9] },
  { name: 'Quiet Rooms', v: [0.15, 0.2, 0.15] },
];

function mountTaste(host) {
  const START = { u: [0.8, -0.4, 0.4], mode: 'dot' };
  const st = structuredClone(START);
  const f = frame(host, {
    title: 'Find a film with dot products',
    onReset: () => { Object.assign(st, structuredClone(START)); sliders.forEach((s, i) => s.set(st.u[i])); seg.set(st.mode); update(); },
    caption: `<strong>Try this</strong><ul>
      <li>Each film is a made-up vector of three scores: <em>(action, romance, comedy)</em>. Your taste is a vector too. Each bar is the dot product of your taste with that film.</li>
      <li>Set comedy to 1 and the others to 0. Then drag romance below zero: romantic films are pushed down, because a negative entry times a positive one subtracts.</li>
      <li>Switch to <em>cosine similarity</em>. <em>Everything, Loudly</em> scores high on everything, so its long vector wins many dot products. Cosine similarity ignores length and compares direction only.</li></ul>`,
  });
  const names = ['action', 'romance', 'comedy'];
  const sliders = names.map((n, i) => slider({ label: `Your ${n}`, min: -1, max: 1, step: 0.05, value: st.u[i], format: (v) => fmt(v, 2), onInput: (v) => { st.u[i] = v; update(); } }));
  const seg = segmented([{ value: 'dot', label: 'Dot product' }, { value: 'cos', label: 'Cosine similarity' }], st.mode, (v) => { st.mode = v; update(); }, { label: 'Score by' });
  const list = h('ul', { class: 'barlist', style: { height: `${FILMS.length * 42 + 6}px` } });
  const rows = FILMS.map((film) => {
    const bar = h('span', { class: 'bl-bar' });
    const val = h('span', { class: 'bl-val' });
    const li = h('li', {},
      h('span', { class: 'bl-name' }, film.name, h('span', { class: 'bl-vec' }, `(${film.v.map((x) => x.toFixed(2)).join(', ')})`)),
      h('span', { class: 'bl-track' }, h('span', { class: 'bl-zero' }), bar), val);
    list.append(li);
    return { li, bar, val, film };
  });
  f.stage.append(list);
  f.controls.classList.add('split');
  f.controls.append(...sliders.map((s) => s.el), seg.el);
  const rU = readout({ tex: '\\text{your taste } \\mathbf{u}' });
  const rTop = readout('Top pick');
  f.readouts.append(rU.el, rTop.el);

  function update() {
    const u = st.u;
    const nu = norm(u);
    const scored = rows.map((r) => {
      const d = dotp(u, r.film.v);
      const score = st.mode === 'dot' ? d : (nu > 0 ? d / (nu * norm(r.film.v)) : 0);
      return { ...r, score };
    }).sort((p, q) => q.score - p.score);
    const scale = st.mode === 'dot' ? Math.max(1, ...scored.map((r) => Math.abs(r.score))) : 1;
    const c = getComputedStyle(document.documentElement);
    scored.forEach((r, rank) => {
      r.li.style.transform = `translateY(${rank * 42}px)`;
      const wpct = Math.min(50, (Math.abs(r.score) / scale) * 50);
      r.bar.style.width = `${wpct}%`;
      r.bar.style.left = r.score >= 0 ? '50%' : `${50 - wpct}%`;
      r.bar.style.background = r.score >= 0 ? c.getPropertyValue('--c-green') : c.getPropertyValue('--c-red');
      r.val.textContent = fmt(r.score, 2);
    });
    rU.set(`(${u.map((x) => fmt(x, 2)).join(', ')})`);
    rTop.set(scored[0].film.name);
  }
  update();
  const onTheme = () => update();
  document.addEventListener('themechange', onTheme);
  return () => document.removeEventListener('themechange', onTheme);
}

/* ------------------------------------------------------------------------ */
/* Widget 3: a matrix transforms the plane                                   */
/* ------------------------------------------------------------------------ */

const F_SHAPE = [[0.4, 0.3], [0.75, 0.3], [0.75, 0.9], [1.25, 0.9], [1.25, 1.2], [0.75, 1.2], [0.75, 1.5], [1.45, 1.5], [1.45, 1.8], [0.4, 1.8]];
const S45 = Math.SQRT1_2;
const PRESETS = [
  { name: 'Identity', M: [[1, 0], [0, 1]] },
  { name: 'Rotate 45°', M: [[S45, -S45], [S45, S45]] },
  { name: 'Stretch', M: [[2, 0], [0, 0.5]] },
  { name: 'Shear', M: [[1, 1], [0, 1]] },
  { name: 'Reflect', M: [[-1, 0], [0, 1]] },
  { name: 'Squash flat', M: [[1, 2], [0.5, 1]] },
];

function mountMatrix(host) {
  const START = { M: [[1, 1], [0, 1]], v: [1, 2], snap: true };
  const st = structuredClone(START);
  let anim = null;

  const f = frame(host, {
    title: 'A matrix transforms space',
    wide: true,
    onReset: () => { anim?.stop(); Object.assign(st, structuredClone(START)); snapT.set(st.snap); update(); },
    caption: `<strong>Try this</strong><ul>
      <li>Drag the tips of <b style="color:var(--c-teal)">column 1</b> and <b style="color:var(--c-magenta)">column 2</b>. They show where the matrix sends (1, 0) and (0, 1); the whole grid follows, staying straight, parallel and evenly spaced.</li>
      <li>Drag the purple input <b style="color:var(--c-purple)">v</b> (dashed) and watch its output <b style="color:var(--c-purple)">Mv</b>. The formula below shows the two dot products that compute it.</li>
      <li>Try the presets. <em>Reflect</em> flips the F into its mirror image. <em>Squash flat</em> crushes the whole plane onto a line: different inputs land on the same output, so it can't be undone.</li></ul>`,
  });
  const plot = new Plot({ x: [-4.5, 4.5], y: [-3.2, 3.2], equal: true, pad: { l: 4, r: 4, t: 4, b: 4 } });
  const stage = new Stage(f.stage, { aspect: 0.58, minHeight: 300, maxHeight: 480, draw, label: 'A grid transformed by a 2 by 2 matrix' });

  const snapV = (x) => (st.snap ? Math.round(x * 2) / 2 : Math.round(x * 10) / 10);
  const inPlot = (px, py) => [clamp(plot.ix(px), plot.x0 + 0.2, plot.x1 - 0.2), clamp(plot.iy(py), plot.y0 + 0.2, plot.y1 - 0.2)];
  stage.addHandle({ pos: () => [plot.X(st.M[0][0]), plot.Y(st.M[1][0])], move: (px, py) => { anim?.stop(); const [x, y] = inPlot(px, py); st.M[0][0] = snapV(x); st.M[1][0] = snapV(y); update(); } });
  stage.addHandle({ pos: () => [plot.X(st.M[0][1]), plot.Y(st.M[1][1])], move: (px, py) => { anim?.stop(); const [x, y] = inPlot(px, py); st.M[0][1] = snapV(x); st.M[1][1] = snapV(y); update(); } });
  stage.addHandle({ pos: () => [plot.X(st.v[0]), plot.Y(st.v[1])], move: (px, py) => { const [x, y] = inPlot(px, py); st.v = [snapV(x), snapV(y)]; update(); } });

  const presetGroup = h('div', { class: 'ctl-group' }, h('span', { class: 'seg-label' }, 'Presets'),
    ...PRESETS.map((p) => button(p.name, () => goTo(p.M), { small: true })));
  const snapT = toggle('Snap to halves', st.snap, (v) => { st.snap = v; });
  f.controls.append(presetGroup, snapT.el);

  const formula = h('div', {});
  const rFormula = h('div', { class: 'readout wide' }, h('span', { class: 'readout-label' }, 'Matrix × vector: each output entry is one row dotted with the input'), formula);
  const rDet = readout('Area scale (determinant)');
  f.readouts.append(rFormula, rDet.el);

  function goTo(target) {
    anim?.stop();
    const from = structuredClone(st.M);
    const t0 = performance.now();
    anim = animate(() => {
      const t = Math.min(1, (performance.now() - t0) / 700);
      const e = easeInOut(t);
      st.M = from.map((row, i) => row.map((x, j) => lerp(x, target[i][j], e)));
      update();
      return t < 1;
    });
  }

  const apply = (p) => [st.M[0][0] * p[0] + st.M[0][1] * p[1], st.M[1][0] * p[0] + st.M[1][1] * p[1]];
  const n2 = (x) => fmt(x, 2);

  function update() {
    const [[a, b], [c, d]] = st.M;
    const [x, y] = st.v;
    const [ox, oy] = apply(st.v);
    const lhs = `\\begin{bmatrix} ${n2(a)} & ${n2(b)} \\\\ ${n2(c)} & ${n2(d)} \\end{bmatrix}\\begin{bmatrix} ${n2(x)} \\\\ ${n2(y)} \\end{bmatrix}`;
    const mid = `\\begin{bmatrix} ${n2(a)}\\times${n2(x)} + ${n2(b)}\\times${n2(y)} \\\\ ${n2(c)}\\times${n2(x)} + ${n2(d)}\\times${n2(y)} \\end{bmatrix}`;
    const rhs = `\\begin{bmatrix} ${n2(ox)} \\\\ ${n2(oy)} \\end{bmatrix}`;
    const narrow = f.root.clientWidth < 560; // the expanded middle step doesn't fit on a phone
    texInto(formula, `${lhs} = ${narrow ? '' : `${mid} = `}${rhs}`.replace(/−/g, '-'), true);
    const det = a * d - b * c;
    rDet.set(`${fmt(det, 2)}${Math.abs(det) < 1e-6 ? '  (squashed flat)' : det < 0 ? '  (flipped)' : ''}`, Math.abs(det) < 1e-6 || det < 0 ? 'bad' : null);
    stage.redraw();
  }

  function draw(ctx, s) {
    const c = s.colors;
    plot.layout(s.width, s.height);
    plot.frame(ctx, c, { axesAtZero: true, step: 1, axisNumbers: true });
    const P = (p) => { const q = apply(p); return [plot.X(q[0]), plot.Y(q[1])]; };
    const R = (p) => [plot.X(p[0]), plot.Y(p[1])];
    ctx.save();
    plot.clip(ctx);
    // Transformed grid
    ctx.strokeStyle = alpha(c.blue, 0.42);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = -12; k <= 12; k++) {
      ctx.moveTo(...P([k, -12])); ctx.lineTo(...P([k, 12]));
      ctx.moveTo(...P([-12, k])); ctx.lineTo(...P([12, k]));
    }
    ctx.stroke();
    // Image of the unit square
    ctx.fillStyle = alpha(c.blue, 0.16);
    ctx.beginPath(); ctx.moveTo(...P([0, 0])); ctx.lineTo(...P([1, 0])); ctx.lineTo(...P([1, 1])); ctx.lineTo(...P([0, 1])); ctx.closePath(); ctx.fill();
    // The F: original (outline) and transformed (filled)
    ctx.setLineDash([3, 3]); ctx.strokeStyle = alpha(c.text, 0.35); ctx.lineWidth = 1.2;
    ctx.beginPath(); F_SHAPE.forEach((p, i) => (i ? ctx.lineTo(...R(p)) : ctx.moveTo(...R(p)))); ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = alpha(c.text, 0.5);
    ctx.beginPath(); F_SHAPE.forEach((p, i) => (i ? ctx.lineTo(...P(p)) : ctx.moveTo(...P(p)))); ctx.closePath(); ctx.fill();
    // Input vector (dashed) and its image
    arrow(ctx, ...R([0, 0]), ...R(st.v), { color: alpha(c.purple, 0.6), width: 2, dash: [5, 4] });
    arrow(ctx, ...R([0, 0]), ...P(st.v), { color: c.purple, width: 3 });
    // Columns: images of (1, 0) and (0, 1)
    arrow(ctx, ...R([0, 0]), ...P([1, 0]), { color: c.teal, width: 3.2 });
    arrow(ctx, ...R([0, 0]), ...P([0, 1]), { color: c.magenta, width: 3.2 });
    ctx.restore();
    const tag = (p, text, color, dy = -16) => { const [px, py] = p; label(ctx, text, px, py + dy, { color, align: 'center', c }); };
    tag(P([1, 0]), 'column 1', c.teal);
    tag(P([0, 1]), 'column 2', c.magenta);
    tag(R(st.v), 'v', c.purple, 16);
    tag(P(st.v), 'Mv', c.purple);
    const active = s.drag?.target;
    handleDot(ctx, ...P([1, 0]), c.teal, c, active === s.handles[0]);
    handleDot(ctx, ...P([0, 1]), c.magenta, c, active === s.handles[1]);
    handleDot(ctx, ...R(st.v), c.purple, c, active === s.handles[2]);
  }

  update();
  return () => { anim?.stop(); stage.destroy(); };
}

/* ------------------------------------------------------------------------ */
/* Lesson content                                                            */
/* ------------------------------------------------------------------------ */

export default {
  render() {
    return `
${part('intuition', 'Many numbers at once')}

<p>In lesson 1 the input was a single number: hours of revision. Real inputs are rarely that simple. A flat has a floor area, a number of bedrooms and a distance to the station. A small greyscale photo is 784 pixel brightnesses. Later in this course, every word a language model reads becomes a list of several thousand numbers.</p>

<p>A list of numbers is called a ${term('vector')}. The number of entries is its ${term('dimension')}: a flat described by (area, bedrooms, distance) is a 3-dimensional vector. Machine learning is mostly arithmetic on vectors, so this lesson builds the three operations everything else uses.</p>

<h3>Two ways to see a vector</h3>
<p>A computer sees a vector as an array, <code>[3, 1]</code>. You can also see it as an <strong>arrow</strong> from the origin to the point (3, 1): three steps right, one step up. The arrow picture only works for two or three dimensions, but here is the good news: every rule you see in 2D works identically in 784 dimensions. The arithmetic doesn't care whether you can picture it.</p>

<p>Two operations come straight from the arrow picture:</p>
<ul>
  <li><strong>Adding</strong> two vectors adds matching entries: (3, 1) + (1, 2) = (4, 3). As arrows: put the second arrow's tail on the first arrow's tip.</li>
  <li><strong>Scaling</strong> multiplies every entry by one number: 2 × (3, 1) = (6, 2). The arrow keeps its direction and gets longer (or flips round, if the number is negative). A single ordinary number like this is called a ${term('scalar')}, to tell it apart from a vector.</li>
</ul>
<p>An arrow's ${term('length')} comes from Pythagoras: the arrow (3, 1) has length ${m`\sqrt{3^2 + 1^2} \approx 3.16`}.</p>

<h3>The dot product: how much two vectors agree</h3>
<p>The ${term('dot product')} of two vectors multiplies matching entries and adds the results, giving a single number: (3, 1) · (1, 2) = 3×1 + 1×2 = 5. That looks like arbitrary arithmetic, but it has a geometric meaning that runs through the whole of machine learning: <strong>the dot product measures how much two vectors point the same way</strong>, scaled by how long they are.</p>
<ul>
  <li>Pointing roughly the same way: large and positive.</li>
  <li>At right angles (${term('perpendicular')}): exactly zero. They share nothing.</li>
  <li>Pointing roughly opposite ways: negative.</li>
</ul>
<p>Divide out the two lengths and you are left with the pure "same direction" part, the ${term('cosine similarity')}, which always lies between −1 and 1. This is how a search engine compares a query with documents and how a recommender compares your taste with films, and in lesson 10 it is how each word in a sentence decides which other words to pay attention to.</p>

<h3>Back to lesson 1, with many inputs</h3>
<p>Our model was ${m`\hat{y} = w\,x + b`}: multiply the input by a parameter and add another. With three inputs, say a flat's area, bedrooms and distance, the natural extension gives each input its own parameter and adds them up: ${m`\hat{y} = w_1 x_1 + w_2 x_2 + w_3 x_3 + b`}. Multiply matching entries and add: that's a dot product. So the model is just ${m`\hat{y} = \mathbf{w} \cdot \mathbf{x} + b`}. The parameters in ${m`\mathbf{w}`} are called the ${term('weights')}, because each says how much weight its input gets; ${m`b`} is called the ${term('bias')}. A model of this form is a ${term('linear model')}.</p>

<h3>Matrices: many dot products at once</h3>
<p>Suppose you want several predictions from the same input: a flat's rent, its sale price and its energy bill, each with its own weights. Stack the three weight vectors as the rows of a grid of numbers. That grid is a ${term('matrix')}. Multiplying a matrix by a vector takes the dot product of each row with the vector, and collects the answers into a new vector. One matrix, many linear models, computed together. Lesson 6 shows that a layer of a neural network is exactly this, plus one small twist.</p>

<p>Matrices also have a geometric meaning, and it's the most useful way to picture them: <strong>a matrix moves every point in space</strong>. It can rotate, stretch, shear or flip the plane, but it always keeps the origin fixed and keeps grid lines straight, parallel and evenly spaced. And the matrix is fully described by where it sends the two unit arrows (1, 0) and (0, 1). Those two landing points are its two columns.</p>

${part('play', 'Arrows, similarity and transformations')}

<p>Start with single vectors. Drag the arrow tips; switch between adding, scaling and the dot product.</p>

${widget('vectors')}

<p>In the dot-product view, the thick green or red bar along <b>a</b> is the <em>shadow</em> that <b>b</b> casts onto <b>a</b>'s line, called its projection. The dot product equals that shadow's length times the length of <b>a</b>, negative when the shadow points backwards. When <b>b</b> is at right angles to <b>a</b>, the shadow vanishes and so does the dot product.</p>

<p>Now use dot products for something real: ranking. This is a miniature version of how recommendation and search systems work, with three dimensions instead of hundreds.</p>

${widget('taste')}

<p>Finally, matrices. The faint square grid is the plane before the transformation; the blue grid is the same plane after it.</p>

${widget('matrix')}

${callout('note', 'The one thing to remember about matrices', '<p>A matrix is a function that takes a vector and returns a vector, and it can only do <em>linear</em> things: rotate, stretch, shear, flip, squash. It can never bend a straight line. Lesson 6 will need something that can bend; that is where the "one small twist" comes in.</p>')}

${part('maths', 'The notation')}

<h4>Vectors</h4>
<p>We write vectors in bold, and their entries with subscripts. A vector with ${m`d`} entries lives in ${m`\mathbb{R}^d`}, read "R-d", meaning "lists of ${m`d`} real numbers":</p>
${M`\mathbf{a} = (a_1, a_2, \dots, a_d) \in \mathbb{R}^d`}
<p>Addition and scaling work entry by entry:</p>
${M`\mathbf{a} + \mathbf{b} = (a_1 + b_1,\ \dots,\ a_d + b_d) \qquad c\,\mathbf{a} = (c\,a_1,\ \dots,\ c\,a_d)`}
<p>The length (also called the <em>norm</em>) is Pythagoras in ${m`d`} dimensions:</p>
${M`\lVert \mathbf{a} \rVert = \sqrt{a_1^2 + a_2^2 + \dots + a_d^2}`}

<h4>The dot product</h4>
${M`\mathbf{a} \cdot \mathbf{b} = \sum_{i=1}^{d} a_i\, b_i = a_1 b_1 + a_2 b_2 + \dots + a_d b_d`}
<p>Two facts make it useful. First, a vector dotted with itself gives its squared length: ${m`\mathbf{a}\cdot\mathbf{a} = \lVert\mathbf{a}\rVert^2`}. Second, the geometric meaning:</p>
${M`\mathbf{a} \cdot \mathbf{b} = \lVert \mathbf{a} \rVert \, \lVert \mathbf{b} \rVert \cos\theta`}
<p>where ${m`\theta`} (theta) is the angle between the arrows. The cosine of an angle is 1 at 0°, 0 at 90° and −1 at 180°, which is exactly the "agree, unrelated, disagree" pattern you saw in the widget. Rearranging gives cosine similarity:</p>
${M`\cos\theta = \frac{\mathbf{a}\cdot\mathbf{b}}{\lVert \mathbf{a} \rVert \, \lVert \mathbf{b} \rVert}`}

${callout('aside', 'Why the geometric formula is true (optional)', `<p>Expand the squared length of ${m`\mathbf{a} - \mathbf{b}`} using the entry-by-entry definition: ${m`\lVert \mathbf{a} - \mathbf{b} \rVert^2 = \lVert\mathbf{a}\rVert^2 + \lVert\mathbf{b}\rVert^2 - 2\,\mathbf{a}\cdot\mathbf{b}`}. The law of cosines from school geometry says the same side of the triangle satisfies ${m`\lVert \mathbf{a} - \mathbf{b} \rVert^2 = \lVert\mathbf{a}\rVert^2 + \lVert\mathbf{b}\rVert^2 - 2\lVert\mathbf{a}\rVert\lVert\mathbf{b}\rVert\cos\theta`}. Compare the two and the dot product must equal ${m`\lVert\mathbf{a}\rVert\lVert\mathbf{b}\rVert\cos\theta`}.</p>`)}

<p>The linear model from lesson 1, now with ${m`d`} inputs, is</p>
${M`\hat{y} = \mathbf{w} \cdot \mathbf{x} + b`}

<h4>Matrices</h4>
<p>A matrix with ${m`m`} rows and ${m`n`} columns is an "${m`m \times n`} matrix". The entry in row ${m`i`}, column ${m`j`} is ${m`A_{ij}`}. Multiplying an ${m`m \times n`} matrix by a vector in ${m`\mathbb{R}^n`} gives a vector in ${m`\mathbb{R}^m`}, one entry per row:</p>
${M`(A\mathbf{x})_i = \sum_{j=1}^{n} A_{ij}\, x_j = (\text{row } i \text{ of } A) \cdot \mathbf{x}`}
<p>For a 2 × 2 matrix you can read the same product two ways. Row by row, it's two dot products. Column by column, it's a mix of the columns, weighted by the entries of the input:</p>
${M`\begin{bmatrix} a & b \\ c & d \end{bmatrix} \begin{bmatrix} x \\ y \end{bmatrix} = \begin{bmatrix} a x + b y \\ c x + d y \end{bmatrix} = x \begin{bmatrix} a \\ c \end{bmatrix} + y \begin{bmatrix} b \\ d \end{bmatrix}`}
<p>The column view explains the widget: the input (1, 0) picks out exactly column 1, and (0, 1) picks out column 2.</p>

<h4>Multiplying matrices</h4>
<p>Applying matrix ${m`B`} and then matrix ${m`A`} is itself a transformation, and its matrix is the product ${m`AB`}. Entry ${m`(i, j)`} of the product is row ${m`i`} of ${m`A`} dotted with column ${m`j`} of ${m`B`}:</p>
${M`(AB)_{ij} = \sum_{k} A_{ik} B_{kj} \qquad (AB)\,\mathbf{x} = A\,(B\,\mathbf{x})`}
<p>The shapes must fit: an ${m`m \times n`} matrix times an ${m`n \times p`} matrix gives an ${m`m \times p`} matrix. Order matters: in general ${m`AB \ne BA`}. Rotating then stretching is not the same as stretching then rotating, as the code below checks.</p>

<h4>The transpose</h4>
<p>The ${term('transpose')} ${m`A^\top`} swaps rows and columns: ${m`(A^\top)_{ij} = A_{ji}`}. If you treat a vector as a one-column matrix, the dot product can be written as a matrix product, ${m`\mathbf{a}\cdot\mathbf{b} = \mathbf{a}^\top \mathbf{b}`}. You'll meet this form in papers, and in lesson 10.</p>

${part('code', 'Vectors and matrices in plain JavaScript')}

<p>Libraries like NumPy and PyTorch do all of this for you, very fast. Here it is from scratch, in a dozen lines, so there is no mystery about what they compute.</p>

${code('linalg', 'Dot products and matrices from scratch')}
`;
  },

  widgets: {
    vectors: mountVectors,
    taste: mountTaste,
    matrix: mountMatrix,
  },

  code: {
    linalg: `
// A vector is an array of numbers; a matrix is an array of rows.
const dot = (a, b) => a.reduce((sum, ai, i) => sum + ai * b[i], 0);
const length = (a) => Math.sqrt(dot(a, a));
const cosine = (a, b) => dot(a, b) / (length(a) * length(b));

// Matrix × vector: dot each row with the vector.
const matVec = (A, x) => A.map((row) => dot(row, x));

// Matrix × matrix: entry (i, j) is row i of A dotted with column j of B.
const column = (B, j) => B.map((row) => row[j]);
const matMul = (A, B) => A.map((row) => B[0].map((_, j) => dot(row, column(B, j))));

const a = [3, 1];
const b = [1, 2];
console.log('a · b =', dot(a, b));
console.log('|a| =', length(a).toFixed(3));
console.log('cos θ =', cosine(a, b).toFixed(3), ' so θ ≈', (Math.acos(cosine(a, b)) * 180 / Math.PI).toFixed(1), 'degrees');
console.log('perpendicular:', dot([2, 1], [-1, 2]));

// A linear model with three inputs is a dot product plus a bias.
// Made-up flat: area (m²), bedrooms, minutes to the station. Made-up weights.
const weights = [14, 120, -9];
const bias = 300;
const flat = [52, 2, 8];
console.log('predicted monthly rent: £' + (dot(weights, flat) + bias));

// Several linear models at once: one matrix, one row per model.
const W = [
  [14, 120, -9],     // rent
  [3.1, 25, -2.2],   // sale price, in £1000s
  [0.9, 4, 0],       // monthly energy bill
];
console.log('three predictions:', matVec(W, flat));

// Rotation by 90° and stretching, as matrices.
const rotate90 = [[0, -1], [1, 0]];
const stretchX = [[2, 0], [0, 1]];
console.log('rotate (1, 0):', matVec(rotate90, [1, 0]));
console.log('rotate then stretch:', matMul(stretchX, rotate90));
console.log('stretch then rotate:', matMul(rotate90, stretchX));
console.log('same?', JSON.stringify(matMul(stretchX, rotate90)) === JSON.stringify(matMul(rotate90, stretchX)));
`,
  },

  keyIdeas: [
    'A <strong>vector</strong> is a list of numbers, and also an arrow. Rules worked out in 2D hold in any number of dimensions.',
    'The <strong>dot product</strong> multiplies matching entries and adds them. It is large when two vectors point the same way, zero at right angles and negative when opposed.',
    '<strong>Cosine similarity</strong> is the dot product with the lengths divided out: direction only, between −1 and 1.',
    'A <strong>linear model</strong> with many inputs is a dot product plus a bias: <em>ŷ</em> = <b>w</b> · <b>x</b> + <em>b</em>.',
    'A <strong>matrix</strong> times a vector is one dot product per row. Geometrically it transforms space, and its columns show where (1, 0) and (0, 1) land.',
    'Multiplying matrices composes transformations, and the order matters.',
  ],

  checks: [
    { q: 'What is (2, −1, 3) · (4, 4, 1)?', a: '<p>2×4 + (−1)×4 + 3×1 = 8 − 4 + 3 = 7.</p>' },
    { q: 'Two vectors have a dot product of zero. What does that tell you?', a: '<p>They are perpendicular (at right angles), unless one of them is the zero vector. In similarity terms, they share nothing.</p>' },
    { q: 'Why might a recommender prefer cosine similarity to the raw dot product?', a: '<p>The raw dot product grows with vector length, so an item that scores high on everything (a long vector) can beat items that match your taste more closely. Cosine similarity compares direction only.</p>' },
    { q: 'A 3 × 2 matrix multiplies a vector. How many entries must the vector have, and how many does the result have?', a: '<p>The vector needs 2 entries (one per column); the result has 3 (one per row).</p>' },
    { q: 'Where does the matrix [[0, −1], [1, 0]] send the vector (1, 0)? What does the matrix do?', a: '<p>To its first column, (0, 1). It sends (0, 1) to (−1, 0). It rotates the plane by 90° anticlockwise.</p>' },
  ],

  terms: [
    { term: 'Vector', def: 'A list of numbers, such as (3, 1). Also pictured as an arrow from the origin.' },
    { term: 'Dimension', def: 'The number of entries in a vector.' },
    { term: 'Scalar', def: 'A single number, as opposed to a vector.' },
    { term: 'Length (norm)', def: 'How long a vector’s arrow is: the square root of the sum of its squared entries, written ‖a‖.' },
    { term: 'Dot product', def: 'Multiply matching entries of two vectors and add: a · b. Large when they point the same way, zero at right angles, negative when opposed.' },
    { term: 'Perpendicular', def: 'At right angles. Two vectors are perpendicular when their dot product is zero.' },
    { term: 'Cosine similarity', def: 'The dot product divided by both lengths: the cosine of the angle between two vectors, from −1 to 1.' },
    { term: 'Weights', def: 'The parameters that multiply each input in a linear model, collected into a vector w.' },
    { term: 'Bias', def: 'The extra parameter b added after the weighted sum in a linear model.' },
    { term: 'Linear model', def: 'A model of the form ŷ = w · x + b: a weighted sum of the inputs plus a bias.' },
    { term: 'Matrix', def: 'A grid of numbers with rows and columns. Multiplying it by a vector dots each row with the vector, transforming the vector.' },
    { term: 'Transpose', def: 'A matrix with its rows and columns swapped, written Aᵀ.' },
  ],
};
