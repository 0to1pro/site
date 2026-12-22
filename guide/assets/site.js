{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const page = location.pathname.split('/').pop() || 'index.html';

  // Menu drawer on narrow screens
  const side = $('#side'), menu = $('.menubtn');
  menu?.addEventListener('click', () => {
    const open = side.classList.toggle('open');
    menu.setAttribute('aria-expanded', open);
    menu.textContent = open ? 'Close' : 'Menu';
  });

  // Copy buttons on prompts
  $$('.prompt').forEach((box) => {
    const btn = $('.copy', box);
    btn?.addEventListener('click', async () => {
      const text = $('pre', box).innerText;
      try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
      catch { const r = document.createRange(); r.selectNodeContents($('pre', box)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); btn.textContent = 'Selected, press Ctrl+C'; }
      setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
    });
  });

  // Checklists remember what you ticked, in this browser only
  $$('ul.check').forEach((ul, li) => {
    const key = `fg:${page}:${li}`;
    const saved = store.get(key) || [];
    $$('li', ul).forEach((item, i) => {
      const id = `c-${li}-${i}`;
      const box = document.createElement('input');
      box.type = 'checkbox'; box.id = id; box.checked = !!saved[i];
      const label = document.createElement('label');
      label.htmlFor = id;
      while (item.firstChild) label.appendChild(item.firstChild);
      item.append(box, label);
      item.classList.toggle('done', box.checked);
      box.addEventListener('change', () => {
        item.classList.toggle('done', box.checked);
        const now = $$('input', ul).map((b) => b.checked);
        store.set(key, now);
      });
    });
  });

  // Contents highlight
  const toc = $$('.toc a');
  if (toc.length && 'IntersectionObserver' in window) {
    const heads = toc.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    const seen = new Set();
    const tocObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id)));
      const first = heads.find((h) => seen.has(h.id));
      if (first) toc.forEach((a) => a.classList.toggle('on', a.hash === `#${first.id}`));
    }, { rootMargin: '-80px 0px -60% 0px' });
    heads.forEach((h) => tocObserver.observe(h));
  }

  // Search
  const dlg = $('dialog.search'), q = $('#q'), results = $('#results');
  let data = null;
  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const load = async () => {
    if (data) return data;
    try { data = await (await fetch('search.json')).json(); } catch { data = []; }
    return data;
  };
  const snippet = (x, words) => {
    const lx = x.toLowerCase();
    const at = Math.max(0, Math.min(...words.map((w) => { const i = lx.indexOf(w); return i < 0 ? Infinity : i; })) - 50);
    const s = (at ? '…' : '') + x.slice(at, at + 150) + '…';
    return isFinite(at) ? s : x.slice(0, 150) + '…';
  };
  const render = async () => {
    const all = await load();
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) { const [a, b, c] = results.dataset.tries.split('|').map(escape); results.innerHTML = `<li class="empty">Type a word or two. Try “${a}”, “${b}” or “${c}”.</li>`; return; }
    const hits = all.map((r) => {
      const hay = `${r.s} ${r.x}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return null;
      const score = words.reduce((n, w) => n + (r.s.toLowerCase().includes(w) ? 5 : 0) + (r.p.toLowerCase().includes(w) ? 2 : 0), 0);
      return { r, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 20);
    results.innerHTML = hits.length
      ? hits.map(({ r }) => `<li><a href="${escape(r.u)}"><b>${escape(r.s)}</b><small>${escape(r.p)} · ${escape(snippet(r.x, words))}</small></a></li>`).join('')
      : '<li class="empty">Nothing found. Try a different word.</li>';
  };
  const openSearch = () => { if (!dlg.open) { dlg.showModal(); q.select(); render(); } };
  $('.searchbtn')?.addEventListener('click', openSearch);
  q?.addEventListener('input', render);
  results?.addEventListener('click', (e) => { if (e.target.closest('a')) dlg.close(); });
  dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg?.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); dlg.close(); } });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName) && !dlg.open) { e.preventDefault(); openSearch(); }
  });
}
