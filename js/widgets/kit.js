// The shared widget kit: DOM helper, widget frame, controls, readouts, colours and number formatting.
// Every interactive builds from these so they look and behave alike.

import { renderTex } from '../tex.js';

/** Tiny DOM builder: h('div', { class: 'x', onClick: fn }, child, 'text') */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

/* ---------- Colours ---------- */

let cached = null;
/** Current theme colours, read from the CSS variables in base.css. */
export function palette() {
  if (cached) return cached;
  const s = getComputedStyle(document.documentElement);
  const g = (n) => s.getPropertyValue(n).trim();
  cached = {
    dark: document.documentElement.dataset.theme === 'dark',
    bg: g('--plot-bg'), surface: g('--surface'), surface2: g('--surface-2'),
    text: g('--text'), text2: g('--text-2'), muted: g('--muted'), border: g('--border'),
    grid: g('--grid'), axis: g('--axis'), accent: g('--accent'),
    // Fixed meanings: teal = the model / first vector, magenta = the target / second vector,
    // green = results and "good", red = errors. Purple and blue are extra series.
    teal: g('--c-teal'), magenta: g('--c-magenta'), green: g('--c-green'), red: g('--c-red'),
    purple: g('--c-purple'), blue: g('--c-blue'),
    fontUi: g('--font-ui'), fontMono: g('--font-mono'),
  };
  return cached;
}

/** Subscribe to theme switches. Returns an unsubscribe function. */
export function onThemeChange(fn) {
  const handler = () => { cached = null; fn(palette()); };
  document.addEventListener('themechange', handler);
  return () => document.removeEventListener('themechange', handler);
}
document.addEventListener('themechange', () => { cached = null; }, true);

