// The blog: every post is a Markdown file in blog/posts/, named for its URL (my-post.md is /blog/my-post).
// renderBlog() turns them into the files under /blog/: index.html, one page per post, and feed.xml.
// scripts/build.mjs writes them into dist/blog/; scripts/serve.mjs serves them fresh on every request.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';

export const blogDir = fileURLToPath(new URL('.', import.meta.url));
const postsDir = blogDir + 'posts/';

// The words on the blog's own page and in the feed.
export const blog = {
  title: 'Blog',
  feedTitle: '0 to 1 Pro blog',
  description: 'Notes on building software and using AI in a small business, from Roman Gurovich at 0 to 1 Pro.',
  lede: 'Notes on building software and using AI in a small business: what worked, what didn’t, and what it cost.',
};

const origin = 'https://0to1.pro';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const strip = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&[#\w]+;/g, ' ').replace(/\s+/g, ' ').trim();
const longDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const absolute = (html) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${origin}/`);

// Straight quotes typed in a post become the curly ones the rest of the site uses. A quote opens after a space,
// bracket or dash, or at the start of a block; otherwise it closes (or it's an apostrophe). Code is left alone.
const opens = /[\s([{\u2014\u2013-]/;
const curlQuote = (q, before) => (q === '"' || q === '&quot;') ? (opens.test(before) ? '“' : '”') : (opens.test(before) ? '‘' : '’');
const curl = (s) => s.replace(/["']/g, (q, i) => curlQuote(q, i ? s[i - 1] : ' '));
function curlHtml(html) {
  let prev = ' ', code = 0;
  return html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, text) => {
    if (tag) {
      if (/^<(code|pre)[\s>]/i.test(tag)) code++;
      else if (/^<\/(code|pre)>/i.test(tag)) code--;
      else if (/^<\/?(p|li|h\d|blockquote|td|th|br|ul|ol)[\s>/]/i.test(tag)) prev = ' ';
      return tag;
    }
    if (code > 0) { prev = 'x'; return text; }
    const out = text.replace(/&quot;|&#39;|["']/g, (q, i) => curlQuote(q, i ? text[i - 1] : prev));
    prev = text.at(-1);
    return out;
  });
}

function markdown() {
  const ids = new Map();
  const md = new Marked({ gfm: true });
  md.use({
    renderer: {
      // Headings get ids, so a section can be linked to: /blog/my-post#the-section
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const base = strip(inner.replace(/&#39;/g, "'")).toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
        const n = ids.get(base) ?? 0;
        ids.set(base, n + 1);
        return `<h${depth} id="${n ? `${base}-${n}` : base}">${inner}</h${depth}>\n`;
      },
      image({ href, title, text }) {
        return `<img src="${esc(href)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`;
      },
    },
  });
  return md;
}

