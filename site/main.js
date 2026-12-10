import { cells, cols, rows } from './portrait.js';

console.log('Still good advice: https://grugbrain.dev/');

const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ───────── The portrait: the background is zeros, Roman is ones ─────────

const canvas = document.getElementById('portrait');
const ctx = canvas.getContext('2d');
const INK = '#25143f';
const ZERO = '#9c84d3';
const FLIP = 200; // ms for a digit to turn over
const HOLD = 420; // ms a digit stays turned over after the pointer passes

let grid = []; // { x, y, one, level, fade, start, poked }
let cell = { w: 0, h: 0 };
let sprites = {};
let frame = 0;
let introDone = false;

/** Each digit is drawn once per weight, then stamped. Darker parts of the photo get heavier ones. */
function makeSprites(scale) {
  const draw = (digit, weight, color, alpha) => {
    const s = document.createElement('canvas');
    s.width = Math.ceil(cell.w * scale);
    s.height = Math.ceil(cell.h * scale);
    const c = s.getContext('2d');
    c.font = `${weight} ${cell.h * scale * 1.08}px Recursive, monospace`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.globalAlpha = alpha;
    c.fillText(digit, s.width / 2, s.height * 0.54);
    return s;
  };
  sprites = {
    zero: draw('0', 400, ZERO, 0.75),
    darkZero: draw('0', 800, INK, 1),
    darkOne: draw('1', 900, INK, 1),
    ones: Array.from({ length: 10 }, (_, n) => draw('1', 400 + n * 66, INK, Math.min(1, 0.26 + n * 0.095))),
  };
}

function layout() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);

  // The photo's cells are taller than they are wide. The top rows are empty sky.
  const wide = getComputedStyle(canvas).position === 'absolute';
  const sky = 6;
  const h = wide ? Math.min((height - 70) / (rows - sky), (width * 0.6) / cols / 0.825) : height / (rows - sky);
  cell = { w: h * 0.825, h };
  makeSprites(scale);

  const left = wide ? Math.max(width * 0.43, width - cols * cell.w - Math.max(0, (width - 1400) / 2)) : (width - cols * cell.w) / 2 - width * 0.03;
  const top = height - rows * cell.h;
  const room = width - left - cols * cell.w; // space to the right of the photo
  const firstCol = -Math.ceil(left / cell.w);
  const lastCol = Math.ceil((width - left) / cell.w);
  const firstRow = -Math.ceil(top / cell.h);
  grid = [];
  for (let r = firstRow; r < rows; r++) {
    for (let c = firstCol; c < lastCol; c++) {
      const tone = c >= 0 && c < cols && r >= 0 ? cells[r * cols + c] : '.';
      const x = left + c * cell.w;
      const y = top + r * cell.h;
      const one = tone !== '.';
      // Zeros thin out towards the headline so nothing sits behind the words.
      // On wide screens the photo's own edges dissolve too.
      const edge = wide ? smooth(-1, 11, c) * (room > 0 ? 1 - smooth(cols - 12, cols, c) : 1) : 1;
      const fade = one ? edge : wide ? smooth(width * 0.5, width * 0.72, x) * smooth(60, 190, y) : smooth(0, height * 0.22, y);
      if (fade < 0.03) continue;
      const delay = 150 + (x / width) * 500 + (1 - y / height) * 450 + Math.random() * 260;
      grid.push({ x, y, one, level: one ? Number(tone) : 0, fade, delay, poked: -Infinity });
    }
  }
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function paint(now, introStart) {
  const scale = canvas.width / canvas.getBoundingClientRect().width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  let busy = false;

  for (const d of grid) {
    let from = null;
    let to = d.one ? sprites.ones[d.level] : sprites.zero;
    let p = 1;
    if (introStart !== null && d.one) {
      const t = (now - introStart - d.delay) / FLIP;
      if (t < 1) {
        busy = true;
        from = sprites.zero;
        p = Math.max(0, t);
      }
    }
    const since = now - d.poked;
    if (since < HOLD + FLIP * 2) {
      busy = true;
      const opposite = d.one ? sprites.darkZero : sprites.darkOne;
      if (since < FLIP + HOLD) {
        from = to;
        to = opposite;
        p = Math.min(1, since / FLIP);
      } else {
        from = opposite;
        p = (since - FLIP - HOLD) / FLIP;
      }
    }
    const sprite = p < 0.5 ? from : to;
    const squash = p >= 1 ? 1 : Math.abs(1 - 2 * p);
    ctx.globalAlpha = d.fade;
    ctx.drawImage(sprite, d.x, d.y + (cell.h * (1 - squash)) / 2, cell.w, cell.h * squash);
  }
  return busy;
}

