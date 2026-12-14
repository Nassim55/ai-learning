// Lesson 1: What "learning" means.
// Introduces: example, input, target, model, parameter, prediction, error, loss, mean squared error,
// learning/training, parameter space, loss surface, generalisation.

import { m, M } from '../js/tex.js';
import { part, term, callout, widget, code } from '../js/ui.js';
import { frame, panels, slider, toggle, button, segmented, readout, fmt, alpha, clamp, h, animate } from '../js/widgets/kit.js';
import { Stage, Plot, line, dot, handleDot, label, star } from '../js/widgets/canvas.js';
import { renderHeatmap, drawHeatmap } from '../js/widgets/heatmap.js';
import { revision, moments, mseFromMoments, leastSquares } from '../js/lib/data.js';

const W_RANGE = [-5, 15];
const B_RANGE = [-10, 90];

/* ------------------------------------------------------------------------ */
/* Static figure: rules versus examples                                      */
/* ------------------------------------------------------------------------ */

function rulesFigure() {
  // Two small plots of the same 24 students. The line is the real least-squares fit.
  const { w, b } = leastSquares(moments(revision));
  const L = 34, R = 290, T = 72, B = 222;
  const X = (hours) => L + (hours / 10) * (R - L);
  const Y = (mark) => B - (mark / 100) * (B - T);
  const mono = (weight = 500) => `font:${weight} 11px var(--font-mono);letter-spacing:.06em`;
  const txt = (x, y, s, style, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" style="${style}">${s}</text>`;
  const muted = `fill:var(--muted);${mono()}`;

  const panel = (kicker, title, aria, body) => `<svg viewBox="0 0 300 262" role="img" aria-label="${aria}">
    ${txt(0, 14, kicker, `fill:var(--muted);${mono()}`)}
    ${txt(0, 35, title, 'fill:var(--text);font:600 15px var(--font-ui)')}
    <path d="M${L} ${T - 4} V${B} H${R + 4}" style="fill:none;stroke:var(--border-strong)" stroke-width="1"/>
    ${txt(L - 6, 60, 'MARK', muted)}
    ${txt(L - 6, Y(0) + 4, '0', muted, 'end')}${txt(L - 6, Y(100) + 4, '100', muted, 'end')}
    ${txt(X(0), B + 16, '0', muted, 'middle')}${txt(X(10), B + 16, '10', muted, 'middle')}
    ${txt(R + 4, B + 34, 'HOURS REVISED', muted, 'end')}
    ${body}
  </svg>`;

  const fit = `<line x1="${X(0)}" y1="${Y(b)}" x2="${X(10)}" y2="${Y(10 * w + b)}" style="stroke:var(--c-teal)" stroke-width="2.5" stroke-linecap="round"/>`;

  const hx = 4, hy = w * hx + b;
  const given = panel('ORDINARY PROGRAMMING', 'The line is given',
    `Ordinary programming: a rule, drawn as a line, is given. An input of ${hx} hours is read off the line as a mark of ${Math.round(hy)}.`,
    `${fit}
    <path d="M${X(hx)} ${B} V${Y(hy)} H${L}" style="fill:none;stroke:var(--muted)" stroke-width="1.2" stroke-dasharray="3 3"/>
    <circle cx="${X(hx)}" cy="${Y(hy)}" r="5" style="fill:var(--c-teal)"/>
    ${txt(X(hx), B + 16, hx, `fill:var(--text);${mono(600)}`, 'middle')}
    ${txt(L - 6, Y(hy) + 4, Math.round(hy), `fill:var(--c-teal);${mono(600)}`, 'end')}`);

  const dots = revision.x.map((h, i) => `<circle cx="${X(h).toFixed(1)}" cy="${Y(revision.y[i]).toFixed(1)}" r="4.2" style="fill:var(--c-magenta)" fill-opacity="0.85"/>`).join('');
  const found = panel('MACHINE LEARNING', 'The dots are given',
    `Machine learning: ${revision.n} example students, drawn as dots, are given. The line through them has to be found.`,
    `${dots}${fit}
    ${txt(R, Y(10 * w + b) - 10, 'FOUND', `fill:var(--c-teal);${mono(600)}`, 'end')}`);

  return `<figure class="fig"><div class="fig-pair">${given}${found}</div>
  <figcaption>Ordinary programming starts with the rule, here a line, and reads answers off it. Machine learning starts with examples, the dots, and has to find the line.</figcaption></figure>`;
}

/* ------------------------------------------------------------------------ */
/* Widget: fit a line by hand, and see it as a point in parameter space      */
/* ------------------------------------------------------------------------ */

function mountFitLine(host) {
  const mo = moments(revision);
  const best = leastSquares(mo);
  const bestLoss = mseFromMoments(mo, best.w, best.b);
  const loss = (w, b) => mseFromMoments(mo, w, b);
  const START = { w: 1.5, b: 55 };
  const st = { ...START, errors: true, squares: false, reveal: false, hoverX: null, trail: [] };
  const HX = [1, 9]; // where the two line handles sit (hours)

  const f = frame(host, {
    title: 'Fit a line by hand',
    wide: true,
    onReset: reset,
    caption: `<strong>Try this</strong><ol>
      <li>Drag the two teal handles until the line looks right to you. Note your loss.</li>
      <li>Switch on <em>squares</em>. Each square's area is one squared error, so the loss is their average area. Make the total area as small as you can.</li>
      <li>Watch the right-hand panel as you go. Drag the teal dot there instead, along the dark valley: the line pivots, yet the loss barely changes.</li>
      <li>Press <em>Reveal best fit</em> to see how close you got.</li></ol>`,
  });
  const [left, right] = panels(f.stage, [
    'Data: exam mark against hours of revision <span class="hint">point to predict</span>',
    'Parameter space: every line is one point <span class="hint">darker = lower loss</span>',
  ]);

  const pData = new Plot({ x: [0, 10], y: [0, 100], pad: { l: 34, r: 10, t: 10, b: 26 } });
  const pPar = new Plot({ x: W_RANGE, y: B_RANGE, pad: { l: 34, r: 10, t: 10, b: 26 } });
  let hm = null;
  let hmKey = '';

  const sData = new Stage(left.body, { aspect: 0.82, minHeight: 250, maxHeight: 400, draw: drawData, label: 'Scatter plot of exam marks against hours of revision with an adjustable line' });
  const sPar = new Stage(right.body, { aspect: 0.82, minHeight: 250, maxHeight: 400, draw: drawPar, label: 'Heatmap of the loss for every slope and intercept' });

  // Line handles: drag vertically to move the line through that point.
  HX.forEach((hx, i) => {
    sData.addHandle({
      pos: () => [pData.X(hx), clamp(pData.Y(st.w * hx + st.b), pData.top, pData.top + pData.h)],
      move: (px, py) => {
        const yThis = clamp(pData.iy(py), -20, 120);
        const other = HX[1 - i];
        const yOther = st.w * other + st.b;
        const w = (yThis - yOther) / (hx - other);
        setParams(w, yThis - w * hx);
      },
      end: commitTrail,
    });
  });
  sData.onHover = (p) => {
    st.hoverX = p && pData.inside(p[0], p[1]) ? clamp(pData.ix(p[0]), 0, 10) : null;
  };
  sData.onClick = sData.onHover; // a tap predicts too, on touch screens

  // Parameter-space handle, plus click anywhere to jump there.
  sPar.addHandle({
    pos: () => [pPar.X(st.w), pPar.Y(st.b)],
    move: (px, py) => setParams(pPar.ix(px), pPar.iy(py)),
    end: commitTrail,
  });
  sPar.onClick = (p) => {
    if (!pPar.inside(p[0], p[1])) return;
    setParams(pPar.ix(p[0]), pPar.iy(p[1]));
    commitTrail();
  };

  const wS = slider({ label: { tex: 'w', aria: 'w, slope' }, min: W_RANGE[0], max: W_RANGE[1], step: 0.1, value: st.w, format: (v) => fmt(v, 1), onInput: (v) => setParams(v, st.b), color: 'var(--c-teal)' });
  const bS = slider({ label: { tex: 'b', aria: 'b, intercept' }, min: B_RANGE[0], max: B_RANGE[1], step: 0.5, value: st.b, format: (v) => fmt(v, 1), onInput: (v) => setParams(st.w, v), color: 'var(--c-teal)' });
  const tErr = toggle('Errors', st.errors, (v) => { st.errors = v; redraw(); });
  const tSq = toggle('Squares', st.squares, (v) => { st.squares = v; redraw(); });
  const revealBtn = button('Reveal best fit', () => { st.reveal = !st.reveal; revealBtn.textContent = st.reveal ? 'Hide best fit' : 'Reveal best fit'; update(); });
  f.controls.append(wS.el, bS.el, h('div', { class: 'ctl-group' }, tErr.el, tSq.el, revealBtn));

  const rLine = readout('Your line');
  const rLoss = readout('Your loss (mean squared error)', { cls: 'big' });
  const rBest = readout('Best possible loss', { cls: 'big' });
  const status = h('div', { class: 'widget-status' });
  f.readouts.append(rLine.el, rLoss.el, rBest.el, h('div', { class: 'readout wide', style: { background: 'none', border: 'none', padding: '0 2px' } }, status));

  function setParams(w, b) {
    st.w = clamp(w, W_RANGE[0], W_RANGE[1]);
    st.b = clamp(b, B_RANGE[0], B_RANGE[1]);
    update();
  }

  function commitTrail() {
    const last = st.trail[st.trail.length - 1];
    if (!last || last[0] !== st.w || last[1] !== st.b) st.trail.push([st.w, st.b]);
    if (st.trail.length > 40) st.trail.shift();
  }

  function update() {
    wS.set(st.w);
    bS.set(st.b);
    const L = loss(st.w, st.b);
    rLine.set(`ŷ = ${fmt(st.w, 1)}x ${st.b < 0 ? '−' : '+'} ${fmt(Math.abs(st.b), 1)}`);
    const ratio = L / bestLoss;
    rLoss.set(fmt(L, 1), ratio < 1.05 ? 'good' : null);
    rBest.set(st.reveal ? fmt(bestLoss, 1) : '?');
    if (ratio < 1.0005) status.textContent = 'That is the best possible line for this data.';
    else if (ratio < 1.05) status.textContent = `Within 5% of the best possible loss. Nicely done.`;
    else if (ratio < 1.5) status.textContent = `Close: ${fmt((ratio - 1) * 100, 0)}% above the best possible loss.`;
    else status.textContent = st.reveal ? '' : 'The best possible loss is hidden until you reveal it.';
    status.className = `widget-status${ratio < 1.05 ? ' good' : ''}`;
    redraw();
  }

  function redraw() { sData.redraw(); sPar.redraw(); }

  function reset() {
    Object.assign(st, START, { trail: [], reveal: false });
    revealBtn.textContent = 'Reveal best fit';
    update();
  }

  function drawData(ctx, s) {
    const c = s.colors;
    pData.layout(s.width, s.height);
    pData.frame(ctx, c, { xLabel: 'hours', yLabel: 'mark', xTicks: 5, yTicks: 5 });
    ctx.save();
    pData.clip(ctx);
    const { x, y } = revision;
    // Errors (and their squares)
    for (let i = 0; i < x.length; i++) {
      const yhat = st.w * x[i] + st.b;
      const px = pData.X(x[i]);
      const py = pData.Y(y[i]);
      const ph = pData.Y(yhat);
      if (st.squares) {
        const side = Math.abs(ph - py);
        const top = Math.min(py, ph);
        const goLeft = px + side > pData.left + pData.w;
        ctx.fillStyle = alpha(c.red, 0.1);
        ctx.strokeStyle = alpha(c.red, 0.45);
        ctx.lineWidth = 1;
        ctx.fillRect(goLeft ? px - side : px, top, side, side);
        ctx.strokeRect(goLeft ? px - side : px, top, side, side);
      }
      if (st.errors || st.squares) line(ctx, px, py, px, ph, { color: alpha(c.red, 0.85), width: 1.6 });
    }
    // Best line (ghost)
    if (st.reveal) {
      line(ctx, pData.X(0), pData.Y(best.b), pData.X(10), pData.Y(best.w * 10 + best.b), { color: c.green, width: 2, dash: [6, 5] });
    }
    // The model
    line(ctx, pData.X(0), pData.Y(st.b), pData.X(10), pData.Y(st.w * 10 + st.b), { color: c.teal, width: 2.8 });
    // Data points
    for (let i = 0; i < x.length; i++) dot(ctx, pData.X(x[i]), pData.Y(y[i]), 4.2, { fill: c.magenta, stroke: c.bg, width: 1.2 });
    ctx.restore();

    // Hover prediction
    if (st.hoverX != null) {
      const yhat = st.w * st.hoverX + st.b;
      const px = pData.X(st.hoverX);
      line(ctx, px, pData.top, px, pData.top + pData.h, { color: c.muted, width: 1, dash: [3, 4] });
      if (yhat >= -5 && yhat <= 105) {
        dot(ctx, px, pData.Y(yhat), 5, { fill: c.teal, stroke: c.bg, width: 2 });
        const right = px < pData.left + pData.w * 0.6;
        label(ctx, `${fmt(st.hoverX, 1)} h → predicts ${fmt(yhat, 0)}`, px + (right ? 10 : -10), clamp(pData.Y(yhat) - 16, pData.top + 10, pData.top + pData.h - 10), { align: right ? 'left' : 'right', color: c.teal, c });
      }
    }
    HX.forEach((hx) => {
      const py = clamp(pData.Y(st.w * hx + st.b), pData.top, pData.top + pData.h);
      handleDot(ctx, pData.X(hx), py, c.teal, c, s.drag != null);
    });
  }

  function drawPar(ctx, s) {
    const c = s.colors;
    pPar.layout(s.width, s.height);
    const key = `${s.width}x${s.height}`;
    if (key !== hmKey) { hm = renderHeatmap(pPar, loss, { levels: 16 }); hmKey = key; }
    pPar.frame(ctx, c, { xLabel: 'w (slope)', yLabel: 'b (intercept)', xTicks: 5, yTicks: 5, background: false, grid: false });
    drawHeatmap(ctx, pPar, hm);
    ctx.save();
    pPar.clip(ctx);
    // Your recent attempts
    if (st.trail.length) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      st.trail.forEach(([w, b], i) => (i ? ctx.lineTo(pPar.X(w), pPar.Y(b)) : ctx.moveTo(pPar.X(w), pPar.Y(b))));
      ctx.lineTo(pPar.X(st.w), pPar.Y(st.b));
      ctx.stroke();
      ctx.setLineDash([]);
      for (const [w, b] of st.trail) dot(ctx, pPar.X(w), pPar.Y(b), 2.5, { fill: 'rgba(255,255,255,0.8)' });
    }
    if (st.reveal) star(ctx, pPar.X(best.w), pPar.Y(best.b), 9, { fill: c.green, stroke: '#fff', width: 1.5 });
    ctx.restore();
    const px = pPar.X(st.w);
    const py = pPar.Y(st.b);
    dot(ctx, px, py, 8.5, { fill: c.teal, stroke: '#fff', width: 2.5 });
    const right = px < pPar.left + pPar.w * 0.62;
    label(ctx, `loss ${fmt(loss(st.w, st.b), 0)}`, px + (right ? 14 : -14), py, { align: right ? 'left' : 'right', color: '#fff', halo: 'rgba(0,0,0,0.55)', c });
  }

  update();
  return () => { sData.destroy(); sPar.destroy(); };
}