// Front matter is the block between two --- lines at the top: one "key: value" per line.
function parse(file, source) {
  const m = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: start with front matter between --- lines (see blog/README.md)`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) throw new Error(`${file}: can’t read the front matter line "${line}"`);
    meta[kv[1]] = kv[2].trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  return { meta, body: m[2] };
}

/** Every post, newest first. Drafts are left out unless asked for. Throws on a post it can't publish. */
export function loadPosts({ drafts = false } = {}) {
  if (!existsSync(postsDir)) return [];
  const posts = [];
  for (const name of readdirSync(postsDir).filter((f) => f.endsWith('.md')).sort()) {
    const file = `blog/posts/${name}`;
    const slug = name.slice(0, -3);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error(`${file}: name posts in lowercase letters, numbers and dashes, like my-first-post.md`);
    if (slug === 'index' || slug === 'feed' || slug === 'img') throw new Error(`${file}: ${slug} is taken by the blog itself, so pick another name`);
    const { meta, body } = parse(file, readFileSync(postsDir + name, 'utf8'));
    const draft = meta.draft === 'true';
    if (draft && !drafts) continue;
    for (const key of ['title', 'date', 'description']) if (!meta[key]) throw new Error(`${file}: add "${key}:" to the front matter`);
    for (const key of ['date', 'updated']) {
      if (meta[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(meta[key]) || isNaN(Date.parse(meta[key])))) throw new Error(`${file}: write ${key} as YYYY-MM-DD, not "${meta[key]}"`);
    }
    if (meta.image && !meta.image.startsWith('/')) throw new Error(`${file}: image should be a path on the site, like /blog/img/picture.webp`);
    const html = curlHtml(markdown().parse(body));
    const words = strip(html).split(' ').filter(Boolean).length;
    posts.push({ slug, file, draft, html, words, minutes: Math.max(1, Math.round(words / 230)),
      title: curl(meta.title), description: curl(meta.description), date: meta.date, updated: meta.updated || '', image: meta.image || '' });
  }
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

const author = { '@type': 'Person', '@id': `${origin}/#roman`, name: 'Roman Gurovich', url: `${origin}/#about` };
const blogId = `${origin}/blog/#blog`;
const ld = (data) => `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', ...data }, null, 1).replace(/</g, '\\u003c')}\n</script>`;

function page({ title, description, url, ogTitle, ogType, image, data, noindex, hero, main }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">${noindex ? '\n<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#cbb9f2">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="0 to 1 Pro">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${origin}${image || '/img/og.png'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="${esc(blog.feedTitle)}" href="/blog/feed.xml">
<link rel="preload" href="/fonts/recursive.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
${ld(data)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>

<div class="hero short">
  <header class="wrap top">
    <a class="logo" href="/" aria-label="0 to 1 Pro, home"><span aria-hidden="true">0<i><b>to</b></i>1 Pro</span></a>
    <nav aria-label="Main">
      <a href="/#how">How I work</a>
      <a href="/#workshop">Projects</a>
      <a href="/guide/">Field guide</a>
      <a href="/#about">About</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>
  <div class="wrap pitch">
${hero}
  </div>
</div>

<main id="main">
${main}
</main>

<footer id="contact">
  <div class="wrap">
    <h2>What’s the most annoying part of your week?</h2>
    <p>Tell me in a few sentences. No brief, no budget, no jargon needed. I’ll be the one who reads it and writes back, because there’s nobody else here.</p>
    <p class="actions">
      <a class="button" href="mailto:roman@0to1.pro">Email Roman</a>
      <span class="address">roman@0to1.pro</span>
    </p>
    <div class="foot">
      <a class="logo" href="/" aria-label="0 to 1 Pro, home"><span aria-hidden="true">0<i><b>to</b></i>1 Pro</span></a>
      <p><a href="/bay-area">San Francisco Bay Area</a></p>
      <div class="links">
        <ul><li><a href="/custom-software">Custom software</a></li><li><a href="/ai-for-small-business">AI for small business</a></li><li><a href="/trades">For the trades</a></li></ul>
        <ul><li><a href="https://www.linkedin.com/in/romangurovich/">LinkedIn</a></li><li><a href="https://github.com/romangurovich">GitHub</a></li><li><a href="/resume.pdf">Résumé</a></li></ul>
        <ul><li><a href="/guide/">Field guide</a></li><li><a href="/artist-guide/">Artist guide</a></li><li><a href="/media">Media pack</a></li><li><a href="/privacy">Privacy</a></li></ul>
      </div>
    </div>
  </div>
</footer>
</body>
</html>
`;
}

const byline = (p) => `<time datetime="${p.date}">${longDate(p.date)}</time> · ${p.minutes} min read${p.draft ? ' · <mark>Draft</mark>' : ''}`;

function renderIndex(posts) {
  const url = `${origin}/blog/`;
  const list = posts.length
    ? `<ol class="posts">${posts.map((p) => `
      <li>
        <p class="byline">${byline(p)}</p>
        <h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2>
        <p>${esc(p.description)}</p>
      </li>`).join('')}
    </ol>`
    : '<p class="note">The first post is on its way.</p>';
  return page({
    title: `${blog.title} | 0 to 1 Pro`, description: blog.description, url, ogTitle: blog.feedTitle, ogType: 'website',
    data: { '@graph': [
      { '@type': 'Blog', '@id': blogId, name: blog.feedTitle, description: blog.description, url, author, publisher: { '@id': `${origin}/#business` },
        blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${origin}/blog/${p.slug}`, datePublished: p.date })) },
      { '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: '0 to 1 Pro', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: blog.title, item: url }] },
    ] },
    hero: `    <p class="eyebrow">0 to 1 Pro · <a href="/blog/feed.xml">RSS feed</a></p>
    <h1>${esc(blog.title)}</h1>
    <p>${esc(blog.lede)}</p>`,
    main: `  <section class="wrap section blog">
    ${list}
  </section>`,
  });
}

function renderPost(p, posts) {
  const url = `${origin}/blog/${p.slug}`;
  const i = posts.indexOf(p);
  const newer = posts[i - 1], older = posts[i + 1];
  const link = (q, label) => `<a href="/blog/${q.slug}"><small>${label}</small>${esc(q.title)}</a>`;
  const posting = { '@type': 'BlogPosting', headline: p.title, description: p.description, url, mainEntityOfPage: url,
    datePublished: p.date, dateModified: p.updated || p.date, wordCount: p.words, author, publisher: { '@id': `${origin}/#business` },
    isPartOf: { '@id': blogId }, image: `${origin}${p.image || '/img/og.png'}` };
  return page({
    title: `${p.title} | 0 to 1 Pro`, description: p.description, url, ogTitle: p.title, ogType: 'article', image: p.image, noindex: p.draft,
    data: { '@graph': [posting, { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: '0 to 1 Pro', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: blog.title, item: `${origin}/blog/` },
      { '@type': 'ListItem', position: 3, name: p.title, item: url }] }] },
    hero: `    <p class="eyebrow"><a href="/blog/">Blog</a> · ${byline(p)}</p>
    <h1>${esc(p.title)}</h1>
    <p>${esc(p.description)}</p>`,
    main: `  <article class="wrap section prose">
${p.html}${p.updated ? `<p class="updated">Updated <time datetime="${p.updated}">${longDate(p.updated)}</time>.</p>\n` : ''}  </article>
  <nav class="wrap postnav" aria-label="More posts"><div>${newer ? link(newer, 'Newer') : '<span></span>'}${older ? link(older, 'Older') : `<a href="/blog/"><small>All posts</small>The blog</a>`}</div></nav>`,
  });
}

