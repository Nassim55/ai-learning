// The curriculum map: lessons listed in order, grouped by part, with an arc diagram on the left
// linking every lesson to the lessons it builds on. Hovering a lesson highlights its arcs.

import { lessons, parts, byId } from './registry.js';
import { getProgress } from './progress.js';
import { escapeHtml } from './ui.js';

const SVG = 'http://www.w3.org/2000/svg';

export function statusOf(lesson, progress) {
  if (lesson.status !== 'ready') return 'soon';
  if (progress.completed[lesson.id]) return 'done';
  if (progress.visited[lesson.id]) return 'started';
  return 'ready';
}

const BADGE = { done: 'Done', started: 'Started', ready: 'Ready', soon: 'Coming soon' };

export function renderMap(host) {
  const progress = getProgress();
  const items = [];
  for (const p of parts) {
    items.push(`<li class="cmap-part" style="--pc:${p.colour}">
      <div><span class="eyebrow">Part ${p.n}</span><h3>${escapeHtml(p.title)}</h3><p>${escapeHtml(p.blurb)}</p></div></li>`);
    for (const l of lessons.filter((x) => x.part === p.id)) {
      const st = statusOf(l, progress);
      items.push(`<li class="cmap-node ${l.status === 'ready' ? 'ready' : 'soon'}" data-id="${l.id}" style="--pc:${p.colour}">
        <a class="cmap-card" href="#/lesson/${l.id}">
          <span class="cmap-n">${l.n}</span>
          <span class="cmap-title">${escapeHtml(l.title)}</span>
          <span class="cmap-badge ${st === 'started' ? 'ready' : st}">${BADGE[st]}</span>
          <span class="cmap-sum">${escapeHtml(l.summary)}</span>
        </a></li>`);
    }
  }
  host.innerHTML = `<div class="cmap">
      <svg class="cmap-arcs" aria-hidden="true"></svg>
      <ol class="cmap-list">${items.join('')}</ol>
    </div>`;

  const root = host.querySelector('.cmap');
  const svg = root.querySelector('svg');
  const nodes = Object.fromEntries([...root.querySelectorAll('.cmap-node')].map((el) => [el.dataset.id, el]));

  function draw() {
    const rootBox = root.getBoundingClientRect();
    const gutter = parseFloat(getComputedStyle(root).getPropertyValue('--gutter')) || 120;
    const sx = gutter - 16; // spine x
    const anchor = {};
    for (const [id, el] of Object.entries(nodes)) {
      const b = el.firstElementChild.getBoundingClientRect();
      anchor[id] = b.top - rootBox.top + Math.min(24, b.height / 2);
    }
    svg.setAttribute('viewBox', `0 0 ${gutter} ${rootBox.height}`);
    svg.style.height = `${rootBox.height}px`;
    svg.replaceChildren();

    const spans = lessons.flatMap((l) => l.prereqs.map((p) => l.n - byId[p].n));
    const maxSpan = Math.max(...spans);
    const kMax = (sx - 6) / 0.75; // a cubic with both control points at x − k bulges 0.75k
    for (const l of lessons) {
      for (const pid of l.prereqs) {
        const y1 = anchor[pid];
        const y2 = anchor[l.id];
        const span = l.n - byId[pid].n;
        const k = 18 + (kMax - 18) * ((span - 1) / Math.max(1, maxSpan - 1)) ** 0.8;
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', `M ${sx} ${y1} C ${sx - k} ${y1}, ${sx - k} ${y2}, ${sx} ${y2}`);
        path.dataset.from = pid;
        path.dataset.to = l.id;
        svg.append(path);
      }
    }
    for (const l of lessons) {
      const st = statusOf(l, progress);
      const y = anchor[l.id];
      const tick = document.createElementNS(SVG, 'line');
      tick.setAttribute('x1', sx); tick.setAttribute('x2', gutter); tick.setAttribute('y1', y); tick.setAttribute('y2', y);
      tick.style.stroke = 'var(--border-strong)';
      tick.style.strokeWidth = '1.5';
      svg.append(tick);
      const c = document.createElementNS(SVG, 'circle');
      c.setAttribute('cx', sx); c.setAttribute('cy', y); c.setAttribute('r', 6.5);
      c.style.strokeWidth = '2';
      if (st === 'done') { c.style.fill = 'var(--c-green)'; c.style.stroke = 'var(--c-green)'; }
      else if (st === 'soon') { c.style.fill = 'var(--bg)'; c.style.stroke = 'var(--border-strong)'; c.style.strokeDasharray = '2.5 2'; }
      else { c.style.fill = 'var(--bg)'; c.style.stroke = 'var(--accent)'; }
      svg.append(c);
    }
  }

  function focus(id) {
    root.classList.toggle('focus', Boolean(id));
    for (const p of svg.querySelectorAll('path')) {
      p.classList.toggle('in', p.dataset.to === id);
      p.classList.toggle('out', p.dataset.from === id);
    }
  }
  for (const [id, el] of Object.entries(nodes)) {
    el.addEventListener('mouseenter', () => focus(id));
    el.addEventListener('mouseleave', () => focus(null));
    el.addEventListener('focusin', () => focus(id));
    el.addEventListener('focusout', () => focus(null));
  }

  const ro = new ResizeObserver(() => draw());
  ro.observe(root);
  draw();
  return () => ro.disconnect();
}
