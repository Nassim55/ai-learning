# AI from first principles

An interactive course on how modern AI is built: from fitting a straight line to transformers, RLHF and inference engineering. Every lesson goes intuition → interactive → maths → runnable code, and every interactive computes the real thing in your browser.

## Run locally

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

Push to GitHub and enable GitHub Pages on the `main` branch (root folder). All paths are relative, so it works under `https://<user>.github.io/<repo>/`.

## Structure

See [CLAUDE.md](CLAUDE.md) for the layout, the teaching rules and how to add a lesson.

## Credits

Maths typesetting by [KaTeX](https://katex.org) (MIT), vendored in `vendor/katex/`.
