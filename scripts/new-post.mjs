// Start a blog post: npm run new-post -- "The title"
// Makes blog/posts/the-title.md as a draft dated today. Drafts show in npm start but don't publish.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const title = process.argv.slice(2).join(' ').trim();
if (!title) {
  console.error('Give the post a title: npm run new-post -- "The title"');
  process.exit(1);
}
const slug = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const dir = fileURLToPath(new URL('../blog/posts/', import.meta.url));
const file = `${dir}${slug}.md`;
if (!slug) { console.error('Use some letters or numbers in the title.'); process.exit(1); }
if (existsSync(file)) { console.error(`blog/posts/${slug}.md already exists.`); process.exit(1); }

const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
mkdirSync(dir, { recursive: true });
writeFileSync(file, `---
title: ${title}
date: ${today}
description: One or two sentences for search results, link previews and the blog page.
draft: true
---

The first paragraph. Write in Markdown: blog/README.md has a cheat sheet.

## A section heading
`);
console.log(`Made blog/posts/${slug}.md. Preview it at http://localhost:8080/blog/${slug} with npm start.
When it's ready, delete the "draft: true" line, then commit and push.`);