function renderFeed(posts) {
  const rfc822 = (d) => new Date(d + 'T12:00:00Z').toUTCString();
  const cdata = (s) => `<![CDATA[${s.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>${esc(blog.feedTitle)}</title>
  <link>${origin}/blog/</link>
  <description>${esc(blog.description)}</description>
  <language>en-us</language>
  <atom:link href="${origin}/blog/feed.xml" rel="self" type="application/rss+xml"/>${posts[0] ? `\n  <lastBuildDate>${rfc822(posts[0].updated > posts[0].date ? posts[0].updated : posts[0].date)}</lastBuildDate>` : ''}
${posts.slice(0, 20).map((p) => `  <item>
    <title>${esc(p.title)}</title>
    <link>${origin}/blog/${p.slug}</link>
    <guid isPermaLink="true">${origin}/blog/${p.slug}</guid>
    <pubDate>${rfc822(p.date)}</pubDate>
    <author>roman@0to1.pro (Roman Gurovich)</author>
    <description>${esc(p.description)}</description>
    <content:encoded>${cdata(absolute(p.html))}</content:encoded>
  </item>`).join('\n')}
</channel>
</rss>
`;
}

/** The files under /blog/, by path: index.html, <slug>.html for each post, and feed.xml. */
export function renderBlog({ drafts = false } = {}) {
  const posts = loadPosts({ drafts });
  const files = { 'index.html': renderIndex(posts), 'feed.xml': renderFeed(posts.filter((p) => !p.draft)) };
  for (const p of posts) files[`${p.slug}.html`] = renderPost(p, posts);
  return { posts, files };
}
