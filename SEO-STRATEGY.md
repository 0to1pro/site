# SEO strategy for 0to1.pro

Checked 13 December 2026. Two target terms: **"0 to 1 pro"** and **"small business software"**.

## The short version

| Term | What searchers want | Who ranks now | Realistic goal |
|---|---|---|---|
| 0 to 1 pro | Mostly *this business*, plus noise from Peter Thiel's *Zero to One* | Book pages, product-management essays, Maven courses. 0to1.pro doesn't appear at all | **#1 within 4–8 weeks.** Nobody else is named "0 to 1 Pro", and the exact-match domain helps |
| small business software | A list of SaaS products to buy (QuickBooks, Slack, a CRM) | Wikipedia, Shopify, Capterra, Salesforce, TechRadar, ClickUp, monday.com | **Page 1 is not realistic** for a one-person site in any sensible timeframe. Win the long-tail and local versions instead (below) |

"Small business software" is a head term owned by publishers and SaaS vendors with huge link profiles, and its intent is "which product do I buy". That isn't what 0 to 1 Pro sells. The better target is the searches where someone wants **software made for them**, or wants **help using software**. The field guide is already a strong asset for the second kind.

## Where the site stands

**Good already:** a clear `<title>` with both the brand and "small businesses", a meta description, a canonical URL, Open Graph tags, HTTPS with www and http redirecting to one host, fast static pages, real alt text, and about 15,000 words of useful, original content in the field guide.

**Gaps, in order of impact:**

1. **The site isn't indexed.** A search for "0to1.pro" returns nothing from the site. Nothing below matters until search engines are crawling it.
2. **No sitemap.** `/sitemap.xml` returns 404, and the robots.txt (Cloudflare-managed) has no `Sitemap:` line.
3. **No structured data.** No JSON-LD saying "0 to 1 Pro" is a business, who runs it, where it serves, and what the logo is. This is what makes Google treat the brand as an entity and show a proper brand result.
4. **The brand name is barely in the text.** The logo spells "0 to 1 Pro" inside `aria-hidden` spans; the visible text says it once ("0 to 1 Pro is my one-person agency"). The H1 is "Useful software for small businesses".
5. **Guide pages are weak on SEO basics.** No canonical, no Open Graph tags, titles end in "· Field Guide" with no brand, and every internal link points at `page.html`, which Cloudflare 308-redirects to `/guide/page`. Each click and each crawl goes through a redirect (32 on the guide home page alone).
6. **One page carries everything commercial.** The only page about the service is the homepage. There's nothing for Google to rank for "custom software for plumbers" or "small business software developer Bay Area".
7. **Few or no backlinks.** None of the portfolio sites visibly link back yet.

## Plan

### Phase 1: Get found for the brand (this week)

All small, all in this repo.

- [ ] **Verify the site** in Google Search Console and Bing Webmaster Tools (a DNS TXT record in Cloudflare covers both). Submit the sitemap and request indexing of `/` and `/guide/`.
- [ ] **Generate `sitemap.xml`** in `scripts/build.mjs`: the homepage, plus every guide page at its clean URL (`/guide/workspace`, not `.html`), with `lastmod` from the build date.
- [ ] **Add a `robots.txt`** to `site/` with `Sitemap: https://0to1.pro/sitemap.xml`, or add the line in Cloudflare if you keep the managed one. Decide whether `ai-input` should be allowed: AI search answers are a growing source of referrals for exactly this kind of query.
- [ ] **Add JSON-LD to the homepage**: `ProfessionalService` (name "0 to 1 Pro", alternateName "0to1.pro" and "0 to 1", url, logo, email, `areaServed` San Francisco Bay Area, `founder` → `Person` Roman Gurovich with `sameAs` LinkedIn and GitHub), plus `WebSite`.
- [ ] **Say the brand in visible text**: a title of "0 to 1 Pro: custom software for small businesses" and an H1 eyebrow or line such as "0 to 1 Pro · custom software for small businesses". Keep the voice; just make the name readable by machines.
- [ ] **Fix the guide's head and links**: a canonical on each page, Open Graph tags, titles like "Never miss a call · Small Business AI Field Guide by 0 to 1 Pro", and internal links to clean URLs (`workspace`, not `workspace.html`).
- [ ] **Link to yourself from everywhere you own**: LinkedIn (website field and a featured link), the GitHub profile and READMEs for wsl-factory, Cloudy Mail and chernoffjs, and a "Made by 0 to 1 Pro" footer link on minmoji, Pose Mentor, CryptoZoltar, Avoidable Days and Wagglebutt. These are the first backlinks and they say clearly who the brand belongs to.
- [ ] **Create a Google Business Profile** as a service-area business (Bay Area, no public address). It's the strongest single signal for brand and local searches, and the field guide's own project 2 tells readers to do it.

