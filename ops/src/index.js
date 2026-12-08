import { authenticate } from './auth.js';

const MAX_RECIPIENTS = 50;
const MAX_SUBJECT = 998;
const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const fail = (status, error, extra = {}) => json({ error, ...extra }, status);

/** Accepts "a@x.com, b@y.com" or ["a@x.com"]; returns a de-duplicated, trimmed list. */
function parseAddressList(value) {
  if (value == null || value === '') return [];
  const items = Array.isArray(value) ? value : String(value).split(/[,;\n]/);
  return [...new Set(items.map((s) => String(s).trim()).filter(Boolean))];
}

function htmlToText(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function validate(body) {
  const to = parseAddressList(body.to);
  const cc = parseAddressList(body.cc);
  const bcc = parseAddressList(body.bcc);
  const replyTo = String(body.replyTo || '').trim();
  const subject = String(body.subject || '').trim();
  const text = String(body.text || '');
  const html = String(body.html || '');

  const errors = [];
  if (to.length === 0) errors.push('At least one "To" recipient is required.');
  const all = [...to, ...cc, ...bcc];
  const bad = all.filter((a) => !EMAIL_RE.test(a));
  if (bad.length) errors.push(`Invalid address(es): ${bad.join(', ')}`);
  if (all.length > MAX_RECIPIENTS) errors.push(`Too many recipients (${all.length}); the limit is ${MAX_RECIPIENTS}.`);
  if (replyTo && !EMAIL_RE.test(replyTo)) errors.push(`Invalid reply-to address: ${replyTo}`);
  if (!subject) errors.push('Subject is required.');
  if (subject.length > MAX_SUBJECT) errors.push(`Subject is longer than ${MAX_SUBJECT} characters.`);
  if (!text.trim() && !html.trim()) errors.push('A text or HTML body is required.');

  return { errors, msg: { to, cc, bcc, replyTo, subject, text, html } };
}

async function logSend(env, row) {
  try {
    const { meta } = await env.DB.prepare(
      `INSERT INTO sends (sent_by, from_addr, to_addrs, cc_addrs, bcc_addrs, reply_to, subject,
                          text_body, html_body, status, message_id, error_code, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        row.sentBy,
        row.from,
        row.to.join(', '),
        row.cc.join(', ') || null,
        row.bcc.join(', ') || null,
        row.replyTo || null,
        row.subject,
        row.text || null,
        row.html || null,
        row.status,
        row.messageId || null,
        row.errorCode || null,
        row.errorMessage || null,
      )
      .run();
    return meta.last_row_id;
  } catch (err) {
    // Never let a logging failure hide whether the email went out.
    console.error('Failed to log send:', err);
    return null;
  }
}

async function handleSend(request, env, user) {
  // CSRF guard: only same-origin JSON posts. A cross-site form can't set this content type
  // without a CORS preflight, which this Worker never approves.
  const site = request.headers.get('Sec-Fetch-Site');
  const origin = request.headers.get('Origin');
  const crossSite = site
    ? site !== 'same-origin' && site !== 'none'
    : Boolean(origin) && origin !== new URL(request.url).origin;
  if (crossSite) return fail(403, 'Cross-origin request rejected.');
  if (!(request.headers.get('content-type') || '').includes('application/json')) {
    return fail(415, 'Expected application/json.');
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'Body is not valid JSON.');
  }

  const { errors, msg } = validate(body);
  if (errors.length) return fail(400, errors.join(' '), { errors });

  const from = env.FROM_NAME ? { email: env.FROM_EMAIL, name: env.FROM_NAME } : env.FROM_EMAIL;
  const text = msg.text.trim() ? msg.text : htmlToText(msg.html);

  const payload = { from, to: msg.to, subject: msg.subject, text };
  if (msg.cc.length) payload.cc = msg.cc;
  if (msg.bcc.length) payload.bcc = msg.bcc;
  if (msg.replyTo) payload.replyTo = msg.replyTo;
  if (msg.html.trim()) payload.html = msg.html;

  const base = { ...msg, text, sentBy: user.email, from: env.FROM_EMAIL };
  try {
    const result = await env.EMAIL.send(payload);
    const id = await logSend(env, { ...base, status: 'sent', messageId: result?.messageId });
    return json({ ok: true, id, messageId: result?.messageId ?? null });
  } catch (err) {
    const errorCode = err && typeof err === 'object' && 'code' in err ? String(err.code) : err?.name || 'ERROR';
    const errorMessage = err?.message || String(err);
    console.error('Send failed:', errorCode, errorMessage);
    const id = await logSend(env, { ...base, status: 'failed', errorCode, errorMessage });
    return fail(502, errorMessage, { id, code: errorCode });
  }
}

async function listSends(url, env) {
  const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 1), 200);
  const { results } = await env.DB.prepare(
    `SELECT id, created_at, sent_by, to_addrs, cc_addrs, bcc_addrs, subject, status, message_id, error_code
       FROM sends ORDER BY id DESC LIMIT ?`,
  )
    .bind(limit)
    .all();
  return json({ sends: results });
}

async function getSend(id, env) {
  const row = await env.DB.prepare('SELECT * FROM sends WHERE id = ?').bind(id).first();
  return row ? json({ send: row }) : fail(404, 'Not found.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const user = await authenticate(request, env);
    if (!user) {
      return new Response('Unauthorized. This dashboard is protected by Cloudflare Access.', { status: 401 });
    }

    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    try {
      if (url.pathname === '/api/me' && request.method === 'GET') {
        return json({ email: user.email, from: { email: env.FROM_EMAIL, name: env.FROM_NAME || null } });
      }
      if (url.pathname === '/api/send' && request.method === 'POST') {
        return await handleSend(request, env, user);
      }
      if (url.pathname === '/api/sends' && request.method === 'GET') {
        return await listSends(url, env);
      }
      const m = url.pathname.match(/^\/api\/sends\/(\d+)$/);
      if (m && request.method === 'GET') return await getSend(Number(m[1]), env);

      return fail(404, 'Not found.');
    } catch (err) {
      console.error(err);
      return fail(500, 'Internal error.');
    }
  },
};
