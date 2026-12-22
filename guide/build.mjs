// Builds the field guide into dist/: wraps each content fragment in the shared layout,
// generates the home map, the tripwire index, per-page contents, search data, and checks links.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// Paths are relative to this folder. The output folder is the first argument (default: guide/dist).
// The second is the folder with the guide's pages.mjs and content/ (default: this one), so other guides,
// like artist-guide/, share this layout and these assets.
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const OUT = process.argv[2] || 'dist';
const SRC = resolve(process.argv[3] || '.');
const { site, phases, projects, pages, seo } = await import(pathToFileURL(`${SRC}/pages.mjs`));
const BASE = `https://0to1.pro${site.path}`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ').trim();
const href = (slug) => (slug === 'index' ? 'index.html' : `${slug}.html`);
const phaseOf = (id) => phases.find((p) => p.id === id);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/assets`, { recursive: true });
cpSync('assets', `${OUT}/assets`, { recursive: true });

const raw = Object.fromEntries(pages.map((p) => [p.slug, readFileSync(`${SRC}/content/${p.slug}.html`, 'utf8')]));

// Tripwires: <aside class="trip" id="…"><h3>Title</h3>…</aside>, collected per project.
const trips = projects.map((p) => ({
  p,
  list: [...raw[p.slug].matchAll(/<aside class="trip" id="([\w-]+)">\s*<h3>(.*?)<\/h3>([\s\S]*?)<\/aside>/g)]
    .map((m) => ({ id: m[1], title: m[2], first: strip(m[3]).split(/(?<=\.)\s/)[0] })),
}));
const tripCount = trips.reduce((n, t) => n + t.list.length, 0);

const mapHtml = `<ol class="map">${phases.map((ph) => `
  <li class="phase"><h3>${esc(ph.name)}</h3><p>${esc(ph.blurb)}</p>
    <ol>${projects.filter((p) => p.phase === ph.id).map((p) => `
      <li><a href="${href(p.slug)}"><span class="n">${projects.indexOf(p) + 1}</span><span class="t">${esc(p.title)}</span><span class="w"><b>Watch for</b> ${esc(p.trap)}</span></a></li>`).join('')}
    </ol></li>`).join('')}
</ol>`;

const tripHtml = trips.map(({ p, list }) => `
<section class="tripgroup">
  <h2 id="p${projects.indexOf(p) + 1}">${projects.indexOf(p) + 1}. ${esc(p.title)}</h2>
  <ul>${list.map((t) => `<li><a href="${href(p.slug)}#${t.id}"><b>${t.title}</b></a> ${esc(t.first)}</li>`).join('')}</ul>
</section>`).join('');

const fill = (html) => html
  .replace('<!--MAP-->', mapHtml)
  .replace('<!--TRIPWIRES-->', tripHtml)
  .replace(/<!--TRIPCOUNT-->/g, String(tripCount))
  .replace(/<!--CHECKED-->/g, site.checked)
  // <pre class="prompt" data-label="…"> becomes a prompt box with a Copy button; [fill this in] is highlighted
  .replace(/<pre class="prompt"(?: data-label="([^"]*)")?>([\s\S]*?)<\/pre>/g, (_, label, text) =>
    `<div class="prompt"><div class="bar"><span>${label || 'Prompt'}</span><button class="copy" type="button">Copy</button></div><pre>${text.replace(/^\n/, '').replace(/\[([^\]\n]{2,80})\]/g, '<mark>[$1]</mark>')}</pre></div>`)
  // Wordy tables stack on phones: label each cell with its column head
  .replace(/<table class="stack">([\s\S]*?)<\/table>/g, (t, inner) => {
    const heads = [...inner.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => strip(m[1]));
    const body = inner.replace(/<tr>([\s\S]*?)<\/tr>/g, (row, cells) => { let i = 0; return `<tr>${cells.replace(/<td>/g, () => `<td data-l="${esc(heads[i++] || '')}">`)}</tr>`; });
    return `<div class="tablewrap"><table class="stack">${body}</table></div>`;
  });

const sections = [...new Set(pages.map((p) => p.section))];
const sideNav = (cur) => sections.map((s) => `
  <p class="navhead">${esc(s)}</p>
  <ul>${pages.filter((p) => p.section === s).map((p) => `<li><a href="${href(p.slug)}"${p.slug === cur ? ' aria-current="page"' : ''}>${p.n ? `<span class="n">${p.n}</span>` : ''}${esc(p.nav)}</a></li>`).join('')}</ul>`).join('');

const projectHead = (p) => {
  const ph = phaseOf(p.phase);
  return `
