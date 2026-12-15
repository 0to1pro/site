// Turns the form's details into a vCard, the contact format that iPhone and Android
// cameras both recognise inside a QR code. The whole contact is in the code itself, so
// scanning needs no website, no app and no signal.
// vCard 3.0 is the version both platforms read most reliably. Labelled properties
// (item1.URL) and folded lines are avoided because Android's scanners drop or garble them.
(function (root) {
  const clean = (v) => String(v ?? '').replace(/\r\n?/g, '\n').trim();
  const esc = (v) => clean(v).replace(/([\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const oneLine = (v) => clean(v).replace(/\s+/g, ' ');

  const webUrl = (v) => {
    v = clean(v).replace(/\s+/g, '');
    return !v || /^https?:\/\//i.test(v) ? v : 'https://' + v;
  };
  // Takes a full link, "linkedin.com/in/name", "@name" or just "name"
  const linkedinUrl = (v) => {
    v = clean(v).replace(/\s+/g, '');
    if (!v) return '';
    return /linkedin\.com|^https?:/i.test(v) ? webUrl(v) : 'https://www.linkedin.com/in/' + v.replace(/^@|^\/?in\//, '');
  };
  const phone = (v) => oneLine(v).replace(/[^\d+*#,;x() .-]/gi, '');

  const fullName = (c) => oneLine([clean(c.first), clean(c.last)].filter(Boolean).join(' ')) || oneLine(c.company);

  function vcard(c) {
    const line = (key, value) => (value ? [key + ':' + value] : []);
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${esc(oneLine(c.last))};${esc(oneLine(c.first))};;;`,
      `FN:${esc(fullName(c))}`,
      ...line('ORG', esc(oneLine(c.company))),
      ...line('TITLE', esc(oneLine(c.title))),
      ...line('TEL;TYPE=CELL', esc(phone(c.mobile))),
      ...line('TEL;TYPE=WORK', esc(phone(c.phone))),
      ...line('EMAIL', clean(c.email).replace(/\s+/g, '')),
      ...line('URL', webUrl(c.website)),
      ...line('URL', linkedinUrl(c.linkedin)),
      ...(clean(c.address) ? [`ADR;TYPE=WORK:;;${esc(c.address)};;;;`] : []),
      ...line('NOTE', esc(c.note)),
      'END:VCARD',
    ].join('\r\n') + '\r\n';
  }

  const api = { vcard, fullName };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(typeof self !== 'undefined' ? self : this);
