// Maths typesetting with the vendored KaTeX (loaded as a deferred classic script in index.html).
// Use as tagged templates so backslashes survive:  m`\frac{1}{n}`  or  M`L(w,b) = \dots`

const macros = {
  '\\R': '\\mathbb{R}',
  '\\vec': '\\mathbf{#1}',
  '\\yhat': '\\hat{y}',
};

function texSource(strings, vals) {
  return String.raw({ raw: strings.raw }, ...vals);
}

export function renderTex(src, display = false) {
  if (!window.katex) return `<code>${src}</code>`;
  return window.katex.renderToString(src, { displayMode: display, throwOnError: false, macros, strict: false });
}

/** Inline maths. */
export function m(strings, ...vals) { return renderTex(texSource(strings, vals), false); }

/** Display (block) maths. */
export function M(strings, ...vals) { return renderTex(texSource(strings, vals), true); }

/** Render TeX into an existing element, for live readouts. */
export function texInto(el, src, display = false) {
  if (window.katex) window.katex.render(src, el, { displayMode: display, throwOnError: false, macros, strict: false });
  else el.textContent = src;
}