let introStart = null;
function tick(now) {
  if (!introDone && introStart === null) introStart = now;
  const busy = paint(now, introDone ? null : introStart);
  if (!busy) introDone = true;
  frame = busy ? requestAnimationFrame(tick) : 0;
}
const wake = () => { frame ||= requestAnimationFrame(tick); };

function poke(event) {
  if (calm.matches || !introDone) return;
  const box = canvas.getBoundingClientRect();
  const px = event.clientX - box.left;
  const py = event.clientY - box.top;
  const reach = cell.h * 3.4;
  const now = performance.now();
  for (const d of grid) {
    const away = Math.hypot(d.x + cell.w / 2 - px, d.y + cell.h / 2 - py);
    if (away > reach || d.fade < 0.5) continue;
    const since = now - d.poked;
    if (since > HOLD + FLIP * 2) d.poked = now;
    else if (since > FLIP && since < FLIP + HOLD) d.poked = now - FLIP; // stay turned over
  }
  wake();
}

document.fonts.load('800 20px Recursive', '01').catch(() => {}).then(() => {
  introDone = calm.matches;
  layout();
  wake();
  new ResizeObserver(resized).observe(canvas);
});
canvas.closest('.hero').addEventListener('pointermove', poke, { passive: true });

let lastWidth = innerWidth;
let lastHeight = canvas.clientHeight;
function resized() {
  if (innerWidth === lastWidth && canvas.clientHeight === lastHeight) return;
  lastWidth = innerWidth;
  lastHeight = canvas.clientHeight;
  introDone = true;
  layout();
  wake();
}

// ───────── Well, fast, cheap ─────────

const toy = document.getElementById('toy');
const verdict = document.getElementById('verdict');
const rule = document.getElementById('rule');
const names = ['well', 'fast', 'cheap'];
let order = ['well', 'fast']; // switched on, oldest first
let today = false;

const lines = {
  '': 'Nothing at all. Honestly, sometimes the right call.',
  well: 'Lovely. Late, and over budget, but lovely.',
  fast: 'It’s here already! It’s on fire.',
  cheap: 'You saved a fortune on something nobody uses.',
  'well fast': 'Good and quick. Hope you have investors.',
  'well cheap': 'Good and affordable. See you next year.',
  'fast cheap': 'Quick and cheap. Budget for building it again.',
  'well fast cheap': 'All three, within reason. The small print above is the reason.',
};

function show() {
  for (const name of names) toy.elements[name].checked = order.includes(name);
  verdict.textContent = lines[names.filter((n) => order.includes(n)).join(' ')];
  rule.textContent = today ? 'Back to the old rule' : 'Use today’s rules';
}

toy.addEventListener('change', (event) => {
  const { name, checked } = event.target;
  order = order.filter((n) => n !== name);
  if (checked) order.push(name);
  if (!today && order.length > 2) {
    // Let all three sit for a beat, then the old rule takes one back.
    for (const n of names) toy.elements[n].checked = true;
    order.shift();
    setTimeout(show, calm.matches ? 0 : 320);
  } else show();
});

rule.addEventListener('click', () => {
  today = !today;
  order = today ? [...names] : ['well', 'fast'];
  show();
});
toy.addEventListener('submit', (event) => event.preventDefault());

// ───────── Copy the address ─────────

const copy = document.getElementById('copy');
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('roman@0to1.pro');
    copy.textContent = 'Copied';
  } catch {
    copy.textContent = 'Select it';
  }
  setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
});
