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
  if (!busy) finishIntro();
  frame = busy ? requestAnimationFrame(tick) : 0;
}
function finishIntro() {
  introDone = true;
  for (const logo of logos) logo.classList.remove('off');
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
  finishIntro();
  layout();
  wake();
}

// ───────── The logo: switch it off and Roman goes back to zeros, then on again ─────────

const logos = document.querySelectorAll('.logo');
function replay() {
  if (!introDone || logos[0].classList.contains('off')) return;
  for (const logo of logos) logo.classList.add('off');
  if (location.hash) history.replaceState(null, '', '/');
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    introDone = false;
    introStart = null;
    wake();
  };
  if (scrollY < 2) return setTimeout(start, 280); // let the switch reach 0 first
  scrollTo({ top: 0, behavior: 'smooth' });
  addEventListener('scrollend', start, { once: true });
  setTimeout(start, 900); // in case scrollend never comes
}
for (const logo of logos) {
  logo.addEventListener('click', (event) => {
    if (calm.matches || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    replay();
  });
}

// ───────── Good, fast, cheap ─────────

const toy = document.getElementById('toy');
const verdict = document.getElementById('verdict');
const rule = document.getElementById('rule');
const names = ['good', 'fast', 'cheap'];
let order = ['good', 'fast']; // switched on, oldest first
let today = false;

// Under the old rules every choice goes wrong somehow.
const oldRules = {
  '': 'Nothing gets built, and you’re still stuck with the spreadsheet.',
  good: 'Well made, but months late and way over budget.',
  fast: 'Rushed out the door. It keeps breaking, and it still costs too much.',
  cheap: 'A low price for something that shows up late and doesn’t work.',
  'good fast': 'Good and fast, so it costs more than you can afford.',
  'good cheap': 'Good and cheap, so you’ll be waiting forever to get it.',
  'fast cheap': 'Fast and cheap, so it breaks and you pay to build it again.',
};

function show() {
  const on = names.filter((n) => order.includes(n));
  for (const name of names) toy.elements[name].checked = on.includes(name);
  if (!today) verdict.textContent = oldRules[on.join(' ')];
  else if (on.length === 3) verdict.textContent = 'All three. The tools got dramatically better. Stop settling for two.';
  else verdict.textContent = 'Why settle? Turn them all on.';
  toy.closest('section').classList.toggle('today', today);
  rule.textContent = today ? 'Back to the old rules' : 'Use today’s rules';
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

// A tap (or click) on the dim new rules brings them up until you go back to the old rules.
const reasons = document.querySelector('.reasons');
reasons.addEventListener('click', () => reasons.classList.add('shown'));

rule.addEventListener('click', () => {
  today = !today;
  order = today ? [...names] : ['good', 'fast'];
  if (!today) reasons.classList.remove('shown');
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
