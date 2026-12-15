// Packs a card into the part of a link after the #, to move it to another device.
// Browsers never send that part to the server, so the details still aren't uploaded anywhere.
(function (root) {
  const LIMITS = { first: 60, last: 60, title: 80, company: 80, mobile: 30, phone: 30, email: 100, website: 200, linkedin: 120, address: 160, note: 200 };

  // `extra` can hold a small photo (see index.html) and the time the card was packed
  function pack(details, style, extra = {}) {
    const d = Object.fromEntries(Object.keys(LIMITS).filter((k) => details[k]?.trim()).map((k) => [k, details[k].trim()]));
    const bytes = new TextEncoder().encode(JSON.stringify({ d, s: style, ...extra }));
    return 'card=' + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Anyone can write a link, so keep only known fields, as text, at their normal length
  function unpack(hash) {
    const m = /^#?card=([\w-]+)$/.exec(hash ?? '');
    if (!m) return null;
    try {
      const bytes = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      const { d, s, photo, time } = JSON.parse(new TextDecoder().decode(bytes));
      const details = Object.fromEntries(Object.entries(LIMITS).map(([k, max]) => [k, typeof d?.[k] === 'string' ? d[k].slice(0, max) : '']));
      return Object.values(details).some((v) => v.trim()) ? { details, style: s, photo, time: Number.isFinite(time) ? time : 0 } : null;
    } catch { return null; }
  }

  const api = { pack, unpack };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.cardLink = api;
})(typeof self !== 'undefined' ? self : this);