Done means: searching "0 to 1 pro" and "0to1 pro" shows 0to1.pro first, with sitelinks.

### Phase 2: Own the long-tail of "small business software" (months 1–3)

Build pages that match how a small business owner who needs *something made* actually searches. Each is a real page with its own URL, title and H1, linked from the homepage.

**Service pages** (commercial intent, the ones that bring clients):

| Page | Primary query | Related queries |
|---|---|---|
| `/custom-software` | custom software for small business | small business software developer, affordable custom software, software made for my business |
| `/bay-area` | custom software developer San Francisco Bay Area | small business app developer Oakland / San Jose / SF |
| `/trades` | software for plumbers, roofers and contractors | missed call text back, contractor lead tracking |
| `/ai-for-small-business` | AI for small business | AI automation for small business, small business AI consultant |
| `/pricing` | how much does custom software cost for a small business | cost to build a small business app |

Each page needs a specific problem, a screenshot or story from the workshop (Call Returner is ideal for `/trades`), what the first small version costs or how it's priced, and the email button. A page with a real price range answers the question most competitors dodge.

**Field guide** (informational intent, the ones that build authority): the guide already covers searches that small business owners make every day. Make each page the best answer to its query:

| Guide page | Query to target |
|---|---|
| Get approved to text customers | 10DLC registration for small business, A2P 10DLC rejected |
| Send email that arrives | small business emails going to spam, SPF DKIM DMARC setup |
| Take card payments | Stripe account under review small business |
| Let AI help with the books | QuickBooks duplicate transactions bank feed |
| Never miss a call | missed call text back for small business, voicemail to text |
| Answer customers and earn reviews | how to ask for Google reviews FTC rules |
| Fix your front door | Google Business Profile suspended, business name rules |

For each: put the query's words in the title and first paragraph, and add `Article` and `BreadcrumbList` JSON-LD with Roman as author (Google retired HowTo rich results in 2023, so HowTo markup isn't worth adding). Link from the guide to the service pages; the guide footer already does. The guide gets the links and visits; the service pages turn them into email. Done in December 2026: the target searches are in `guide/pages.mjs` under `seo`. They're informed guesses until Search Console shows which searches each page actually appears for, so revisit them after 4–6 weeks of data.

**Software comparison pages** (the honest way to show up near "small business software"): a few pages such as "Off-the-shelf small business software vs. custom: when each makes sense" and "Small business software for trades: what to buy and what to build". These sit in the same search space as the Capterra lists but answer a question they don't.

### Phase 3: Earn authority (ongoing)

- **Directory listings**: Clutch (it dominates "software developer for small business San Francisco"), Google Business Profile, UpCity, DesignRush, Bing Places. Clutch reviews from the first two or three clients matter more than any on-page tweak.
- **Launches**: post the field guide to Hacker News (Show HN), Indie Hackers, and small business subreddits where self-promotion is allowed. A free, ad-free guide is the kind of thing people link to.
- **Local partners**: SBDCs, chambers of commerce, libraries and coworking spaces in the Bay Area run workshops; the guide's facilitator pages are ready-made for them. Each partner page that links to the guide is a strong local backlink.
- **Write-ups of the workshop**: a short build log for each venture (how Call Returner works, what killing the CryptoZoltar predictor taught you) gives developers and founders something to link to.
- **Reviews**: ask every client for a Google review and a Clutch review.

### Phase 4: Measure and adjust (monthly)

- Search Console: impressions and position for "0 to 1 pro", for each service page's primary query, and for each guide page's query.
- Track email enquiries by which page they came from (a `?ref=` on the mailto subject, or a simple contact form).
- Every month, take the guide page with the most impressions and the lowest click rate and rewrite its title and description.

## What I'd skip

- Chasing "small business software" on its own. Ranking there would mean outspending Capterra and Salesforce, and those visitors want a SaaS subscription, not a developer.
- Bought links, link exchanges and AI-generated filler posts. They cost money and risk a penalty, and they contradict the site's own pitch.
- Splitting the guide onto a separate domain. It's the site's best source of authority; keep it under 0to1.pro.

## Suggested order

1. Search Console and Bing, sitemap, robots `Sitemap:` line (an hour).
2. JSON-LD, brand in title and H1, guide canonicals and clean links (an afternoon).
3. Backlinks from your own sites and profiles, Google Business Profile (an afternoon).
4. `/custom-software` and `/trades` pages first, then the rest of the service pages.
5. Field guide keyword passes, two or three pages a week.
6. Clutch, launches and local partners as clients and time allow.
