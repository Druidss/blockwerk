import { art } from './artboard.js';
import { decode } from './text.js';
import { pad } from './util.js';

export function initChrome(app) {
  const html = document.documentElement;
  const nav = document.querySelector('.nav');
  const trackerText = nav.querySelector('.tracker-text');
  const trackerDot = nav.querySelector('.tracker .dot');
  const blocks = [...nav.querySelectorAll('.chain .blk')];
  const links = [...nav.querySelectorAll('.chain .lnk')];
  const railFill = document.querySelector('.rail-fill');
  const railLabel = document.querySelector('.rail-label');
  const secs = [...document.querySelectorAll('main > .sec, main > footer.sec')];

  let tracker = trackerText.textContent;
  let chapter = 1;
  let theme = 'dark';
  let shot = '01';

  const api = {
    setTracker(t, live = true) {
      trackerDot.classList.toggle('on', live);
      if (t === tracker) return;
      tracker = t;
      decode(trackerText, t, { duration: 0.45 });
    },
    setChapter(i) {
      if (i === chapter) return;
      chapter = i;
      blocks.forEach((b, k) => {
        b.classList.toggle('done', k + 1 < i);
        b.classList.toggle('active', k + 1 === i);
      });
      links.forEach((l, k) => l.classList.toggle('done', k + 1 < i));
    },
    goto(id) {
      const el = document.getElementById(id);
      if (!el) return;
      const target = el.parentElement && el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
      const y = target.getBoundingClientRect().top + (app.lenis ? app.lenis.scroll : window.scrollY);
      if (app.lenis) app.lenis.scrollTo(y, { duration: 1.6 });
      else window.scrollTo({ top: y });
    },
    tick() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      railFill.style.transform = `scaleY(${max > 0 ? (app.scroll / max).toFixed(4) : 0})`;
      // whichever section sits under the nav decides theme, shot label and chapter
      const probe = 36 * art.s;
      for (const s of secs) {
        const w = s.parentElement && s.parentElement.classList.contains('pin-spacer') ? s.parentElement : s;
        const r = w.getBoundingClientRect();
        if (r.top <= probe && r.bottom > probe) {
          app.current = s.id;
          const t = s.dataset.theme;
          if (t !== theme) { theme = t; html.dataset.theme = t; }
          const sh = s.dataset.shot;
          if (sh !== shot) { shot = sh; decode(railLabel, sh, { duration: 0.3 }); }
          api.setChapter(+s.dataset.chapter);
          break;
        }
      }
      cursorTick();
    },
  };

  /* ---------- goto links + menu ---------- */
  const panel = document.querySelector('.menu-panel');
  const btn = document.querySelector('.menu-btn');
  const toggleMenu = (open) => {
    panel.classList.toggle('open', open);
    panel.setAttribute('aria-hidden', open ? 'false' : 'true');
  };
  btn.addEventListener('click', () => toggleMenu(!panel.classList.contains('open')));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && toggleMenu(false));
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goto]');
    if (g) {
      e.preventDefault();
      toggleMenu(false);
      api.goto(g.dataset.goto);
    } else if (!e.target.closest('.menu-panel, .menu-btn')) toggleMenu(false);
  });

  /* ---------- crosshair cursor ---------- */
  const cur = document.querySelector('.cursor');
  const cxy = cur.querySelector('.cur-xy');
  const clab = cur.querySelector('.cur-label');
  const fine = window.matchMedia('(pointer: fine)').matches;
  if (fine) html.classList.add('has-cursor');
  let mx = -100, my = -100, x = -100, y = -100, label = '', hoverLabel = '';
  api.label3d = '';
  window.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest && e.target.closest('[data-cursor]');
    hoverLabel = t ? t.dataset.cursor : '';
  });
  document.addEventListener('pointerleave', () => { mx = my = -100; });
  function cursorTick() {
    if (!fine) return;
    x += (mx - x) * 0.45;
    y += (my - y) * 0.45;
    cur.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    const ax = Math.max(0, Math.round((mx - art.ox) / art.s));
    const ay = Math.max(0, Math.round((app.scroll + my) / art.s));
    cxy.textContent = `X ${pad(ax, 4)} · Y ${pad(ay, 5)}`;
    const l = hoverLabel || api.label3d;
    if (l !== label) {
      label = l;
      if (l) clab.textContent = l;
      cur.classList.toggle('has-label', !!l);
    }
  }
  api.pointer = () => ({ x: mx, y: my });
  return api;
}
