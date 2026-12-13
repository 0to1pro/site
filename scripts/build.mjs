// The site is plain HTML, CSS and JS, so building it means copying site/ to dist/,
// the folder Cloudflare Pages publishes. The field guide is generated from guide/ into dist/guide/.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pages } from '../guide/pages.mjs';

const site = fileURLToPath(new URL('../site/', import.meta.url));
const dist = fileURLToPath(new URL('../dist/', import.meta.url));

// Catch a broken local link or image before it ships.
const missing = [];
for (const page of ['index.html', '404.html']) {
  const html = readFileSync(site + page, 'utf8');
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    // /guide/ is generated from guide/ below, so it isn't in site/
    if (url !== '/' && url !== '/guide/' && !existsSync(site + url.slice(1))) missing.push(`${page}: ${url}`);
  }
}
if (missing.length) {
  console.error('Missing files:\n  ' + missing.join('\n  '));
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });
cpSync(site, dist, { recursive: true });
execFileSync(process.execPath, [fileURLToPath(new URL('../guide/build.mjs', import.meta.url)), dist + 'guide'], { stdio: 'inherit' });

// sitemap.xml: the home page and every guide page, at the clean URLs Cloudflare serves.
// lastmod is the last commit that touched the page's source, left out if git can't say.
const root = fileURLToPath(new URL('../', import.meta.url));
const lastmod = (file) => {
  try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { cwd: root, encoding: 'utf8' }).trim(); }
  catch { return ''; }
};
const urls = [
  { loc: 'https://0to1.pro/', file: 'site/index.html' },
  ...pages.map((p) => ({ loc: `https://0to1.pro/guide/${p.slug === 'index' ? '' : p.slug}`, file: `guide/content/${p.slug}.html` })),
];
writeFileSync(dist + 'sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({ loc, file }) => { const d = lastmod(file); return `  <url><loc>${loc}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`; }).join('\n')}
</urlset>
`);
console.log(`Built dist/ with a sitemap of ${urls.length} pages`);
