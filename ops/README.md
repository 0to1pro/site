# 0to1 mail

A single-user mail client for `roman@0to1.pro` at `https://ops.0to1.pro`. It runs on Cloudflare:
Workers, Email Service (sending), Email Routing (receiving), D1 and R2.

- **Receive:** mail to `roman@0to1.pro` goes through an Email Routing rule to this Worker's `email()`
  handler. The handler parses the message (`postal-mime`), stores it, and then forwards it to
  `FORWARD_TO` (your Gmail), so nothing changes there. Redelivered messages are stored only once.
- **Send:** a Markdown composer with a formatting toolbar, a live preview and keyboard shortcuts.
  Attachments come from the picker, drag-and-drop or paste. Pasted images become inline (`cid:`)
  images. Messages go out as HTML with inlined styles, plus a plain-text part.
- **Mailbox:** Inbox, Starred, Sent, Drafts (autosaved), Archive and Trash. Messages are grouped into
  conversations by `In-Reply-To`/`References`. Also included: reply, reply all and forward (forward
  carries the attachments), search, bulk actions, undo, and unread counts that update on their own.
- **Safety:** Cloudflare Access sits in front of the app, and the Worker also checks the Access JWT
  on every request. Requests that change data must be same-origin and carry `X-Requested-With`.
  Incoming HTML is shown in sandboxed iframes with no scripts and a strict CSP. Remote images stay
  blocked until you click "Show images". Attachments are served with `CSP: sandbox` and `nosniff`.

## Layout

| Path | What |
|---|---|
| `src/index.js` | Entry point: `fetch` (auth, then API or static assets) and `email` |
| `src/api.js` | JSON API: messages, threads, drafts, attachments, sending, search, contacts |
| `src/inbound.js` | Inbound parsing, threading and storage, then forwarding |
| `src/markdown.js` | Markdown to email-safe HTML (`marked` plus inlined styles) |
| `src/auth.js` | Cloudflare Access JWT verification |
| `public/` | The client (`index.html`, `app.js`, `app.css`), with no build step |
| `migrations/` | D1 schema (`messages`, `attachments`) |

Storage: message metadata and bodies live in D1. Raw `.eml` files (`raw/…`) and attachments
(`att/…`) live in the R2 bucket `0to1-ops-mail`.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `c` | Compose |
| `/` | Search |
| `j` / `k` | Next / previous conversation |
| `r` / `a` / `f` | Reply / reply all / forward |
| `e` / `#` | Archive / trash |
| `s` | Star |
| `Esc` | Close |

In the composer: `⌘B` bold, `⌘I` italic, `⌘K` link, `⌘↵` send. `Enter` continues a list or quote.

## Setup (already done for this account)

1. Onboard `0to1.pro` under Email Service → Email Sending.
2. `npx wrangler d1 create 0to1-ops` and `npx wrangler r2 bucket create 0to1-ops-mail`, then
   put the IDs in `wrangler.jsonc` and run `npm run db:migrate:remote`.
3. Create an Access application for `ops.0to1.pro` and set `ACCESS_TEAM_DOMAIN` / `ACCESS_AUD`.
4. Run `npm run deploy`.
5. Under Email Routing → `0to1.pro` → Routing rules, set `roman@0to1.pro` to **Send to a Worker →
   0to1-ops**. `FORWARD_TO` must be a verified destination address.

To stop routing mail through the Worker, set that rule back to **Send to an email →
romangurovich@gmail.com**.

## Local development

```bash
cd ops
echo 'DEV_BYPASS_AUTH=true' > .dev.vars   # skips Access locally; never deployed
npm run db:migrate:local
npm run dev
```

To simulate incoming mail:

```bash
curl -X POST 'http://localhost:8787/cdn-cgi/handler/email?from=a@example.com&to=roman@0to1.pro' \
  --data-binary @message.eml
```

Locally nothing is delivered. Wrangler prints each outgoing message and writes its parts under
`.wrangler/tmp/email/`.

## Limits

- 50 recipients per message
- 32 attachments, up to 18 MB raw (Cloudflare's cap is 25 MiB encoded)
- Daily send quota: currently 1,000, which rises with good sending reputation
