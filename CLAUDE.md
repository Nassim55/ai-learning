# AI from first principles: project rules

An interactive site that teaches how modern AI is built, designed and engineered, for a strong programmer with rusty maths. Nassim is a visual learner and iterates on it over time. Keep to these rules in every session.

## Teaching principles

- **First principles.** Every concept builds only on earlier lessons. Never use a term before it is introduced. When a lesson introduces a term, wrap its first use in `term()` and add it to the lesson's `terms` list (this feeds the glossary). Before using a term in a new lesson, check the glossary (`#/glossary`) or earlier lessons' `terms`.
- **Lesson shape.** Every lesson has four parts, in order: intuition, an interactive to play with, the maths, small runnable code. Use the `part()` helper so the headings stay consistent. End with key ideas and a few "check yourself" questions.
- **Real computation only.** Interactives compute the real thing: real gradient descent, real training, a real tokeniser. No faked or pre-recorded animations. Any data that is made up must say so.
- **Accurate and British.** Technically accurate. British English spelling (optimise, colour, modelling, behaviour, centre, maths).
- **Short prose.** Lead with the idea, then show it. Prefer a picture or a widget to a paragraph.

## Stack

- Static site, no build step: HTML, CSS, vanilla JS ES modules. Must deploy to GitHub Pages as-is, so use relative paths only.
- Zero dependencies except KaTeX 0.19.1, vendored in `vendor/katex/` (JS, CSS, woff2 fonts), and IBM Plex Sans and Mono woff2 (Latin-1 subsets, OFL) in `vendor/fonts/ibm-plex/`. Do not add a CDN link.
- Hash routing (`#/`, `#/lesson/<id>`, `#/glossary`), so any static server works.
- Run locally: `python3 -m http.server 8000`, then open http://localhost:8000.

## Layout

| Path | What |
| --- | --- |
| `index.html` | Shell: header, theme toggle, `<main id="app">`. |
| `js/registry.js` | Every lesson: id, number, part, title, summary, prerequisites, status (`ready` or `soon`), planned topics, loader. The curriculum map is drawn from this. |
| `js/app.js` | Router, home page, lesson page, glossary, progress UI. |
| `js/map.js` | Curriculum map (arc diagram of prerequisites). |
| `js/progress.js` | Progress in `localStorage` (`ail.progress.v1`). |
| `js/tex.js` | `m` and `M` tagged templates: inline and display maths via KaTeX. They read raw strings, so `\frac` is safe. |
| `js/ui.js` | Lesson authoring helpers: `part`, `term`, `callout`, `widget`, `code`, `check`, `figure`. |
| `js/widgets/kit.js` | Widget frame, sliders, buttons, toggles, segmented controls, readouts, theme colours, number formatting. |
| `js/widgets/canvas.js` | `Stage` (DPR-aware canvas with draggable handles, touch-friendly) and `Plot` (data-to-pixel mapping, grid, axes, arrows). |
| `js/widgets/heatmap.js` | Contour-banded heatmaps of a function of two variables. |
| `js/widgets/code-runner.js` | Editable, highlighted JS snippets that run in a Web Worker with a timeout. |
| `js/lib/` | Plain maths helpers: seeded random numbers, shared datasets. |
| `lessons/NN-id.js` | One file per lesson. |
| `css/base.css`, `css/widgets.css` | Design tokens (light and dark), typography, components. |

## Adding a lesson

1. Create `lessons/NN-id.js` exporting a default object:
   `{ render() → HTML string, widgets: { name: (host) => cleanup? }, code: { name: 'js source' }, terms: [{ term, def }], keyIdeas: [string], checks: [{ q, a }] }`.
2. In `js/registry.js` set the lesson's `status` to `'ready'` and point `load` at the file.
3. In `render()`, place widgets with `widget('name')` and snippets with `code('name')`. Widget mount functions receive an empty host element and return a cleanup function (cancel animation frames, disconnect observers).
4. Check it in the browser pane: every interactive, both themes, a narrow (375 px) viewport, and no console errors.

## Style

- Theme is "Chart": white grid paper (dark navy in dark mode), teal and magenta, IBM Plex Sans and Mono, square corners, small uppercase mono labels.
- Use the CSS variables in `css/base.css` for every colour, in widgets too (`palette()` in `kit.js` reads them and widgets redraw on `themechange`).
- Widget colours have fixed meanings across lessons where possible: teal (`--c-teal`) for the model or first vector, magenta (`--c-magenta`) for the second vector or the target, green for results and "good", red for errors. Name colours in prose to match.
- Canvas drag handles must work with touch: `Stage` only blocks scrolling when a touch starts on a handle.
