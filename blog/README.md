# The blog

Posts live in `posts/`, one Markdown file each, and publish at 0to1.pro/blog when they reach `main`.

## Write a post

There are two ways, and they mix: a post written one way can be edited the other.

**In the browser**, at ops.0to1.pro under **Blog**: write with a live preview in the site's own style, paste or drop screenshots, and press **Publish**. Drafts and their pictures stay private in ops until then. Publishing commits the post, and any pictures it uses, to `main`, and Cloudflare publishes it a minute or two later. How it works is under Blog in the ops README.

**In a text editor**, in this repo:

```bash
npm run new-post -- "How I priced my first project"
```

That makes `posts/how-i-priced-my-first-project.md` as a draft dated today. The file name is the URL (`/blog/how-i-priced-my-first-project`), so pick it before you share a link: renaming later breaks links.

Run `npm start` and open http://localhost:8080/blog/ to read it as you write. Save and reload to see changes. Drafts show there with a yellow **Draft** mark, and nowhere else.

To publish, delete the `draft: true` line, then commit and push, by a pull request like any other change. Cloudflare publishes it a minute or two after it reaches `main`, and adds it to the blog page, the RSS feed (`/blog/feed.xml`) and the sitemap.

## The top of each post

```
---
title: How I priced my first project
date: 2026-12-20
description: One or two sentences. Search results, link previews and the blog page show it.
draft: true
---
```

| Line | |
|---|---|
| `title` | Required. The headline |
| `date` | Required, as YYYY-MM-DD. Posts are listed newest first by this date |
| `description` | Required. Shown under the headline, and in search results and link previews. Aim for under 160 characters |
| `draft: true` | Leave it in until the post is ready |
| `updated` | Optional, as YYYY-MM-DD. Adds “Updated …” at the end, for when you change what a post says |
| `image` | Optional. The picture link previews show, like `/blog/img/pricing.png`, 1200 × 630. Without it, previews use the site’s picture |

## Markdown

```
## A section heading            (the title is the only top-level heading, so start sections at ##)
### A smaller heading

A paragraph. **Bold**, *italic*, `code`, and [a link](https://example.com).
Link to the site by path: [custom software](/custom-software), [the guide](/guide/email).

- A bullet
- Another

1. A step
2. The next step

> A quote.

![What the picture shows, for people who can't see it](/blog/img/screenshot.webp)

| Column | Another |
|---|---|
| A cell | Another |
```

Code goes between lines of three backticks. Straight quotes and apostrophes become curly ones, like the rest of the site. HTML works too, for anything Markdown can't do.

Every heading can be linked to: `## What it cost` is `/blog/my-post#what-it-cost`.

## Pictures

Put them in `img/` and link them as `/blog/img/name.webp`. WebP at about 1600 pixels wide keeps pages quick. The build stops if a post links to a picture or page on this site that doesn't exist.

## How it works

`engine.mjs` reads the posts and makes every file under /blog/: the blog page, a page per post, and the RSS feed. `scripts/build.mjs` writes them into `dist/blog/` and checks their links; `scripts/serve.mjs` makes them fresh for each request in `npm start`. The words at the top of the blog page are in `blog` near the top of `engine.mjs`.

The ops editor copies the Markdown rendering and the front matter format in its `src/blog-render.js`, so its preview matches. Change them together. The editor's preview loads `/styles.css` and the font from the site, which is why `_headers` lets other sites load the fonts.

Each post page copies the header and footer of the other pages, so if you change those (a new menu item, a new footer link), change `page()` in `engine.mjs` too.
