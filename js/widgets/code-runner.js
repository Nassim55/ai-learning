// Editable, syntax-highlighted JavaScript snippets that run in a Web Worker.
// The worker keeps the page responsive and is killed after a timeout, so an infinite loop can't freeze the tab.

import { h, button } from './kit.js';
import { escapeHtml } from '../ui.js';

const TIMEOUT_MS = 5000;

const WORKER_SRC = `
function show(v, depth) {
  if (typeof v === 'string') return depth ? JSON.stringify(v) : v;
  if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
  if (typeof v === 'function') return '[Function ' + (v.name || 'anonymous') + ']';
  if (v === null || typeof v !== 'object') return String(v);
  if (depth > 3) return Array.isArray(v) ? '[…]' : '{…}';
  if (Array.isArray(v) || ArrayBuffer.isView(v)) {
    const items = Array.from(v).slice(0, 100).map((x) => show(x, depth + 1));
    if (v.length > 100) items.push('… ' + (v.length - 100) + ' more');
    const one = '[' + items.join(', ') + ']';
    return one.length <= 72 ? one : '[\\n' + items.map((s) => '  '.repeat(depth + 1) + s).join(',\\n') + '\\n' + '  '.repeat(depth) + ']';
  }
  if (v instanceof Error) return v.name + ': ' + v.message;
  const entries = Object.entries(v).map(([k, x]) => k + ': ' + show(x, depth + 1));
  const one = '{ ' + entries.join(', ') + ' }';
  return one.length <= 72 ? one : '{\\n' + entries.map((s) => '  '.repeat(depth + 1) + s).join(',\\n') + '\\n' + '  '.repeat(depth) + '}';
}
const send = (kind) => (...args) => self.postMessage({ type: 'log', kind, text: args.map((a) => show(a, 0)).join(' ') });
const console = { log: send('log'), info: send('log'), debug: send('log'), warn: send('warn'), error: send('err'),
  table: (rows) => send('log')(show(rows, 0)) };
self.onmessage = (e) => {
  const t0 = performance.now();
  try {
    const fn = new Function('console', '"use strict";\\n' + e.data);
    fn(console);
    self.postMessage({ type: 'done', ms: performance.now() - t0 });
  } catch (err) {
    let where = '';
    const m = /<anonymous>:(\\d+):(\\d+)/.exec(String(err && err.stack));
    if (m) where = ' (line ' + (Number(m[1]) - 3) + ')';
    self.postMessage({ type: 'error', text: (err && err.name ? err.name + ': ' + err.message : String(err)) + where });
  }
};
`;

let workerUrl = null;
function makeWorker() {
  if (!workerUrl) workerUrl = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
  return new Worker(workerUrl);
}

/* ---------- Highlighting ---------- */

const TOKEN = new RegExp([
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/.source,                                       // 1 comment
  /(`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")/.source,  // 2 string
  /(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b)/.source,                              // 3 number
  /(\b(?:const|let|var|function|return|for|of|in|if|else|while|do|new|class|this|true|false|null|undefined|break|continue|typeof|async|await|Infinity|NaN)\b)/.source, // 4 keyword
  /(\b[A-Za-z_$][\w$]*(?=\s*\())/.source,                                       // 5 function call
].join('|'), 'g');

export function highlight(src) {
  let out = '';
  let last = 0;
  src.replace(TOKEN, (match, com, str, num, kw, fn, offset) => {
    out += escapeHtml(src.slice(last, offset));
    const cls = com ? 'c' : str ? 's' : num ? 'n' : kw ? 'k' : 'f';
    out += `<span class="tok-${cls}">${escapeHtml(match)}</span>`;
    last = offset + match.length;
    return match;
  });
  return out + escapeHtml(src.slice(last));
}

/* ---------- The runner ---------- */

export function mountCode(host, source, { title = 'Try it' } = {}) {
  const original = source.replace(/^\n/, '').replace(/\s+$/, '') + '\n';
  const pre = h('pre', { 'aria-hidden': 'true' });
  const ta = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': `${title}: editable JavaScript` });
  ta.value = original;
  const out = h('div', { class: 'code-output', 'aria-live': 'polite' },
    h('div', { class: 'out-empty' }, 'Press Run to see the output. Edit the code and run it again.'));
  let worker = null;
  let timer = 0;

  const sync = () => { pre.innerHTML = `${highlight(ta.value)}\n`; };
  sync();

  const runBtn = button('▶ Run', run, { primary: true, small: true, title: 'Run (Ctrl or ⌘ + Enter)' });
  const resetBtn = button('Reset', () => { ta.value = original; sync(); }, { small: true, ghost: true, title: 'Restore the original code' });

  const root = h('div', { class: 'code-runner' },
    h('div', { class: 'code-head' },
      h('span', { class: 'code-title', html: `${escapeHtml(title)} <span>· JavaScript, editable</span>` }),
      h('div', { class: 'code-actions' }, h('span', { class: 'code-hint' }, 'Ctrl/⌘ + Enter'), resetBtn, runBtn)),
    h('div', { class: 'code-editor' }, h('div', { class: 'code-grid' }, pre, ta)),
    out);
  host.replaceChildren(root);

  ta.addEventListener('input', sync);
  ta.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); return; }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: t } = ta;
      ta.setRangeText('  ', s, t, 'end');
      sync();
    }
  });

  function stop() {
    clearTimeout(timer);
    if (worker) { worker.terminate(); worker = null; }
    runBtn.disabled = false;
  }

  function addLine(text, cls) {
    out.append(h('div', { class: cls }, text));
  }

  function run() {
    stop();
    out.replaceChildren();
    runBtn.disabled = true;
    worker = makeWorker();
    let lines = 0;
    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'log') {
        if (++lines > 500) return;
        addLine(msg.text, msg.kind === 'err' ? 'out-err' : msg.kind === 'warn' ? 'out-warn' : 'out-line');
      } else if (msg.type === 'error') {
        addLine(msg.text, 'out-err');
        stop();
      } else if (msg.type === 'done') {
        if (lines > 500) addLine(`… ${lines - 500} more lines not shown`, 'out-meta');
        addLine(`Finished in ${msg.ms < 1 ? '<1' : Math.round(msg.ms)} ms`, 'out-meta');
        stop();
      }
    };
    worker.onerror = (e) => { addLine(e.message || 'Error', 'out-err'); stop(); };
    timer = setTimeout(() => {
      addLine(`Stopped after ${TIMEOUT_MS / 1000} s. Is there an infinite loop?`, 'out-err');
      stop();
    }, TIMEOUT_MS);
    worker.postMessage(ta.value);
  }

  return () => stop();
}
