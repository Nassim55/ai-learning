// Router and pages: home (with the curriculum map), lesson pages, the glossary.

import { lessons, byId, partById, dependents } from './registry.js';
import { getProgress, setComplete, markVisited } from './progress.js';
import { renderMap } from './map.js';
import { mountCode } from './widgets/code-runner.js';
import { part, checks, escapeHtml } from './ui.js';

const app = document.getElementById('app');
let cleanups = [];

/* ---------- Theme ---------- */

function setTheme(theme, save = true) {
  document.documentElement.dataset.theme = theme;
  if (save) { try { localStorage.setItem('ail.theme', theme); } catch { /* ignore */ } }
  document.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

document.getElementById('theme-toggle').addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let saved = null;
  try { saved = localStorage.getItem('ail.theme'); } catch { /* ignore */ }
  if (!saved) setTheme(e.matches ? 'dark' : 'light', false);
});

/* ---------- Router ---------- */

function teardown() {
  for (const fn of cleanups) { try { fn(); } catch (e) { console.error(e); } }
  cleanups = [];
}

async function route() {
  teardown();
  const [kind, id] = location.hash.replace(/^#\/?/, '').split('/');
  for (const a of document.querySelectorAll('[data-nav]')) {
    a.classList.toggle('active', a.dataset.nav === (kind === 'glossary' ? 'glossary' : kind === 'lesson' ? '' : 'home'));
  }
  window.scrollTo(0, 0);
  if (kind === 'lesson' && byId[id]) await showLesson(byId[id]);
  else if (kind === 'glossary') await showGlossary();
  else showHome();
}

window.addEventListener('hashchange', route);
route();

/* ---------- Home ---------- */

function nextLesson(progress) {
  return lessons.find((l) => l.status === 'ready' && !progress.completed[l.id]) || null;
}

function progressHtml(progress) {
  const done = lessons.filter((l) => progress.completed[l.id]).length;
  const ready = lessons.filter((l) => l.status === 'ready').length;
  return `<div class="progress" title="${done} of ${lessons.length} lessons complete">
    <div class="progress-bar"><div class="progress-fill" style="width:${(100 * done) / lessons.length}%"></div></div>
    <span>${done} of ${lessons.length} complete · ${ready} available</span></div>`;
}

function showHome() {
  document.title = 'AI from first principles';
  const progress = getProgress();
  const next = nextLesson(progress);
  const anyDone = Object.keys(progress.completed).length > 0 || Object.keys(progress.visited).length > 0;
  const cta = next
    ? `<a class="btn btn-primary" href="#/lesson/${next.id}">${anyDone ? 'Continue' : 'Start'}: Lesson ${next.n} →</a>`
    : '<span class="chip">All available lessons complete. More coming soon.</span>';

  app.innerHTML = `<div class="page">
    <section class="hero">
      <span class="eyebrow">An interactive course for programmers</span>
      <h1>How AI is built, <span class="accent">from first principles</span></h1>
      <p class="lede">Start by fitting a straight line to a few points and finish with transformers, RLHF and the engineering of serving a large language model. Each idea builds only on the ones before it, and every interactive computes the real thing, live in your browser.</p>
      <div class="hero-actions">${cta}${progressHtml(progress)}</div>
    </section>
    <ol class="method" aria-label="How each lesson works">
      <li><strong>Intuition</strong><span>The idea in plain words and pictures, no symbols yet.</span></li>
      <li><strong>Play with it</strong><span>An interactive that runs the real computation.</span></li>
      <li><strong>The maths</strong><span>The same idea written precisely, one step at a time.</span></li>
      <li><strong>In code</strong><span>A short program you can edit and run right here.</span></li>
    </ol>
    <div class="section-title"><h2>Curriculum map</h2></div>
    <p class="section-sub">Lessons run top to bottom. Each arc on the left joins a lesson to one it builds on; hover over or focus a lesson to light up what it needs and what it unlocks.</p>
    <div class="cmap-legend"><span><i style="border-color:var(--c-magenta)"></i>Builds on</span><span><i style="border-color:var(--accent)"></i>Leads to</span></div>
    <div id="cmap-host"></div>
  </div>`;
  cleanups.push(renderMap(app.querySelector('#cmap-host')));
}

/* ---------- Lesson ---------- */

function chip(l, progress) {
  const done = progress.completed[l.id] ? ' done' : '';
  return `<a class="chip${done}" href="#/lesson/${l.id}"><span class="chip-n">${l.n}</span>${escapeHtml(l.title)}</a>`;
}

async function showLesson(lesson) {
  const progress = getProgress();
  const p = partById[lesson.part];
  document.title = `${lesson.n}. ${lesson.title.replace(/[“”]/g, '')} · AI from first principles`;
  const pre = lesson.prereqs.map((id) => byId[id]);
  const head = `<header class="lesson-head">
      <span class="eyebrow">Part ${p.n} · ${escapeHtml(p.title)} · Lesson ${lesson.n} of ${lessons.length}</span>
      <h1>${escapeHtml(lesson.title)}</h1>
      <p class="lede">${escapeHtml(lesson.summary)}</p>
      <div class="lesson-meta">${pre.length ? `<span>Builds on</span>${pre.map((l) => chip(l, progress)).join('')}` : '<span>Starts from scratch: no earlier lessons needed.</span>'}</div>
    </header>`;

  if (lesson.status !== 'ready') {
    const after = dependents(lesson.id);
    app.innerHTML = `<article class="lesson" style="--pc:${p.colour}">${head}
      <div class="soon-box"><h2>Coming soon</h2><p>This lesson isn't written yet. It will cover:</p>
      <ul>${lesson.topics.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
      ${after.length ? `<p style="margin-top:14px">It leads on to ${after.map((l) => chip(l, progress)).join(' ')}</p>` : ''}</div>
      <p style="margin-top:24px"><a href="#/">← Back to the curriculum</a></p></article>`;
    return;
  }

  app.innerHTML = `<article class="lesson" style="--pc:${p.colour}">${head}<div class="loading">Loading lesson…</div></article>`;
  let mod;
  try {
    mod = (await lesson.load()).default;
  } catch (e) {
    console.error(e);
    app.querySelector('.loading').outerHTML = `<div class="error-box">Could not load this lesson: ${escapeHtml(e.message)}</div>`;
    return;
  }
  if (location.hash !== `#/lesson/${lesson.id}`) return; // navigated away while loading

  const idx = lessons.indexOf(lesson);
  const prev = lessons[idx - 1];
  const next = lessons[idx + 1];
  const recap = [
    part('recap', 'What to take away'),
    mod.keyIdeas?.length ? `<ul class="keyideas">${mod.keyIdeas.map((k) => `<li>${k}</li>`).join('')}</ul>` : '',
    mod.checks?.length ? `<h3>Check yourself</h3>${checks(mod.checks)}` : '',
    mod.terms?.length ? `<h3>Terms introduced</h3><dl class="terms">${mod.terms.map((t) => `<dt>${t.term}</dt><dd>${t.def}</dd>`).join('')}</dl>` : '',
  ].join('');

  app.querySelector('.lesson').innerHTML = `${head}
    <div class="prose">${mod.render()}${recap}</div>
    <div class="lesson-end">
      <div class="lesson-end-row">
        <span id="done-label" class="eyebrow"></span>
        <button class="btn" id="done-btn" type="button"></button>
      </div>
      <div class="lesson-end-row">
        ${prev ? `<a class="next-card prev" href="#/lesson/${prev.id}"><span class="eyebrow">← Previous</span><strong>${prev.n}. ${escapeHtml(prev.title)}</strong></a>` : ''}
        ${next ? `<a class="next-card next" href="#/lesson/${next.id}"><span class="eyebrow">Next${next.status !== 'ready' ? ' · coming soon' : ''} →</span><strong>${next.n}. ${escapeHtml(next.title)}</strong></a>` : ''}
      </div>
    </div>`;

  markVisited(lesson.id);
  const btn = app.querySelector('#done-btn');
  const lab = app.querySelector('#done-label');
  const paint = () => {
    const done = Boolean(getProgress().completed[lesson.id]);
    btn.textContent = done ? '✓ Completed (undo)' : 'Mark lesson as complete';
    btn.className = `btn ${done ? 'btn-done' : 'btn-primary'}`;
    lab.textContent = done ? 'Nice work' : 'Finished?';
  };
  btn.addEventListener('click', () => { setComplete(lesson.id, !getProgress().completed[lesson.id]); paint(); });
  paint();

  for (const host of app.querySelectorAll('[data-widget]')) {
    const name = host.dataset.widget;
    const mount = mod.widgets?.[name];
    if (!mount) { host.innerHTML = `<div class="error-box">Missing widget: ${escapeHtml(name)}</div>`; continue; }
    try {
      const cleanup = mount(host);
      if (typeof cleanup === 'function') cleanups.push(cleanup);
    } catch (e) {
      console.error(e);
      host.innerHTML = `<div class="error-box">This interactive failed to start: ${escapeHtml(e.message)}</div>`;
    }
  }
  for (const host of app.querySelectorAll('[data-code]')) {
    const src = mod.code?.[host.dataset.code];
    if (src == null) { host.innerHTML = `<div class="error-box">Missing code: ${escapeHtml(host.dataset.code)}</div>`; continue; }
    cleanups.push(mountCode(host, src, { title: host.dataset.title || 'Try it' }));
  }
  app.focus({ preventScroll: true });
}

/* ---------- Glossary ---------- */

async function showGlossary() {
  document.title = 'Glossary · AI from first principles';
  app.innerHTML = '<div class="page page-narrow"><div class="loading">Loading…</div></div>';
  const ready = lessons.filter((l) => l.status === 'ready');
  const mods = await Promise.all(ready.map((l) => l.load().then((m) => m.default).catch(() => null)));
  const entries = [];
  ready.forEach((l, i) => (mods[i]?.terms || []).forEach((t) => entries.push({ ...t, lesson: l })));
  const key = (t) => t.term.replace(/<[^>]+>/g, '').replace(/[“”"']/g, '').toLowerCase();
  entries.sort((a, b) => key(a).localeCompare(key(b), 'en-GB'));
  let letter = '';
  const html = entries.map((t) => {
    const first = key(t)[0].toUpperCase();
    const heading = first !== letter ? `<div class="gl-letter">${(letter = first)}</div>` : '';
    return `${heading}<div class="gl-item"><dt>${t.term}<a href="#/lesson/${t.lesson.id}">Lesson ${t.lesson.n}</a></dt><dd>${t.def}</dd></div>`;
  }).join('');
  app.innerHTML = `<div class="page page-narrow">
    <span class="eyebrow">Reference</span>
    <h1 style="font-size:34px;letter-spacing:-0.02em;margin:8px 0 10px">Glossary</h1>
    <p class="section-sub">Every term the course has introduced so far, with the lesson that introduces it. A lesson never uses a term before this list says it exists.</p>
    <dl class="glossary">${html || '<p>No terms yet.</p>'}</dl></div>`;
}
