// Card styles: the presets, the code shapes, and the colour rules that keep every code scannable.
(function (root) {
  // page: behind the card. card: the card. code: the QR code's dark squares.
  const PRESETS = [
    { id: 'lilac', name: 'Lilac', page: '#cbb9f2', card: '#ffffff', code: '#25143f', shape: 'square', font: 'friendly' },
    { id: 'classic', name: 'Classic', page: '#dededb', card: '#ffffff', code: '#111111', shape: 'square', font: 'classic' },
    { id: 'night', name: 'Night', page: '#11131f', card: '#262c4d', code: '#11131f', shape: 'round', font: 'modern' },
    { id: 'coral', name: 'Coral', page: '#ff7d61', card: '#ffffff', code: '#5a1226', shape: 'dots', font: 'friendly' },
    { id: 'forest', name: 'Forest', page: '#1d4b38', card: '#eef6e4', code: '#143a2b', shape: 'round', font: 'classic' },
    { id: 'sunshine', name: 'Sunshine', page: '#ffd94f', card: '#ffffff', code: '#2b2113', shape: 'square', font: 'typewriter' },
    { id: 'sky', name: 'Sky', page: '#9bd8f7', card: '#ffffff', code: '#0b3a66', shape: 'dots', font: 'modern' },
    { id: 'berry', name: 'Berry', page: '#8c1d4f', card: '#ffe3ee', code: '#5c0f33', shape: 'round', font: 'modern' },
  ];
  const SHAPES = { square: 'Square', round: 'Rounded', dots: 'Dots' };
  const FONTS = {
    friendly: { name: 'Friendly', css: '850 1em CardFriendly, Recursive, system-ui, sans-serif' },
    classic: { name: 'Classic', css: '700 1em CardClassic, Georgia, serif' },
    modern: { name: 'Modern', css: '700 1em CardModern, system-ui, sans-serif' },
    typewriter: { name: 'Typewriter', css: '700 1em CardTypewriter, "Courier New", monospace' },
  };

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luminance = (hex) => {
    const [r, g, b] = rgb(hex).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const darker = (hex) => '#' + rgb(hex).map((v) => Math.floor(v * 0.9).toString(16).padStart(2, '0')).join('');
  const textOn = (bg, dark) => (contrast(dark, bg) >= 4.5 ? dark : contrast('#ffffff', bg) >= contrast('#111111', bg) ? '#ffffff' : '#111111');

  // Anything saved or typed goes through here, so a bad value can't break the page
  function tidy(s) {
    const base = PRESETS[0], hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
    return {
      page: hex(s?.page, base.page), card: hex(s?.card, base.card), code: hex(s?.code, base.code),
      shape: Object.hasOwn(SHAPES, s?.shape) ? s.shape : base.shape, font: Object.hasOwn(FONTS, s?.font) ? s.font : base.font,
    };
  }
  const sameStyle = (a, b) => ['page', 'card', 'code', 'shape', 'font'].every((k) => a[k] === b[k]);

  // Many phones can't read a light code on a dark background, or a faint one. So a card that isn't
  // light gets a white panel behind the code, and a code colour that's too pale is darkened.
  function palette(style) {
    const ground = luminance(style.card) >= 0.6 ? style.card : '#ffffff';
    let ink = style.code;
    while (contrast(ink, ground) < 7) ink = darker(ink);
    return { page: style.page, card: style.card, ground, ink, darkened: ink !== style.code, panel: ground !== style.card, onPage: textOn(style.page, ink), onCard: textOn(style.card, ink) };
  }

  // A rounded box as an SVG path. Corners run top left, top right, bottom right, bottom left.
  // `hole` draws it the other way round, so it cuts out of the box it sits in.
  function box(x, y, w, h, [a, b, c, d] = [0, 0, 0, 0], hole = false) {
    const arc = (r, ex, ey) => (r ? `A${r} ${r} 0 0 ${hole ? 0 : 1} ${ex} ${ey}` : '');
    return hole
      ? `M${x + a} ${y}${arc(a, x, y + a)}V${y + h - d}${arc(d, x + d, y + h)}H${x + w - c}${arc(c, x + w, y + h - c)}V${y + b}${arc(b, x + w - b, y)}Z`
      : `M${x + a} ${y}H${x + w - b}${arc(b, x + w, y + b)}V${y + h - c}${arc(c, x + w - c, y + h)}H${x + d}${arc(d, x, y + h - d)}V${y + a}${arc(a, x + a, y)}Z`;
  }
  const all = (r) => [r, r, r, r];
  const finder = (x, y, shape) => {
    const [o, i, m] = shape === 'square' ? [0, 0, 0] : [2.2, 1.3, 1];
    return box(x, y, 7, 7, all(o)) + box(x + 1, y + 1, 5, 5, all(i), true) + box(x + 2, y + 2, 3, 3, all(m));
  };

  // Where the small alignment targets sit, from the QR standard
  function targets(size) {
    const v = (size - 17) / 4;
    if (v < 2) return [];
    const count = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (count * 2 - 2)) * 2;
    const at = [6, ...Array.from({ length: count - 1 }, (_, i) => size - 7 - i * step).reverse()];
    return at.flatMap((y) => at.map((x) => [x, y])).filter(([x, y]) => !(x === 6 && y === 6) && !(x === 6 && y === size - 7) && !(x === size - 7 && y === 6));
  }

  // The whole code as one path, in units of one square. Works for both SVG and canvas.
  function qrPath(size, isDark, shape) {
    const dark = (r, c) => r >= 0 && c >= 0 && r < size && c < size && isDark(r, c);
    const inFinder = (r, c) => (r < 7 && (c < 7 || c >= size - 7)) || (r >= size - 7 && c < 7);
    let d = finder(0, 0, shape) + finder(size - 7, 0, shape) + finder(0, size - 7, shape);
    // Scanners line the code up on these targets, so they stay solid even when the rest is dots
    const solid = shape === 'dots' ? targets(size) : [];
    for (const [x, y] of solid) d += box(x - 2, y - 2, 5, 5, all(1.5)) + box(x - 1, y - 1, 3, 3, all(0.8), true) + box(x, y, 1, 1, all(0.5));
    const inTarget = (r, c) => solid.some(([x, y]) => Math.abs(x - c) <= 2 && Math.abs(y - r) <= 2);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (!dark(r, c) || inFinder(r, c) || inTarget(r, c)) continue;
      if (shape === 'dots') d += box(c, r, 1, 1, all(0.5));
      else {
        // Neighbouring squares flow together, with a hair of overlap so no seam shows
        const [up, right, down, left] = [dark(r - 1, c), dark(r, c + 1), dark(r + 1, c), dark(r, c - 1)];
        const k = (p, q) => (shape === 'square' || p || q ? 0 : 0.48);
        d += box(c, r, right ? 1.03 : 1, down ? 1.03 : 1, [k(up, left), k(up, right), k(down, right), k(down, left)]);
      }
    }
    return d;
  }

  const api = { PRESETS, SHAPES, FONTS, contrast, luminance, tidy, sameStyle, palette, finder, targets, qrPath };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.cardStyles = api;
})(typeof self !== 'undefined' ? self : this);
