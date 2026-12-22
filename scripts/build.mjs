// The site is plain HTML, CSS and JS, so building it means copying site/ to dist/,
// the folder Cloudflare Pages publishes. The field guide is generated from guide/ into dist/guide/,
// and the blog from blog/posts/ into dist/blog/.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pages, projects } from '../guide/pages.mjs';
import { pages as artistPages } from '../artist-guide/pages.mjs';
import { blogDir, renderBlog } from '../blog/engine.mjs';

const site = fileURLToPath(new URL('../site/', import.meta.url));
const dist = fileURLToPath(new URL('../dist/', import.meta.url));

// Catch a broken local link or image before it ships. Pages are linked by their clean URL
// (/custom-software serves custom-software.html), the way Cloudflare Pages serves them.
const sitePages = ['index.html', '404.html', 'custom-software.html', 'trades.html', 'bay-area.html', 'ai-for-small-business.html', 'workshops.html', 'media.html', 'privacy.html'];
// Each guide's folder is also its path on the site. They share guide/build.mjs.
const guides = [['guide', pages], ['artist-guide', artistPages]];
let blog;
try { blog = renderBlog(); }
catch (e) { console.error(e.message); process.exit(1); }
const exists = (url) => {
  // The guide and the blog are generated below, so they aren't in site/
  for (const [dir, list] of guides) if (url.startsWith(`/${dir}/`)) return list.some((p) => p.slug === (url.slice(dir.length + 2) || 'index'));
  if (url.startsWith('/blog/img/')) return existsSync(blogDir + url.slice('/blog/'.length));
  if (url === '/blog' || url.startsWith('/blog/')) {
    const name = url.slice('/blog/'.length) || 'index';
    return Object.hasOwn(blog.files, name) || Object.hasOwn(blog.files, name + '.html');
  }
  return url === '/' || existsSync(site + url.slice(1)) || existsSync(site + url.slice(1) + '.html');
};
const missing = [];
for (const page of sitePages) {
  const html = readFileSync(site + page, 'utf8');
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    if (!exists(url)) missing.push(`${page}: ${url}`);
  }
}
if (missing.length) {
  console.error('Missing files:\n  ' + missing.join('\n  '));
  process.exit(1);
}

// The workshops form offers the guide's projects. ops keeps the same list, in src/workshops.js.
const offered = [...readFileSync(site + 'workshops.html', 'utf8').matchAll(/<option value="([^"]+)">([^<]*)/g)].map(([, slug, title]) => `${slug}: ${title}`);
const inGuide = projects.map((p) => `${p.slug}: ${p.title}`);
if (offered.join('\n') !== inGuide.join('\n')) {
  console.error('The projects in site/workshops.html don’t match guide/pages.mjs. Update the form and links there, and src/workshops.js in the ops repo.');
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
cpSync(site, dist, { recursive: true });
for (const [dir] of guides) {
  execFileSync(process.execPath, [fileURLToPath(new URL('../guide/build.mjs', import.meta.url)), dist + dir, fileURLToPath(new URL(`../${dir}`, import.meta.url))], { stdio: 'inherit' });
}
mkdirSync(dist + 'blog');
for (const [name, content] of Object.entries(blog.files)) writeFileSync(dist + 'blog/' + name, content);
if (existsSync(blogDir + 'img')) cpSync(blogDir + 'img', dist + 'blog/img', { recursive: true });

// Each guide checks its own links; their links out to the rest of the site are checked here, with every link in the blog.
for (const file of guides.flatMap(([dir, list]) => list.map((p) => `${dir}/${p.slug}.html`))) {
  for (const [, url] of readFileSync(dist + file, 'utf8').matchAll(/href="(\/[^"#?]*)/g)) {
    if (!exists(url)) missing.push(`${file}: ${url}`);
  }
}
for (const [name, html] of Object.entries(blog.files)) {
  const p = blog.posts.find((q) => `${q.slug}.html` === name);
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    if (!exists(url)) missing.push(`${p ? p.file : 'blog/' + name}: ${url}`);
  }
}
if (missing.length) {
  console.error('Missing files:\n  ' + missing.join('\n  '));
  process.exit(1);
}

// sitemap.xml: the home page, every guide page and every blog post, at the clean URLs Cloudflare serves.
// lastmod is the last commit that touched the page's source, left out if git can't say.
const root = fileURLToPath(new URL('../', import.meta.url));
const lastmod = (file) => {
  try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { cwd: root, encoding: 'utf8' }).trim(); }
  catch { return ''; }
};
const urls = [
  { loc: 'https://0to1.pro/', file: 'site/index.html' },
  { loc: 'https://0to1.pro/custom-software', file: 'site/custom-software.html' },
  { loc: 'https://0to1.pro/trades', file: 'site/trades.html' },
  { loc: 'https://0to1.pro/bay-area', file: 'site/bay-area.html' },
  { loc: 'https://0to1.pro/ai-for-small-business', file: 'site/ai-for-small-business.html' },
  { loc: 'https://0to1.pro/workshops', file: 'site/workshops.html' },
  { loc: 'https://0to1.pro/media', file: 'site/media.html' },
  { loc: 'https://0to1.pro/privacy', file: 'site/privacy.html' },
  ...guides.flatMap(([dir, list]) => list.map((p) => ({ loc: `https://0to1.pro/${dir}/${p.slug === 'index' ? '' : p.slug}`, file: `${dir}/content/${p.slug}.html` }))),
  ...(blog.posts.length ? [{ loc: 'https://0to1.pro/blog/', file: 'blog/posts' }] : []),
  ...blog.posts.map((p) => ({ loc: `https://0to1.pro/blog/${p.slug}`, file: p.file })),
];
writeFileSync(dist + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({ loc, file }) => { const d = lastmod(file); return `  <url><loc>${loc}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`; }).join('\n')}
</urlset>
`);
console.log(`Built ${blog.posts.length} blog posts, and dist/ with a sitemap of ${urls.length} pages`);
