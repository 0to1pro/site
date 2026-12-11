// The site is plain HTML, CSS and JS, so building it means copying site/ to dist/,
// the folder Cloudflare Pages publishes. The field guide is generated from guide/ into dist/guide/.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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
console.log('Built dist/');
