# 0to1 ops

A small dashboard at `https://ops.0to1.pro` for sending transactional email as
`roman@0to1.pro` through [Cloudflare Email Service](https://developers.cloudflare.com/email-service/).

- **Worker** (`src/`): serves the UI and a JSON API, sends via the `send_email` binding.
- **Auth**: Cloudflare Access in front of the domain. The Worker also checks the Access JWT
  on every request and refuses everything if Access isn't configured.
- **Log**: every send, including failures, is stored in D1 (`sends` table) and shown in the UI.

| Route | What it does |
|---|---|
| `GET /` | Compose form and sent log |
| `GET /api/me` | Signed-in user and From address |
| `POST /api/send` | `{ to, cc?, bcc?, replyTo?, subject, text?, html? }`. Addresses can be comma-separated strings or arrays |
| `GET /api/sends?limit=` | Recent sends |
| `GET /api/sends/:id` | One send, with its bodies |

## One-time setup

You need the `0to1.pro` zone on Cloudflare. Sending to any address (not only verified ones)
needs the **Workers Paid** plan: 3,000 emails a month are included, then $0.35 per 1,000.

1. **Onboard the sending domain.** In the Cloudflare dashboard, go to Compute → Email Service →
   Email Sending → Onboard Domain and pick `0to1.pro`. Cloudflare adds SPF, DKIM and MX records
   on `cf-bounce.0to1.pro`. If `0to1.pro` has no DMARC record yet, it also adds
   `_dmarc.0to1.pro` = `v=DMARC1; p=reject;`. If you send `@0to1.pro` mail through anything
   else (Google Workspace, Fastmail and so on), check that service has SPF and DKIM set up
   before that record goes live, or its mail will be rejected.

2. **Log in and create the database.**
   ```bash
   cd ops && npm install
   npx wrangler login
   npx wrangler d1 create 0to1-ops
   ```
   Paste the `database_id` it prints into `wrangler.jsonc`, then:
   ```bash
   npm run db:migrate:remote
   ```

3. **Protect the domain with Cloudflare Access.** In Zero Trust → Access → Applications, add a
   self-hosted application for `ops.0to1.pro` with an Allow policy for your own email. Copy the
   application's **Audience (AUD) tag** and your team domain
   (`https://<team>.cloudflareaccess.com`) into `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in
   `wrangler.jsonc`.

4. **Deploy.**
   ```bash
   npm run deploy
   ```
   This creates the `ops.0to1.pro` custom domain. Sends fail with `E_EMAIL_SENDING_NOT_READY`
   until the DNS from step 1 has propagated, which usually takes 5 to 15 minutes.

## Local development

```bash
cd ops
echo 'DEV_BYPASS_AUTH=true' > .dev.vars   # skips Access locally; .dev.vars is never deployed
npm run db:migrate:local
npm run dev
```

Locally, nothing is delivered. Wrangler prints each message and writes its text and HTML parts
under `.wrangler/tmp/email/`.

## Notes

- The binding only allows `roman@0to1.pro` as sender (`allowed_sender_addresses`). To add
  another sender, add it there and change `FROM_EMAIL` / `FROM_NAME`.
- If you only write an HTML body, a plain-text part is generated from it.
- Limits: 50 recipients per message (To + Cc + Bcc), a 998-character subject and 25 MiB per
  message. New accounts also get a daily sending cap that rises over time.
- Error codes such as `E_RECIPIENT_SUPPRESSED` or `E_DAILY_LIMIT_EXCEEDED` appear in the UI
  and in the log. See the
  [Workers API docs](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/).