/** Colour with alpha, from a hex or rgb() string. */
export function alpha(colour, a) {
  if (colour.startsWith('#')) {
    let hex = colour.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    const n = parseInt(hex, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }
  const m = colour.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(',').map((x) => parseFloat(x));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return colour;
}

/* ---------- Numbers ---------- */

const MINUS = '−';
/** Fixed decimals, proper minus sign, British grouping for big numbers. */
export function fmt(x, digits = 2) {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'NaN' : (x > 0 ? '∞' : `${MINUS}∞`);
  const s = Math.abs(x) >= 1e6 && digits <= 2
    ? x.toExponential(2)
    : x.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const t = s.replace('-', MINUS);
  return t === `${MINUS}0` || /^−0(\.0+)?$/.test(t) ? t.slice(1) : t;
}

/** Signed with an explicit +. */
export function fmtSigned(x, digits = 2) {
  return x > 0 ? `+${fmt(x, digits)}` : fmt(x, digits);
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- Widget frame ---------- */

/**
 * Build the standard widget chrome inside host.
 * Returns { root, stage, controls, readouts, caption, head } elements to fill.
 */
export function frame(host, { title, wide = false, onReset = null, caption = '' } = {}) {
  const actions = h('div', { class: 'widget-head-actions' });
  if (onReset) actions.append(button('Reset', onReset, { small: true, ghost: true, title: 'Reset this widget' }));
  const head = h('header', { class: 'widget-head' }, h('span', { class: 'widget-title' }, title), actions);
  const stage = h('div', { class: 'widget-stage' });
  const controls = h('div', { class: 'widget-controls' });
  const readouts = h('div', { class: 'widget-readouts' });
  const cap = h('figcaption', { class: 'widget-caption', html: caption });
  const root = h('figure', { class: `widget${wide ? ' wide' : ''}` }, head, stage, controls, readouts);
  if (caption) root.append(cap);
  host.replaceChildren(root);
  return { root, head, actions, stage, controls, readouts, caption: cap };
}

/** Two (or more) side-by-side panels that stack on narrow screens. */
export function panels(parent, labels, { ratio = '' } = {}) {
  const wrap = h('div', { class: `widget-panels${ratio ? ` ${ratio}` : ''}` });
  const out = labels.map((label) => {
    const lab = h('div', { class: 'panel-label', html: label || '' });
    const body = h('div', { class: 'widget-panel-body' });
    wrap.append(h('div', { class: 'widget-panel' }, label ? lab : null, body));
    return { label: lab, body };
  });
  parent.append(wrap);
  return out;
}

/* ---------- Controls ---------- */

/**
 * A labelled range slider. label may contain TeX if wrapped as { tex: '...' }.
 * scale: 'linear' | 'log' (log maps the slider evenly across orders of magnitude).
 */
export function slider({ label, min, max, step = 0.01, value, format = (v) => fmt(v, 2), onInput, scale = 'linear', color = null }) {
  const isLog = scale === 'log';
  const toPos = (v) => (isLog ? Math.log10(v) : v);
  const fromPos = (p) => (isLog ? 10 ** p : p);
  const input = h('input', {
    type: 'range',
    min: toPos(min), max: toPos(max),
    step: isLog ? (Math.log10(max) - Math.log10(min)) / 400 : step,
    value: toPos(value),
    'aria-label': typeof label === 'string' ? label : label.aria || 'value',
  });
  const out = h('output', {}, format(value));
  const labEl = h('span', { class: 'ctl-label', html: typeof label === 'string' ? label : renderTex(label.tex) });
  const el = h('label', { class: 'ctl-slider' }, labEl, input, out);
  if (color) { el.dataset.color = ''; el.style.setProperty('--sc', color); }
  let current = value;
  input.addEventListener('input', () => {
    current = fromPos(parseFloat(input.value));
    if (!isLog && step) current = Math.round(current / step) * step;
    out.textContent = format(current);
    onInput?.(current);
  });
  return {
    el,
    get value() { return current; },
    set(v, { silent = true } = {}) {
      current = v;
      input.value = toPos(clamp(v, min, max));
      out.textContent = format(v);
      if (!silent) onInput?.(v);
    },
  };
}

export function button(label, onClick, { primary = false, small = false, ghost = false, title = '', html = false } = {}) {
  const b = h('button', {
    type: 'button',
    class: `wbtn${primary ? ' primary' : ''}${small ? ' small' : ''}${ghost ? ' ghost' : ''}`,
    title: title || null,
  });
  if (html) b.innerHTML = label; else b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

export function toggle(label, checked, onChange) {
  const input = h('input', { type: 'checkbox' });
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));
  const el = h('label', { class: 'ctl-toggle' }, input, h('span', { html: label }));
  return { el, get checked() { return input.checked; }, set(v) { input.checked = v; } };
}

/** Segmented control. options: [{ value, label }] */
export function segmented(options, value, onChange, { label = '' } = {}) {
  const wrap = h('div', { class: 'ctl-group' });
  if (label) wrap.append(h('span', { class: 'seg-label' }, label));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': label || null });
  const buttons = options.map((o) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(o.value === value), html: o.label });
    b.addEventListener('click', () => { set(o.value); onChange(o.value); });
    seg.append(b);
    return b;
  });
  wrap.append(seg);
  function set(v) {
    value = v;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i].value === v)));
  }
  return { el: wrap, set, get value() { return value; } };
}

/** A labelled live value. label may be { tex } for maths. */
export function readout(label, { cls = '', value = '—' } = {}) {
  const v = h('span', { class: 'readout-value' }, value);
  const l = h('span', { class: 'readout-label', html: typeof label === 'string' ? label : renderTex(label.tex) });
  const el = h('div', { class: `readout ${cls}` }, l, v);
  return {
    el,
    set(text, state = null) {
      v.textContent = text;
      el.classList.toggle('good', state === 'good');
      el.classList.toggle('bad', state === 'bad');
    },
    setHTML(html) { v.innerHTML = html; },
  };
}

/** Run fn on every animation frame until it returns false or stop() is called. */
export function animate(fn) {
  let id = 0;
  let last = performance.now();
  let running = true;
  const tick = (t) => {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (fn(dt, t) === false) { running = false; return; }
    id = requestAnimationFrame(tick);
  };
  id = requestAnimationFrame(tick);
  return { stop() { running = false; cancelAnimationFrame(id); }, get running() { return running; } };
}

export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