/* ------------------------------------------------------------------------ */
/* Widget: train a tiny model by random nudges, then ask it questions        */
/* ------------------------------------------------------------------------ */

function mountTrain(host) {
  const mo = moments(revision);
  const best = leastSquares(mo);
  const bestLoss = mseFromMoments(mo, best.w, best.b);
  const loss = (w, b) => mseFromMoments(mo, w, b);
  const START = { w: -3, b: 85 };                       // a bad line: more revision, lower marks
  const SIZES = { small: 0.1, medium: 0.35, large: 1.4 }; // largest nudge to w; b gets 5× (its range is wider)
  const PATIENCE = 200;                                 // stop after this many useless nudges in a row
  const PER_FRAME = 2;
  const noise = () => Math.random() * 2 - 1; // uniform in [−1, 1]

  const st = { size: 'medium', hours: 4.25 };
  let anim = null;

  const f = frame(host, {
    title: 'Train a tiny model, then ask it',
    wide: true,
    onReset: reset,
    caption: `<strong>Try this</strong><ol>
      <li>Press <em>Train</em> and watch both panels. The line swings into place while its dot in parameter space walks downhill.</li>
      <li>Watch the strip underneath. It logs every nudge in order, left to right and row by row: a tall green bar was kept, a short red one was undone. Early on most nudges help. Near the end almost none do, and after 200 misses in a row training stops.</li>
      <li>Press <em>Reset</em>, then <em>Step</em> a few times to try one nudge at a time. The tried line shows green if it lowers the loss and red if it doesn't.</li>
      <li>When training stops, drag the teal marker along the hours axis to ask the model about new students. Set it before training and you can watch the answer change as the model learns.</li>
      <li>Train with <em>Large</em> nudges, then <em>Small</em>, and compare the strips. Large ones help fast at first, then almost all overshoot. Small ones are steady but slow.</li></ol>`,
  });
  const [left, right] = panels(f.stage, [
    'The model and the data <span class="hint">drag the marker to ask</span>',
    'Parameter space <span class="hint">the trail of kept nudges</span>',
  ]);

  const pData = new Plot({ x: [0, 10], y: [0, 100], pad: { l: 34, r: 10, t: 10, b: 26 } });
  const pPar = new Plot({ x: W_RANGE, y: B_RANGE, pad: { l: 34, r: 10, t: 10, b: 26 } });
  let hm = null;
  let hmKey = '';
  const sData = new Stage(left.body, { aspect: 0.82, minHeight: 250, maxHeight: 400, draw: drawData, label: 'Scatter plot of exam marks against hours of revision, with the line being trained and a marker to ask for a prediction' });
  const sPar = new Stage(right.body, { aspect: 0.82, minHeight: 250, maxHeight: 400, draw: drawPar, label: 'Heatmap of the loss over slope and intercept, with the path the training takes' });

  // A log of every nudge tried: one bar each, in order, left to right and row by row.
  const strip = h('div', { class: 'nudge-strip' },
    h('div', { class: 'panel-label', html: 'Every nudge tried, in order <span class="hint"><span class="key kept"></span>kept <span class="key undone"></span>undone</span>' }));
  f.stage.append(strip);
  const sStrip = new Stage(strip, { aspect: 0.1, minHeight: 130, maxHeight: 130, draw: drawStrip, label: 'Every nudge tried, in order: tall green bars were kept, short red bars were undone' });

  const snap = (x) => clamp(Math.round(x * 4) / 4, 0, 10);
  sData.addHandle({
    pos: () => [pData.X(st.hours), pData.top + pData.h],
    move: (px) => setHours(snap(pData.ix(px))),
  });
  sData.onClick = (p) => { if (pData.inside(p[0], p[1])) setHours(snap(pData.ix(p[0]))); };

  const trainBtn = button('Train', toggleTrain, { primary: true });
  const stepBtn = button('Step', () => { pause(); nudge(); st.showTry = true; update(); });
  const sizeSeg = segmented(
    [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'large', label: 'Large' }],
    st.size, (v) => { st.size = v; st.streak = 0; st.done = false; update(); }, { label: 'Nudge size' });
  const hoursS = slider({ label: 'Ask: hours', min: 0, max: 10, step: 0.25, value: st.hours, format: (v) => fmt(v, 2), onInput: (v) => setHours(v), color: 'var(--c-teal)' });
  f.controls.append(h('div', { class: 'ctl-group' }, trainBtn, stepBtn), sizeSeg.el, hoursS.el);

  const rTried = readout('Nudges tried');
  const rKept = readout('Kept');
  const rLoss = readout('Loss (mean squared error)', { cls: 'big' });
  const rModel = readout('The model');
  const rAsk = readout('The model’s answer', { cls: 'big' });
  const status = h('div', { class: 'widget-status' });
  const askNote = h('div', { class: 'widget-status' });
  f.readouts.append(rTried.el, rKept.el, rLoss.el, rModel.el, rAsk.el,
    h('div', { class: 'readout wide', style: { background: 'none', border: 'none', padding: '0 2px' } }, status, askNote));

  function nudge() {
    const s = SIZES[st.size];
    const w = st.w + s * noise();
    const b = st.b + 5 * s * noise();
    const L = loss(w, b);
    const keep = L < st.L;
    st.tried++;
    st.history.push(keep ? 1 : 0);
    st.last = { w, b, L, from: st.L, keep };
    if (keep) {
      Object.assign(st, { w, b, L, streak: 0 });
      st.kept++;
      st.trail.push([w, b]);
    } else if (++st.streak >= PATIENCE) st.done = true;
  }

  function toggleTrain() {
    if (anim) { pause(); update(); return; }
    if (st.done) { st.done = false; st.streak = 0; }
    st.showTry = false;
    trainBtn.textContent = 'Pause';
    anim = animate(() => {
      for (let k = 0; k < PER_FRAME && !st.done; k++) nudge();
      update();
      if (st.done) { pause(); update(); return false; }
      return true;
    });
  }

  function pause() {
    anim?.stop();
    anim = null;
    trainBtn.textContent = 'Train';
  }

  function setHours(v) {
    st.hours = v;
    hoursS.set(v);
    update();
  }

  const predict = (x) => st.w * x + st.b;

  function update() {
    const ratio = st.L / bestLoss;
    rTried.set(st.tried.toLocaleString('en-GB'));
    rKept.set(st.kept.toLocaleString('en-GB'));
    rLoss.set(fmt(st.L, 1), ratio < 1.01 ? 'good' : null);
    rModel.set(`ŷ = ${fmt(st.w, 2)}x ${st.b < 0 ? '−' : '+'} ${fmt(Math.abs(st.b), 2)}`);
    rAsk.set(`${fmt(st.hours, 2)} h → ${fmt(predict(st.hours), 0)} marks`);

    const t = st.last;
    let msg = '';
    let cls = '';
    if (anim) msg = 'Training: trying random nudges and keeping the ones that lower the loss.';
    else if (st.done) {
      msg = `Trained. ${PATIENCE} nudges in a row failed to lower the loss, so it stopped. Its loss is within ${fmt(Math.max(0, (ratio - 1) * 100), ratio < 1.001 ? 2 : 1)}% of the best possible. Now ask it about new students.`;
      cls = ' good';
    } else if (st.showTry && t) {
      msg = `Tried ŷ = ${fmt(t.w, 2)}x ${t.b < 0 ? '−' : '+'} ${fmt(Math.abs(t.b), 2)}. Loss ${fmt(t.from, 1)} → ${fmt(t.L, 1)}: ${t.keep ? 'lower, so the nudge is kept.' : 'higher, so the nudge is undone.'}`;
    } else if (st.tried === 0) msg = 'The model starts with a bad line. Press Train, or Step to try one nudge at a time.';
    else msg = 'Paused.';
    status.textContent = msg;
    status.className = `widget-status${cls}`;

    const marks = revision.x.flatMap((x, i) => (x === st.hours ? [revision.y[i]] : []));
    const hrs = `${fmt(st.hours, 2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} hours`;
    askNote.textContent = marks.length === 0
      ? `No student in the data revised for exactly ${hrs}, so this answer is a genuine prediction.`
      : marks.length === 1
        ? `One student revised for ${hrs} and scored ${marks[0]}.`
        : `${marks.length} students revised for ${hrs}. They scored ${marks.slice(0, -1).join(', ')} and ${marks[marks.length - 1]}: the model can't match them all.`;
    sData.redraw();
    sPar.redraw();
    sStrip.redraw();
  }

  function reset() {
    pause();
    Object.assign(st, START, { L: loss(START.w, START.b), tried: 0, kept: 0, streak: 0, done: false, last: null, showTry: false, trail: [[START.w, START.b]], history: [] });
    update();
  }

  function drawData(ctx, s) {
    const c = s.colors;
    pData.layout(s.width, s.height);
    pData.frame(ctx, c, { xLabel: 'hours', yLabel: 'mark', xTicks: 5, yTicks: 5 });
    ctx.save();
    pData.clip(ctx);
    const t = st.last;
    if (st.showTry && t) {
      line(ctx, pData.X(0), pData.Y(t.b), pData.X(10), pData.Y(t.w * 10 + t.b), { color: t.keep ? c.green : c.red, width: 2, dash: [6, 5] });
    }
    line(ctx, pData.X(0), pData.Y(st.b), pData.X(10), pData.Y(predict(10)), { color: c.teal, width: 2.8 });
    const { x, y } = revision;
    for (let i = 0; i < x.length; i++) dot(ctx, pData.X(x[i]), pData.Y(y[i]), 4.2, { fill: c.magenta, stroke: c.bg, width: 1.2 });
    ctx.restore();

    // The question: an input marker on the hours axis, read up to the line and across.
    const px = pData.X(st.hours);
    const yhat = predict(st.hours);
    const py = clamp(pData.Y(yhat), pData.top, pData.top + pData.h);
    const base = pData.top + pData.h;
    line(ctx, px, base, px, py, { color: c.teal, width: 1.2, dash: [3, 4] });
    line(ctx, px, py, pData.left, py, { color: c.teal, width: 1.2, dash: [3, 4] });
    dot(ctx, px, py, 5.5, { fill: c.teal, stroke: c.bg, width: 2 });
    const right = px < pData.left + pData.w * 0.6;
    label(ctx, `${fmt(st.hours, 2)} h → ${fmt(yhat, 0)}`, px + (right ? 10 : -10), clamp(py - 16, pData.top + 10, base - 10), { align: right ? 'left' : 'right', color: c.teal, c });
    handleDot(ctx, px, base, c.teal, c, s.drag != null);
  }

  function drawPar(ctx, s) {
    const c = s.colors;
    pPar.layout(s.width, s.height);
    const key = `${s.width}x${s.height}`;
    if (key !== hmKey) { hm = renderHeatmap(pPar, loss, { levels: 16 }); hmKey = key; }
    pPar.frame(ctx, c, { xLabel: 'w (slope)', yLabel: 'b (intercept)', xTicks: 5, yTicks: 5, background: false, grid: false });
    drawHeatmap(ctx, pPar, hm);
    ctx.save();
    pPar.clip(ctx);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    st.trail.forEach(([w, b], i) => (i ? ctx.lineTo(pPar.X(w), pPar.Y(b)) : ctx.moveTo(pPar.X(w), pPar.Y(b))));
    ctx.stroke();
    for (const [w, b] of st.trail) dot(ctx, pPar.X(w), pPar.Y(b), 2, { fill: 'rgba(255,255,255,0.85)' });
    const t = st.last;
    if (st.showTry && t) dot(ctx, pPar.X(t.w), pPar.Y(t.b), 6, { stroke: t.keep ? c.green : c.red, width: 2.5 });
    ctx.restore();
    dot(ctx, pPar.X(st.w), pPar.Y(st.b), 8.5, { fill: c.teal, stroke: '#fff', width: 2.5 });
  }

  const ROWS = 5;
  function drawStrip(ctx, s) {
    const c = s.colors;
    const W = s.width;
    const rowH = s.height / ROWS;
    const n = st.history.length;
    for (let r = 1; r <= ROWS; r++) line(ctx, 0, r * rowH - 3.5, W, r * rowH - 3.5, { color: alpha(c.muted, 0.2), width: 1, cap: 'butt' });
    if (!n) { label(ctx, 'No nudges tried yet', W / 2, s.height / 2, { align: 'center', color: c.muted, c }); return; }
    // Bars 6 px apart while they fit; after that, squeeze them so every nudge stays in view.
    const roomy = Math.floor(W / 6);
    const perRow = n <= ROWS * roomy ? roomy : Math.ceil(n / ROWS);
    const pitch = W / perRow;
    const bw = Math.max(1, pitch * 0.62);
    const tall = rowH - 8;
    const short = Math.round(tall * 0.4);
    for (let i = 0; i < n; i++) {
      const x = (i % perRow) * pitch;
      const bottom = (Math.floor(i / perRow) + 1) * rowH - 4;
      if (st.history[i]) { ctx.fillStyle = c.green; ctx.fillRect(x, bottom - tall, bw, tall); }
      else { ctx.fillStyle = alpha(c.red, 0.75); ctx.fillRect(x, bottom - short, bw, short); }
    }
  }

  reset();
  return () => { pause(); sData.destroy(); sPar.destroy(); sStrip.destroy(); };
}

