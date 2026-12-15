// Checks the QR business card in site/card: npm test
// Its scripts are plain browser scripts, so they're run here the way a page would load them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

for (const file of ['vcard', 'styles', 'link', 'photo', 'qrcode']) {
  runInThisContext(readFileSync(new URL(`../site/card/${file}.js`, import.meta.url), 'utf8'), { filename: file + '.js' });
}
const { vcard, fullName, cardStyles, cardLink, photoCode: photo, qrcode } = globalThis;
const lines = (c) => vcard(c).split('\r\n');

// Special characters can't break out of their field
const a = lines({ first: 'Ana; María', last: 'O’Neil, Jr', company: 'Fern & Stone, Inc.', note: 'Line one\nEND:VCARD', address: '1 Main St, Oakland' });
assert.equal(a[2], 'N:O’Neil\\, Jr;Ana\\; María;;;');
assert.ok(a.includes('ORG:Fern & Stone\\, Inc.'));
assert.ok(a.includes('NOTE:Line one\\nEND:VCARD'));
assert.ok(a.includes('ADR;TYPE=WORK:;;1 Main St\\, Oakland;;;;'));
assert.equal(a.filter((l) => l === 'END:VCARD').length, 1);

// Links work however they're typed, and empty fields are left out
for (const v of ['ana', '@ana', 'in/ana', 'https://www.linkedin.com/in/ana']) assert.ok(lines({ first: 'Ana', linkedin: v }).includes('URL:https://www.linkedin.com/in/ana'), v);
assert.ok(lines({ first: 'Ana', website: 'example.com' }).includes('URL:https://example.com'));
assert.ok(!/TEL|EMAIL|URL|ORG|NOTE|ADR/.test(vcard({ first: 'Ana' })));
assert.equal(fullName({ company: 'Fern & Stone' }), 'Fern & Stone');

// Every style, however odd, ends up with a dark code on a light ground
const { PRESETS, palette, contrast, luminance, tidy } = cardStyles;
const odd = ['#ffffff', '#000000', '#ffff00', '#808080', '#ff0000', '#00ffcc'];
const custom = odd.flatMap((page) => odd.flatMap((card) => odd.map((code) => tidy({ page, card, code }))));
for (const s of [...PRESETS, ...custom]) {
  const p = palette(s);
  assert.ok(contrast(p.ink, p.ground) >= 7 && luminance(p.ink) < luminance(p.ground), JSON.stringify(s));
  assert.ok(contrast(p.onCard, p.card) >= 4.5 && contrast(p.onPage, p.page) >= 4.5, JSON.stringify(s));
}
for (const p of PRESETS) assert.equal(palette(p).darkened, false, p.id);
assert.deepEqual(tidy({ page: 'red;}', shape: 'toString', font: null }), tidy());

// A card survives the trip through a link, and a hostile link can't bring anything else along
const { pack, unpack } = cardLink;
const trip = unpack('#' + pack({ first: 'Zoë', company: '株式会社', note: '', extra: 'x' }, 'night'));
assert.equal(trip.details.first + trip.details.company + trip.style, 'Zoë株式会社night');
assert.ok(!('extra' in trip.details));
assert.equal(unpack(pack({ first: 'Ana' }, 'night', { time: 5, photo: { src: 'x'.repeat(20000) } })).photo.src.length, 20000);
assert.equal(unpack(pack({ first: 'Ana' }, 'night', { time: 'soon' })).time, 0);
const raw = (o) => '#card=' + Buffer.from(JSON.stringify(o)).toString('base64url');
assert.equal(unpack(raw({ d: { first: 'x'.repeat(999), last: { a: 1 } } })).details.first.length, 60);
for (const bad of ['', '#card=', '#card=%%%', '#card=abcd', '#other', raw(null), raw({ d: {} })]) assert.equal(unpack(bad), null, bad);

// Photo codes: every block's error correction is still exactly right, and the message is untouched
qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
for (let v = 1; v <= photo.MAX_VERSION; v++) {
  const qr = qrcode(v, 'L');
  qr.addData('hello', 'Byte'); qr.make();
  const n = qr.getModuleCount(), cells = Uint8Array.from({ length: n * n }, (_, i) => (qr.isDark(Math.floor(i / n), i % n) ? 1 : 0));
  const want = cells.map((_, i) => ((i * 7919) % 13 < 6 ? 1 : 0)), weight = Float32Array.from(cells, (_, i) => (i * 31) % 97);
  const out = photo.choosePadding(cells, n, 5, want, weight), { blocks, at, ec } = photo.layout(n, photo.fixedMap(n));
  // The difference from the original code must itself be valid blocks, which start after the message
  blocks.forEach((b, k) => {
    const bytes = Array.from({ length: b.total }, (_, j) => { let x = 0; for (let q = 0; q < 8; q++) { const i = at[k][j * 8 + q]; x = x * 2 + (cells[i] ^ out[i]); } return x; });
    assert.deepEqual(bytes.slice(b.data), [...photo.correction(bytes.slice(0, b.data), ec)], `version ${v}`);
    if (k === 0) assert.ok(bytes.slice(0, 5 + (v < 10 ? 2 : 3)).every((x) => x === 0));
  });
  const fixed = photo.fixedMap(n);
  assert.ok(cells.every((x, i) => !fixed[i] || x === out[i]));
  const hits = (x) => x.reduce((sum, y, i) => sum + (y === want[i]), 0);
  if (v > 5) assert.ok(hits(out) > hits(cells) * 1.4);
}
console.log('ok');
