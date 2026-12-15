// Makes a QR code look like a pixelated photo, without breaking it.
//
// 1. A QR code has spare room after its message, which scanners skip. choosePadding() fills that room
//    with bits picked so the dark and light squares fall where the photo is dark and light. The error
//    correction is worked out again to match, so the result is a valid code with no damage in it.
// 2. Some squares still can't match. paint() draws every square as 3 x 3 photo pixels, with a middle
//    pixel that is clearly dark or light, and nudges the pixels around it the same way.
(function (root) {
  // Error correction blocks for versions 1 to 24 at level L: [count, total bytes, message bytes], repeated
  const BLOCKS = [
    [1, 26, 19],
    [1, 44, 34],
    [1, 70, 55],
    [1, 100, 80],
    [1, 134, 108],
    [2, 86, 68],
    [2, 98, 78],
    [2, 121, 97],
    [2, 146, 116],
    [2, 86, 68, 2, 87, 69],
    [4, 101, 81],
    [2, 116, 92, 2, 117, 93],
    [4, 133, 107],
    [3, 145, 115, 1, 146, 116],
    [5, 109, 87, 1, 110, 88],
    [5, 122, 98, 1, 123, 99],
    [1, 135, 107, 5, 136, 108],
    [5, 150, 120, 1, 151, 121],
    [3, 141, 113, 4, 142, 114],
    [3, 135, 107, 5, 136, 108],
    [4, 144, 116, 4, 145, 117],
    [2, 139, 111, 7, 140, 112],
    [4, 151, 121, 5, 152, 122],
    [6, 147, 117, 4, 148, 118],
  ];
  const MAX_VERSION = BLOCKS.length;
  const blocksOf = (version) => {
    const row = BLOCKS[version - 1], out = [];
    for (let i = 0; i < row.length; i += 3) for (let k = 0; k < row[i]; k++) out.push({ total: row[i + 1], data: row[i + 2] });
    return out;
  };
  const capacity = (version) => blocksOf(version).reduce((sum, b) => sum + b.data, 0);
  // Bytes taken by the message: its type (4 bits), its length (8 or 16), the text, and an end mark (4)
  const used = (bytes, version) => bytes + (version < 10 ? 2 : 3);

  // Big enough to leave half the code free for the photo, small enough for the squares to stay easy to read
  function pickVersion(bytes, [least, most] = [12, 20]) {
    for (let v = least; v <= MAX_VERSION; v++) {
      const cap = capacity(v), need = used(bytes, v);
      if (need <= cap && (cap >= need * 2.1 || v >= most)) return v;
    }
    return null;
  }

  // Squares that belong to the QR format rather than the message. Returns 0 for message squares,
  // 1 for the corner markers and alignment targets, 2 for the thin timing and format lines.
  function fixedMap(size) {
    const v = (size - 17) / 4, map = new Uint8Array(size * size);
    const set = (r, c, k) => { if (r >= 0 && c >= 0 && r < size && c < size) map[r * size + c] = k; };
    for (let i = 0; i < size; i++) { set(6, i, 2); set(i, 6, 2); }
    for (let i = 0; i < 9; i++) { set(8, i, 2); set(i, 8, 2); }
    for (let i = 0; i < 8; i++) { set(8, size - 1 - i, 2); set(size - 1 - i, 8, 2); }
    if (v >= 7) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { set(i, size - 11 + j, 2); set(size - 11 + j, i, 2); }
    for (const [x, y] of root.cardStyles.targets(size)) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(y + r, x + c, 1);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { set(r, c, 1); set(r, size - 1 - c, 1); set(size - 1 - r, c, 1); }
    return map;
  }

  // Where each bit of the code sits, in the zigzag order the standard lays them down
  function bitOrder(size, fixed) {
    const order = [];
    let up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = up ? size - 1 - i : i;
        for (const c of [col, col - 1]) if (!fixed[r * size + c]) order.push(r * size + c);
      }
      up = !up;
    }
    return order;
  }

  // Arithmetic for Reed-Solomon error correction
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function correction(data, count) {
    let gen = [1];
    for (let i = 0; i < count; i++) { const next = [...gen, 0]; gen.forEach((g, k) => { next[k + 1] ^= mul(g, EXP[i]); }); gen = next; }
    const rest = new Uint8Array(count);
    for (const byte of data) {
      const lead = byte ^ rest[0];
      rest.copyWithin(0, 1); rest[count - 1] = 0;
      for (let k = 0; k < count; k++) rest[k] ^= mul(gen[k + 1], lead);
    }
    return rest;
  }

  // For every block: which byte of the block each codeword is, and the square each of its bits lands on
  function layout(size, fixed) {
    const blocks = blocksOf((size - 17) / 4), order = bitOrder(size, fixed), at = blocks.map((b) => new Int32Array(b.total * 8));
    let bit = 0;
    const place = (b, byte) => { for (let k = 0; k < 8; k++) at[b][byte * 8 + k] = order[bit++]; };
    const longest = Math.max(...blocks.map((b) => b.data));
    for (let i = 0; i < longest; i++) blocks.forEach((b, n) => { if (i < b.data) place(n, i); });
    const ec = blocks[0].total - blocks[0].data;
    for (let i = 0; i < ec; i++) blocks.forEach((b, n) => place(n, b.data + i));
    return { blocks, at, ec };
  }

  // `cells` is the finished code (1 = dark). `want` is 1 where the photo is dark, `weight` how much each
  // square matters. Adding one valid block to another always gives a valid block, so each spare bit is a
  // pattern that may be switched on or off. Working from the most important square down, use up one
  // pattern per square to make it right.
  function choosePadding(cells, size, messageBytes, want, weight) {
    const fixed = fixedMap(size), { blocks, at, ec } = layout(size, fixed), out = Uint8Array.from(cells);
    let free = used(messageBytes, (size - 17) / 4);
    blocks.forEach((b, n) => {
      const start = Math.min(free, b.data), bits = b.total * 8, words = Math.ceil(bits / 32);
      free -= start;
      const rows = [];
      for (let j = start; j < b.data; j++) {
        const one = new Uint8Array(b.data - j); one[0] = 1;
        const tail = correction(one, ec);
        for (let k = 0; k < 8; k++) {
          const row = new Uint32Array(words), put = (byte, value) => { for (let q = 0; q < 8; q++) if (value & (128 >> q)) row[(byte * 8 + q) >> 5] |= 1 << ((byte * 8 + q) & 31); };
          put(j, 1 << k);
          tail.forEach((t, e) => put(b.data + e, mul(t, 1 << k)));
          rows.push(row);
        }
      }
      const spots = Array.from({ length: bits }, (_, i) => i).sort((p, q) => weight[at[n][q]] - weight[at[n][p]]);
      for (const spot of spots) {
        const w = spot >> 5, m = 1 << (spot & 31), i = rows.findIndex((row) => row[w] & m);
        if (i < 0) continue;
        const [pivot] = rows.splice(i, 1);
        for (const row of rows) if (row[w] & m) for (let k = 0; k < words; k++) row[k] ^= pivot[k];
        if (out[at[n][spot]] !== want[at[n][spot]]) for (let k = 0; k < bits; k++) if (pivot[k >> 5] & (1 << (k & 31))) out[at[n][k]] ^= 1;
        if (!rows.length) break;
      }
    });
    return out;
  }

  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

  // `pixels` is the photo as size*3 by size*3 RGBA. Stretches it so it uses the full range from dark to light.
  function level(pixels) {
    const out = new Uint8ClampedArray(pixels), tones = [];
    for (let i = 0; i < out.length; i += 4) tones.push(luma(out[i], out[i + 1], out[i + 2]));
    tones.sort((a, b) => a - b);
    const low = tones[Math.floor(tones.length * 0.02)], high = tones[Math.floor(tones.length * 0.98)], gain = Math.min(3, 255 / Math.max(1, high - low));
    for (let i = 0; i < out.length; i++) if (i % 4 < 3) out[i] = (out[i] - low) * gain;
    return out;
  }

  // Which squares the photo wants dark: darker than a blend of the whole photo's middle tone and the tone nearby
  function wishes(pixels, size) {
    const tone = new Float32Array(size * size), wide = size * 3;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      let sum = 0;
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const i = ((r * 3 + y) * wide + c * 3 + x) * 4; sum += luma(pixels[i], pixels[i + 1], pixels[i + 2]); }
      tone[r * size + c] = sum / 9;
    }
    const middle = [...tone].sort((a, b) => a - b)[tone.length >> 1], reach = Math.round(size / 7);
    const want = new Uint8Array(tone.length), weight = new Float32Array(tone.length);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      let sum = 0, count = 0;
      for (let y = Math.max(0, r - reach); y <= Math.min(size - 1, r + reach); y += 2) for (let x = Math.max(0, c - reach); x <= Math.min(size - 1, c + reach); x += 2) { sum += tone[y * size + x]; count++; }
      const i = r * size + c, edge = 0.6 * Math.min(200, Math.max(55, middle)) + 0.4 * (sum / count), gap = tone[i] - edge;
      want[i] = gap < 0 ? 1 : 0;
      // The middle of the picture matters most, and so do squares that are far from the fence
      const far = Math.hypot(r / size - 0.5, c / size - 0.5);
      weight[i] = (12 + Math.abs(gap)) * (1.25 - far);
    }
    return { want, weight };
  }

  // How far each kind of pixel may drift. [darkest allowed for light squares, lightest allowed for dark squares], 0 to 255
  const CLARITY = {
    photo: { middle: [195, 65], match: [142, 116], clash: [172, 86] },
    balanced: { middle: [215, 45], match: [160, 98], clash: [198, 60] },
    scan: { middle: [235, 30], match: [190, 68], clash: [225, 40] },
  };

  // Returns size*3 by size*3 RGBA
  function paint({ cells, size, pixels, want, clarity = 'balanced', twoTone = null }) {
    const wide = size * 3, out = new Uint8ClampedArray(wide * wide * 4), fixed = fixedMap(size), rule = CLARITY[clarity];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      const i = r * size + c, dark = cells[i] === 1;
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
        const p = ((r * 3 + y) * wide + c * 3 + x) * 4;
        let [R, G, B] = [pixels[p], pixels[p + 1], pixels[p + 2]];
        if (twoTone) { const t = luma(R, G, B) / 255; [R, G, B] = twoTone.ink.map((v, k) => v + (twoTone.ground[k] - v) * t); }
        const kind = fixed[i] ? CLARITY.scan.middle : x === 1 && y === 1 ? rule.middle : (want[i] === 1) === dark ? rule.match : rule.clash;
        const tone = luma(R, G, B);
        if (dark && tone > kind[1]) { const k = kind[1] / tone; R *= k; G *= k; B *= k; }
        if (!dark && tone < kind[0]) { const k = (kind[0] - tone) / (255 - tone); R += (255 - R) * k; G += (255 - G) * k; B += (255 - B) * k; }
        out[p] = R; out[p + 1] = G; out[p + 2] = B; out[p + 3] = 255;
      }
    }
    return out;
  }

  const api = { MAX_VERSION, CLARITY, pickVersion, fixedMap, layout, correction, choosePadding, level, wishes, paint };
  if (typeof module === 'object' && module.exports) { root.cardStyles ??= require('./styles.js'); module.exports = api; }
  else root.photoCode = api;
})(typeof self !== 'undefined' ? self : globalThis);