/* ------------------------------------------------------------------------ */
/* Lesson content                                                            */
/* ------------------------------------------------------------------------ */

const xs = JSON.stringify(revision.x);
const ys = JSON.stringify(revision.y);

export default {
  render() {
    const mo = moments(revision);
    const best = leastSquares(mo);
    return `
${part('intuition', 'Rules versus examples')}

<p>In ordinary programming you write the rules and the computer applies them. To convert Celsius to Fahrenheit you write <code>f = c * 9 / 5 + 32</code>, and that is that.</p>

<p>Machine learning runs this backwards. You don't know the rule. What you have is a pile of examples, inputs paired with the right outputs, and you want the computer to find a rule that reproduces them. More than that: you want a rule that gives sensible outputs for inputs it has never seen.</p>

${rulesFigure()}

<p>Here is the running example for this lesson. Twenty-four students (made up, but realistic) each report how many hours they spent revising and the mark they got in the exam. Each student is one ${term('example')}: an ${term('input')} <em>x</em> (hours of revision) paired with a ${term('target')} <em>y</em> (their mark). A new student tells you they revised for four and a quarter hours. What mark would you predict?</p>

<p>A lookup table can't answer that. Nobody in the data revised for exactly that long, and students who revised for the same time got different marks anyway, because exams are noisy. You need a rule that captures the trend and ignores the noise.</p>

<h3>A model is a function with knobs</h3>

<p>Looking at the data, the trend is roughly a straight line. So we <em>choose</em> a family of functions, straight lines, and write the rule as</p>

${M`\text{predicted mark} = w \times \text{hours} + b`}

<p>This is a ${term('model')}: a function from inputs to outputs whose exact behaviour is set by some adjustable numbers. Those numbers, here ${m`w`} and ${m`b`}, are the model's ${term('parameters')}. Think of them as knobs. ${m`w`} is the slope: how many extra marks each extra hour is worth. ${m`b`} is the intercept: the mark the line predicts for no revision at all. Every setting of the two knobs gives a different line, and the model's output for a given input is its ${term('prediction')}.</p>

<p>Notice the split. <strong>We</strong> chose the shape (a straight line). The <strong>data</strong> will choose the knob settings. That second part is what "learning" refers to.</p>

<h3>Measuring how wrong a line is</h3>

<p>To pick good knob settings we need a way to score a line. For each student, the line's ${term('error')} is its prediction minus the actual mark. Positive means the line guessed too high; negative, too low.</p>

<p>We want one number for the whole dataset, so we combine the errors. Adding them up doesn't work: a big positive error and a big negative one would cancel out and look perfect. Instead we square each error (squares are never negative) and take the average. This is the ${term('mean squared error')}, and it is our ${term('loss')}: a single number that says how wrong the model is on the data. Lower is better; zero would mean every prediction is exactly right.</p>

${callout('key', 'The whole idea', `<p>${term('Learning')} (also called <em>training</em>) means: <strong>adjust the parameters to make the loss as small as possible.</strong></p><p>That's it. Every model in this course, up to large language models with hundreds of billions of parameters, is this idea scaled up: a function with parameters, a loss that measures how wrong it is on examples, and a way to turn the knobs so the loss goes down.</p>`)}

${part('play', 'Fit a line by hand')}

<p>Now be the learning algorithm yourself. The left panel shows the 24 students as magenta dots and your line in teal. The red segments are the errors. The right panel is something new: it shows <em>every possible line at once</em>.</p>

${widget('fit-line')}

<p>The right-hand panel is ${term('parameter space')}. Its horizontal axis is ${m`w`} and its vertical axis is ${m`b`}, so each point in it is one complete line, one complete model. The colour at each point is the loss of that line. Colouring every point by its loss turns parameter space into a landscape, called the ${term('loss surface')}, and learning is the search for its lowest point.</p>

<p>Two things are worth noticing:</p>
<ul>
  <li><strong>The valley is long and thin.</strong> Many lines are almost equally good: raise the slope and lower the intercept together and the line pivots about the middle of the data, where most of the students are. That's why fitting by eye feels slippery.</li>
  <li><strong>The lowest point is not zero.</strong> No straight line passes through every dot. The leftover loss is the noise that a line can't (and shouldn't) explain.</li>
</ul>

<p>Point at (or tap) the left panel to use your line: it predicts a mark for any number of hours, including ones no student reported. Doing well on new inputs like these is called ${term('generalisation')}, and it is the real goal. Fitting the 24 examples is only the means.</p>

<h3>Let the computer do it</h3>

<p>You turned the knobs by eye. A computer needs a recipe, and here is about the simplest one that works. Nudge both knobs by a small random amount and recompute the loss. If the loss went down, keep the nudge; if not, undo it. Repeat until nudges stop helping.</p>

${widget('train')}

<p>That is a complete, if tiny, machine learning model. Nobody told it the rule. It was given 24 examples and a loss, it found its two parameters by trial and error, and then it answered questions about students it had never seen.</p>

${callout('note', 'Why this matters later', `<p>The recipe in that widget is blind: it guesses a nudge, then checks. With two knobs, guessing works. A real neural network has millions or billions of parameters, and a random nudge to all of them almost never lines up with the way downhill, so each kept nudge gains almost nothing. Lesson 3 shows how to calculate the way downhill instead of guessing it.</p>`)}

${part('maths', 'Writing it down')}

<p>Maths notation is shorthand for the ideas above. Here is each piece.</p>

<p><strong>The data.</strong> We have ${m`n`} examples (here ${m`n = 24`}). The ${m`i`}-th example is the pair ${m`(x_i, y_i)`}: the small ${m`i`} is just an index, like <code>x[i]</code> in code.</p>

<p><strong>The model.</strong> A line with parameters ${m`w`} and ${m`b`}. A hat means "predicted", so ${m`\hat{y}_i`} (say "y-hat i") is the prediction for example ${m`i`}:</p>

${M`\hat{y}_i = w\,x_i + b`}

<p><strong>The error</strong> on example ${m`i`} is prediction minus target, ${m`\hat{y}_i - y_i`}.</p>

<p><strong>The loss.</strong> The capital Greek sigma, ${m`\textstyle\sum`}, means "add up". Read ${m`\sum_{i=1}^{n}`} as a for-loop: for ${m`i`} from 1 to ${m`n`}, add up whatever follows. So the mean squared error is</p>

${M`L(w, b) = \frac{1}{n} \sum_{i=1}^{n} \left( w\,x_i + b - y_i \right)^2`}

<p>Read it from the inside out: make a prediction, subtract the target, square it, add up over every example, divide by ${m`n`}.</p>

<p>Look at what ${m`L`} depends on. Once the data is collected, every ${m`x_i`} and ${m`y_i`} is a fixed number. The things that vary are ${m`w`} and ${m`b`}. So the loss is a function of the <em>parameters</em>, and that change of viewpoint is the whole trick: the right-hand panel above is simply a picture of ${m`L(w, b)`}.</p>

<p><strong>Learning</strong> is then a minimisation problem. The best parameters, written with stars, are</p>

${M`(w^\star, b^\star) = \underset{w,\,b}{\operatorname{arg\,min}}\; L(w, b)`}

<p>where ${m`\operatorname{arg\,min}`} means "the arguments (inputs) that make the function smallest", not the smallest value itself. For this data they come out at ${m`w^\star \approx ${best.w.toFixed(2)}`} and ${m`b^\star \approx ${best.b.toFixed(2)}`}.</p>

<h4>A worked example</h4>
<p>Take the line ${m`w = 6,\ b = 30`} and the first student, who revised for ${m`x_1 = ${revision.x[0]}`} hours and scored ${m`y_1 = ${revision.y[0]}`}. The prediction is ${m`\hat{y}_1 = 6 \times ${revision.x[0]} + 30 = ${6 * revision.x[0] + 30}`}, so the error is ${m`${6 * revision.x[0] + 30} - ${revision.y[0]} = ${6 * revision.x[0] + 30 - revision.y[0]}`} and the squared error is ${m`${(6 * revision.x[0] + 30 - revision.y[0]) ** 2}`}. Do the same for all 24 students, average, and you get ${m`L(6, 30) \approx ${mseFromMoments(mo, 6, 30).toFixed(1)}`}.</p>

<h4>Why square the errors?</h4>
<ul>
  <li><strong>Signs.</strong> Squares are never negative, so errors in opposite directions can't cancel.</li>
  <li><strong>Big misses count extra.</strong> An error of 10 costs 100, but two errors of 5 cost only 50 together. The loss prefers many small misses to one large one. (You saw this with the squares.)</li>
  <li><strong>Smoothness.</strong> The squared error changes gently as the parameters change, with no sharp corners. Lesson 3 relies on this to compute which way is downhill.</li>
</ul>
<p>Squaring is a choice, not a law. Lesson 4 compares it with alternatives, such as the absolute error, that treat outliers differently.</p>

${part('code', 'Learning by trial and error')}

<p>Here is the simplest learning algorithm there is: try lots of parameter values and keep the best. It uses the same 24 students as the widget. Run it, then try changing the grid spacing.</p>

${code('brute-force', 'Grid search over w and b')}

<p>It works: the grid search lands close to the best line. But look at the last lines of output. With 201 values to try for each parameter, ${m`p`} parameters need ${m`201^p`} evaluations. Two parameters are fine. Ten would take millions of years, even at a billion lines per second. The language models at the end of this course have more than ${m`10^{11}`} parameters. Trying everything is hopeless; we need a way to <em>calculate</em> which way to turn each knob. That is what derivatives give us, and they arrive in lesson 3, right after the vectors they are built from.</p>

<p>For comparison, here is the widget's recipe, random nudges. It never tries most of the grid. Run it a few times: the nudges are random, so it takes a different path each run, but it ends at the same line.</p>

${code('nudge', 'Training by random nudges')}
`;
  },

  widgets: {
    'fit-line': mountFitLine,
    train: mountTrain,
  },

  code: {
    nudge: `
// The same 24 made-up students, and the same loss.
const hours = ${xs};
const marks = ${ys};

function loss(w, b) {
  let total = 0;
  for (let i = 0; i < hours.length; i++) {
    const error = w * hours[i] + b - marks[i];
    total += error * error;
  }
  return total / hours.length;
}

// A random number between -size and +size.
const nudge = (size) => (Math.random() * 2 - 1) * size;

// Start with a bad line. Nudge both knobs; keep a nudge only if the loss goes down.
let w = -3, b = 85;
let current = loss(w, b);
let tried = 0, failedInARow = 0;
while (failedInARow < 200) {
  const w2 = w + nudge(0.35);
  const b2 = b + nudge(1.75);
  const l = loss(w2, b2);
  tried++;
  if (l < current) { w = w2; b = b2; current = l; failedInARow = 0; }
  else failedInARow++;
}
console.log('Nudges tried:', tried);
console.log('w:', w.toFixed(2), ' b:', b.toFixed(2), ' loss:', current.toFixed(2));
console.log('Prediction for 4.25 hours of revision:', (w * 4.25 + b).toFixed(1));
`,
    'brute-force': `
// 24 made-up students: hours of revision and exam mark (the widget's data).
const hours = ${xs};
const marks = ${ys};

// The model: a straight line with parameters w (slope) and b (intercept).
function predict(x, w, b) {
  return w * x + b;
}

// The loss: mean squared error over every example.
function loss(w, b) {
  let total = 0;
  for (let i = 0; i < hours.length; i++) {
    const error = predict(hours[i], w, b) - marks[i];
    total += error * error;
  }
  return total / hours.length;
}

console.log('Loss of the line w = 6, b = 30:', loss(6, 30).toFixed(1));

// "Learning" by brute force: try a grid of parameter values, keep the best.
let best = { w: 0, b: 0, loss: Infinity };
let tried = 0;
for (let w = -5; w <= 15; w += 0.1) {
  for (let b = -10; b <= 90; b += 0.5) {
    const l = loss(w, b);
    tried++;
    if (l < best.loss) best = { w, b, loss: l };
  }
}
console.log('Lines tried:', tried);
console.log('Best w:', best.w.toFixed(2), ' best b:', best.b.toFixed(2), ' loss:', best.loss.toFixed(2));
console.log('Prediction for 4.25 hours of revision:', predict(4.25, best.w, best.b).toFixed(1));

// Why this can't scale: 201 values per parameter, p parameters.
for (const p of [1, 2, 3, 10, 100]) {
  console.log(p + ' parameter(s): ' + (201 ** p).toExponential(1) + ' lines to try');
}
`,
  },

  keyIdeas: [
    'A <strong>model</strong> is a function with adjustable <strong>parameters</strong>. We choose its shape; the data chooses the parameter values.',
    'A <strong>loss</strong> turns "how wrong is this model on the data?" into one number. Mean squared error is a common choice.',
    '<strong>Learning</strong> means finding the parameter values that make the loss as small as possible.',
    'The simplest learning recipe is trial and error: nudge the parameters at random and keep any nudge that lowers the loss. It works for two parameters, but it is blind.',
    'Each setting of the parameters is one point in <strong>parameter space</strong>. The loss turns that space into a landscape, and we want its lowest point.',
    'Trying every setting works for two parameters and is hopeless beyond a handful. We need to calculate which way is downhill.',
  ],

  checks: [
    { q: 'If every error doubled, what would happen to the mean squared error?', a: '<p>It would become four times larger, because each error is squared: (2e)² = 4e².</p>' },
    { q: 'Why is the loss a function of w and b, rather than of x and y?', a: '<p>Once the data is collected, the x and y values are fixed numbers. The only things we can change are the parameters, so we ask how the loss varies as they vary.</p>' },
    { q: 'The best line has w ≈ 6.9. What does that mean in words?', a: '<p>In this (made-up) data, each extra hour of revision goes with about 6.9 more marks on average. It describes a pattern in the data. On its own it says nothing about cause.</p>' },
    { q: 'In the training widget, why are most nudges undone near the end?', a: '<p>Near the bottom of the valley there is little left to gain. A nudge of a fixed size usually overshoots and lands higher up one of the valley walls, so it is undone. Only the rare nudge that is small enough and points the right way is kept. Smaller nudges do better at the end, but make the start slow.</p>' },
    { q: 'A wiggly curve could pass through every dot exactly, with a loss of zero. Why might it still be a worse model than the line?', a: '<p>It would be fitting the noise as well as the trend. Its predictions for new students, between and beyond the dots, would swing about wildly. We care about generalisation, not just about the examples we already have. Lesson 7 returns to this.</p>' },
  ],

  terms: [
    { term: 'Example', def: 'One input paired with its known correct output. Also called a data point.' },
    { term: 'Input', def: 'What a model is given, written x. Here: hours of revision.' },
    { term: 'Target', def: 'The correct output for an example, written y. Here: the exam mark.' },
    { term: 'Model', def: 'A function from inputs to predictions whose behaviour is set by its parameters.' },
    { term: 'Parameter', def: 'An adjustable number inside a model, such as the slope w or intercept b of a line. Learning chooses its value.' },
    { term: 'Prediction', def: 'The model’s output for an input, written ŷ (“y-hat”).' },
    { term: 'Error', def: 'Prediction minus target, for one example.' },
    { term: 'Loss', def: 'One number measuring how wrong a model is on the data. Lower is better.' },
    { term: 'Mean squared error (MSE)', def: 'The average of the squared errors over all examples. A common loss.' },
    { term: 'Learning (training)', def: 'Adjusting a model’s parameters to make the loss as small as possible.' },
    { term: 'Parameter space', def: 'The space of all possible parameter settings. Each point is one complete model.' },
    { term: 'Loss surface', def: 'The loss drawn over parameter space: a landscape whose lowest point is the best model.' },
    { term: 'Generalisation', def: 'Making good predictions for inputs that were not among the training examples.' },
  ],
};
