# 0to1.pro

The site for 0 to 1 Pro: plain HTML, CSS and JavaScript in `site/`, with no dependencies.

```bash
npm start       # preview at http://localhost:8080
npm run build   # check local links, then copy site/ to dist/
```

Cloudflare Pages runs the build and publishes `dist/` on every push to `main`. Other branches get a preview URL.

| Path | What |
|---|---|
| `site/index.html` | All the words |
| `site/main.js` | The 0/1 portrait and the "pick two" switches |
| `site/portrait.js` | Portrait data, generated from `scripts/source.jpg` by `scripts/portrait.py` |
| `site/img/` | Product screenshots. The leads in Call Returner and the Tee Factory artwork are made up for this site |
| `ops/` | The private mail client at ops.0to1.pro, a separate Worker ([README](ops/README.md)) |

A product's progress mark is `data-stage` in `index.html`, from 1 (prototype) to 4 (live).
