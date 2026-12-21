// Local preview of site/: npm start, then open http://localhost:8080
// The blog is rendered fresh on every request, drafts included, so save a post and reload to see it.
// Pages answer at their clean URLs too (/custom-software serves custom-software.html), as on Cloudflare.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blogDir, renderBlog } from '../blog/engine.mjs';

const site = fileURLToPath(new URL('../site/', import.meta.url));
const port = Number(process.env.PORT ?? 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.xml': 'application/xml; charset=utf-8',
};
const isFile = (f) => existsSync(f) && statSync(f).isFile();

createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));

  if ((path === '/blog' || path.startsWith('/blog/')) && !path.startsWith('/blog/img/')) {
    let files;
    try { ({ files } = renderBlog({ drafts: true })); }
    catch (e) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(`The blog didn't build:\n\n${e.message}\n`);
    }
    const name = path.slice('/blog/'.length).replace(/\.html$/, '') || 'index';
    const file = files[name] ?? files[name + '.html'];
    if (file) {
      res.writeHead(200, { 'content-type': types[name.endsWith('.xml') ? '.xml' : '.html'], 'cache-control': 'no-store' });
      return res.end(file);
    }
  }

  let file = path.startsWith('/blog/img/') ? join(blogDir, path.slice('/blog/'.length)) : join(site, path === '/' ? 'index.html' : path);
  if (path.endsWith('/') && isFile(join(file, 'index.html'))) file = join(file, 'index.html');
  else if (!isFile(file) && isFile(file + '.html')) file += '.html';
  const found = (file.startsWith(site) || file.startsWith(blogDir)) && isFile(file);
  if (!found) file = join(site, '404.html');
  // Fonts may be loaded from other sites, as site/_headers allows: the ops blog editor's preview uses them.
  const cors = found && path.startsWith('/fonts/') ? { 'access-control-allow-origin': '*' } : {};
  res.writeHead(found ? 200 : 404, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', ...cors });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
