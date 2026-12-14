// Helpers for writing lesson HTML. Lessons return a string from render(); these keep markup consistent.

const ICONS = {
  intuition: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2V16h5v-.2c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3z"/>',
  play: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  maths: '<path d="M5 5h14l-8 7 8 7H5"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  recap: '<path d="M4 12l5 5L20 6"/>',
};

const LABELS = {
  intuition: 'Intuition',
  play: 'Play with it',
  maths: 'The maths',
  code: 'In code',
  recap: 'Recap',
};

/** A lesson part heading: kind is intuition | play | maths | code | recap. */
export function part(kind, title) {
  return `<div class="part" data-kind="${kind}">
    <div class="part-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind]}</svg></div>
    <div><span class="part-label">${LABELS[kind]}</span><h2>${title}</h2></div>
  </div>`;
}

/** First use of a new term. Add the term to the lesson's `terms` list too. */
export function term(text) {
  return `<dfn class="term">${text}</dfn>`;
}

/** type: note | try | key | warn | aside */
export function callout(type, title, body) {
  return `<div class="callout ${type}">${title ? `<span class="callout-title">${title}</span>` : ''}${body}</div>`;
}

/** Placeholder for an interactive; the lesson's widgets[name] mounts into it. */
export function widget(name) {
  return `<div class="widget-slot" data-widget="${name}"></div>`;
}

/** Placeholder for a runnable snippet; the lesson's code[name] fills it. */
export function code(name, title = '') {
  return `<div class="code-slot" data-code="${name}" data-title="${title}"></div>`;
}

/** Click-to-reveal questions. items: [{ q, a }] */
export function checks(items) {
  return `<div class="checks">${items.map(({ q, a }) => `<details><summary>${q}</summary><div class="answer">${a}</div></details>`).join('')}</div>`;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
