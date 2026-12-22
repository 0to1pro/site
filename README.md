# 0to1.pro

The site for 0 to 1 Pro: plain HTML, CSS and JavaScript in `site/`, with no dependencies. The build uses one, `marked`, to turn blog posts into pages.

```bash
npm start       # preview at http://localhost:8080, blog drafts included
npm run build   # check local links, copy site/ to dist/, and build the field guide and the blog into dist/
npm run new-post -- "The title"   # start a blog post
```

Cloudflare Pages runs the build and publishes `dist/` on every push to `main`. Other branches get a preview URL.

| Path | What |
|---|---|
| `site/index.html` | All the words |
| `.call-terms` in `site/index.html` | What callers agree to about texts. The carriers’ registration for 0 to 1 Pro’s texts (10DLC) quotes it word for word, so keep it beside the phone number and don’t change it without updating the registration |
| `site/main.js` | The 0/1 portrait and the "pick two" switches |
| `site/portrait.js` | Portrait data, generated from `scripts/source.jpg` by `scripts/portrait.py` |
| `site/img/` | Product screenshots. The leads in Call Returner and the Tee Factory artwork are made up for this site |
| `site/card/` | The QR business card at 0to1.pro/card. Cards are made in the browser. The only thing it sends is a "yes, email me", to my.0to1.pro (staging from previews), which lives in the ops repo: see Leads from the card and workshop pages in its README. If you change what it sends or says, change `site/privacy.html` too. `npm test` checks it. Installed copies open as just the finished card (`card-only` in `index.html`). Change the number in `CACHE` in `sw.js` when its list of files changes |
| `site/workshops.html` | Interest in the free workshops, advertised by the banner in `index.html` (`.banner` in `styles.css`). It sends to the same place as the card page, with its own consent wording, so the same rule about `privacy.html` applies. To take the banner down, delete its line in `index.html` |
| `site/media.html` | The media pack at 0to1.pro/media. Its files in `site/media-pack/` are made by `source/public.py` in the media kit, which lives outside this repo, so change them there |
| `blog/` | The blog at 0to1.pro/blog. One Markdown file per post in `blog/posts/`; `blog/README.md` says how to write and publish one |
| `guide/` | The Small Business AI Field Guide at 0to1.pro/guide. Edit pages in `guide/content/`, the page list in `guide/pages.mjs`; `node guide/build.mjs` builds it alone into `guide/dist/` |
| `artist-guide/` | The Artist Business Field Guide at 0to1.pro/artist-guide. It has its own `pages.mjs` and `content/`, and shares the small business guide’s layout, styles and build |

The private mail client at ops.0to1.pro, and client work, live in the private repo [0to1pro/ops](https://github.com/0to1pro/ops).

A product's progress mark is `data-stage` in `index.html`, from 1 (prototype) to 4 (live).