<header class="phead">
  <p class="kicker">Project ${p.n} of ${projects.length} · ${esc(ph.name)}</p>
  <ol class="dots" aria-hidden="true">${projects.map((q, i) => `<li${i + 1 === p.n ? ' class="on"' : i + 1 < p.n ? ' class="past"' : ''}></li>`).join('')}</ol>
  <h1>${esc(p.title)}</h1>
  <p class="lede">${esc(p.summary)}</p>
  <dl class="facts">
    <div><dt>Time</dt><dd>${esc(p.time)}</dd></div>
    <div><dt>Cost</dt><dd>${esc(p.cost)}</dd></div>
    <div class="wide"><dt>You leave with</dt><dd>${esc(p.leave)}</dd></div>
  </dl>
  <div class="needs"><h2 id="before">Before you start</h2><ul>${p.needs.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>
</header>`;
};

// Structured data: each page is an article by Roman in the guide, with a breadcrumb back to the site.
// dateModified is the last commit that touched the page's content, left out if git can't say.
const modified = (slug) => {
  try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', `${SRC}/content/${slug}.html`], { encoding: 'utf8' }).trim(); }
  catch { return ''; }
};
const guideId = `${BASE}#guide`;
const author = { '@type': 'Person', '@id': 'https://0to1.pro/#roman', name: 'Roman Gurovich', url: 'https://0to1.pro/#about' };
const publisher = { '@type': 'Organization', '@id': 'https://0to1.pro/#business', name: '0 to 1 Pro', url: 'https://0to1.pro/', logo: 'https://0to1.pro/img/apple-touch-icon.png' };
function structuredData(p, url, description) {
  const date = modified(p.slug);
  const crumbs = [{ name: '0 to 1 Pro', item: 'https://0to1.pro/' }, { name: site.title, item: BASE }];
  if (p.slug !== 'index') crumbs.push({ name: p.title, item: url });
  const page = p.slug === 'index'
    ? { '@type': 'CollectionPage', '@id': guideId, name: site.title, description, url, author, publisher }
    : { '@type': 'Article', headline: p.title, description, url, mainEntityOfPage: url, author, publisher, isPartOf: { '@id': guideId, name: site.title, url: BASE } };
  if (date) page.dateModified = date;
  return { '@context': 'https://schema.org', '@graph': [page, { '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })) }] };
}

const searchData = [];
const ids = {};
const out = {};

pages.forEach((p, i) => {
  let body = fill(raw[p.slug]);
  // The home page's hero is a full-width band above the sidebar and text, not part of the article.
  let band = '';
  if (p.slug === 'index') { const m = body.match(/<section class="hero">([\s\S]*?)<\/section>/); if (m) { band = `<section class="hero"><div class="heroin">${m[1]}</div></section>`; body = body.replace(m[0], ''); } }
  let intro = '';
  if (p.n) { const m = body.match(/^\s*<p>([\s\S]*?)<\/p>/); if (m) { intro = `<p class="intro">${m[1]}</p>`; body = body.slice(m[0].length); } }
  const head = p.n ? projectHead(p).replace('<dl class="facts">', intro + '\n  <dl class="facts">') : '';
  const full = band + head + body;
  ids[p.slug] = new Set(["main", ...[...full.matchAll(/\sid="([\w-]+)"/g)].map((m) => m[1])]);

  const h2s = [...full.matchAll(/<h2 id="([\w-]+)">([\s\S]*?)<\/h2>/g)].map((m) => ({ id: m[1], t: strip(m[2]) }));
  const toc = h2s.length > 2 ? `<nav class="toc" aria-label="On this page"><p class="navhead">On this page</p><ul>${h2s.map((h) => `<li><a href="#${h.id}">${esc(h.t)}</a></li>`).join('')}</ul></nav>` : '';

  // Search: one record per page section.
  const parts = full.split(/(?=<h2 id=")/);
  parts.forEach((part) => {
    const m = part.match(/^<h2 id="([\w-]+)">([\s\S]*?)<\/h2>/);
    const text = strip(part).slice(0, 1200);
    if (!text) return;
    searchData.push({ u: href(p.slug) + (m ? `#${m[1]}` : ''), p: p.nav, s: m ? strip(m[2]) : p.title, x: text });
  });

  const prev = pages[i - 1], next = pages[i + 1];
  const pn = `<nav class="pn" aria-label="Previous and next">${prev ? `<a class="prev" href="${href(prev.slug)}"><small>Previous</small>${esc(prev.nav)}</a>` : '<span></span>'}${next ? `<a class="next" href="${href(next.slug)}"><small>Next</small>${esc(next.nav)}</a>` : ''}</nav>`;
  const title = seo[p.slug] ? `${seo[p.slug].title} | 0 to 1 Pro` : p.slug === 'index' ? `${site.title} | 0 to 1 Pro` : `${p.title} | 0 to 1 Pro ${site.short}`;
  const description = seo[p.slug]?.description || p.summary;
  const canonical = `${BASE}${p.slug === 'index' ? '' : p.slug}`;
  const ld = JSON.stringify(structuredData(p, canonical, description), null, 1).replace(/</g, '\\u003c');
  const search = `${p.title}: ${p.summary} A page of a documentation site for ${site.audience}, with step-by-step projects, copyable prompts, yellow tripwire warnings and checklists. Also called a handbook, workbook or course.`.slice(0, 590);

  out[p.slug] = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="claude:search" content="${esc(search)}">
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="${p.slug === 'index' ? 'website' : 'article'}">
<meta property="og:site_name" content="0 to 1 Pro">
<meta property="og:url" content="${canonical}">
<meta property="og:title" content="${esc(p.slug === 'index' ? site.title : p.title)}">
<meta property="og:description" content="${esc(p.summary)}">
<meta property="og:image" content="https://0to1.pro/img/og.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
${ld}
</script>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%2325143f'/%3E%3Crect x='13' y='9' width='14' height='14' rx='7' fill='%23ffd94f'/%3E%3C/svg%3E">
<link rel="stylesheet" href="assets/site.css">
</head>
<body class="${p.slug === 'index' ? 'home' : p.n ? 'project' : 'doc'}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="brand" href="index.html"><span class="mark" aria-hidden="true"><b></b></span><span>${esc(site.title)}</span></a>
  <button class="searchbtn" type="button" aria-haspopup="dialog"><span>Search</span><kbd>/</kbd></button>
  <button class="menubtn" type="button" aria-expanded="false" aria-controls="side">Menu</button>
</header>
${band}
<div class="shell">
  <nav class="side" id="side" aria-label="Guide">${sideNav(p.slug)}</nav>
  <main id="main">
    <article>${head}${body}</article>
    ${pn}
  </main>
  ${toc}
</div>
<footer class="foot">
  <div>
    <p><b>${esc(site.title)}</b> by Roman Gurovich, <a href="/">0 to 1 Pro</a>, who also <a href="/ai-for-small-business">builds AI tools for small businesses</a>. Rules and prices checked ${esc(site.checked)}; vendors change them, so check before you rely on one.</p>
    <p>This is practical guidance, not legal, tax or accounting advice.</p>
  </div>
</footer>
<dialog class="search" aria-label="Search the guide">
  <form method="dialog" class="sbox"><input type="search" id="q" placeholder="Search, e.g. ${esc(site.tries.join(', '))}" autocomplete="off"><button type="submit" class="close">Close</button></form>
  <ul class="results" id="results" data-tries="${esc(site.tries.join('|'))}"></ul>
</dialog>
<script src="assets/site.js"></script>
</body>
</html>
`;
});

// Check every local link and anchor.
let bad = 0;
for (const [slug, html] of Object.entries(out)) {
  for (const [, url] of html.matchAll(/href="([^"]+)"/g)) {
    // Links to the rest of the site (/, /custom-software) are checked by scripts/build.mjs.
    if (/^(https?:|mailto:|data:|tel:)/.test(url) || url.startsWith('/')) continue;
    const [file, hash] = url.split('#');
    const target = file ? file.replace(/\.html$/, '') : slug;
    if (file && !file.startsWith('assets/') && !out[target]) { console.log(`${slug}: missing page ${url}`); bad++; continue; }
    if (file.startsWith('assets/') && !existsSync(`${OUT}/${file}`)) { console.log(`${slug}: missing file ${url}`); bad++; continue; }
    if (hash && !ids[target === 'index' ? 'index' : target]?.has(hash)) { console.log(`${slug}: missing anchor ${url}`); bad++; }
  }
}
// Links are checked as page.html above, but ship as the clean URLs Cloudflare serves
// (workspace.html redirects to /guide/workspace), so nobody, crawlers included, goes through a redirect.
const clean = (url) => url.replace(/^([\w-]+)\.html(?=#|$)/, (m, slug) => (!out[slug] ? m : slug === 'index' ? './' : slug));
for (const [slug, html] of Object.entries(out)) writeFileSync(`${OUT}/${href(slug)}`, html.replace(/href="([^"]+)"/g, (m, url) => `href="${clean(url)}"`));
writeFileSync(`${OUT}/search.json`, '[\n' + searchData.map((r) => JSON.stringify({ ...r, u: clean(r.u) })).join(',\n') + '\n]\n');
const words = Object.values(raw).reduce((n, h) => n + strip(h).split(' ').length, 0);
console.log(`Built ${pages.length} pages, ${tripCount} tripwires, ${searchData.length} search sections, about ${words} words.`);
if (bad) { console.log(`${bad} broken links`); process.exit(1); }
