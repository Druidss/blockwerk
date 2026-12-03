import { computeArt } from './lib/artboard.js';
import { initChrome } from './lib/chrome.js';
import { debounce } from './lib/util.js';
import { S01 } from './sections/s01.js';
import { S012 } from './sections/s012.js';
import { S02 } from './sections/s02.js';
import { S03 } from './sections/s03.js';
import { S04 } from './sections/s04.js';
import { S05 } from './sections/s05.js';
import { S06 } from './sections/s06.js';
import { S07 } from './sections/s07.js';
import { CoinOverlay } from './sections/coinOverlay.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const app = (window.__app = {
  vel: 0,
  scroll: 0,
  current: 's01',
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  demo: new URLSearchParams(location.search).has('demo'),
});

// ?demo → only Shot 01 (hero + proof-of-work) and Shot 02 (wallet), then straight to the footer
const DEMO_KEEP = ['s01', 's012', 's02', 'foot'];
function applyDemo() {
  document.documentElement.classList.add('is-demo');
  document.title = 'BLOCKWERK — Bitcoin-Atlas · Demo Shot 01–02';
  document.querySelectorAll('main > .sec').forEach((s) => DEMO_KEEP.includes(s.id) || s.remove());
  document.querySelectorAll('[data-goto]').forEach((a) => document.getElementById(a.dataset.goto) || a.remove());
  document.querySelectorAll('.chain .lnk').forEach((l) => (l.nextElementSibling && l.nextElementSibling.classList.contains('blk')) || l.remove());
  document.querySelectorAll('.foot .credits').forEach((c) => (c.innerHTML = c.innerHTML.replace('SHOT 01–07', 'DEMO · SHOT 01–02')));
}

const FONTS = ["700 100px 'Space Grotesk'", "400 100px 'Space Grotesk'", "400 20px 'IBM Plex Mono'", "500 20px 'IBM Plex Mono'", "900 100px 'Doto'", "400 40px 'Reenie Beanie'"];

async function boot() {
  const ld = document.querySelector('.ld-pct');
  const step = (v) => ld && (ld.textContent = String(Math.round(v)).padStart(3, '0') + '%');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  computeArt();
  await Promise.all(FONTS.map((f) => document.fonts.load(f)));
  await document.fonts.ready;
  step(30);

  if (!app.reduced) {
    app.lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, smoothWheel: true });
    app.lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => app.lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  if (app.demo) applyDemo();
  app.chrome = initChrome(app);
  app.s01 = new S01(app);
  step(45);
  app.s012 = new S012(app);
  step(70);
  app.s02 = new S02(app);
  step(85);
  if (!app.demo) {
    app.s03 = new S03(app);
    step(90);
    app.s04 = new S04(app);
    app.s05 = new S05(app);
    app.s06 = new S06(app);
    app.s07 = new S07(app);
  }
  app.coin = new CoinOverlay(app);
  step(100);
  const sections = [app.s01, app.s012, app.s02, app.s03, app.s04, app.s05, app.s06, app.s07].filter(Boolean);

  // footer: T7 kerning-squeeze — the wordmark compresses into a block as it scrolls in
  gsap.fromTo('.wordmark', { letterSpacing: '0.22em' }, { letterSpacing: '-0.05em', ease: 'none', scrollTrigger: { trigger: '#foot', start: 'top bottom', end: 'top 15%', scrub: true } });

  let lastY = 0;
  gsap.ticker.add((time, dtMs) => {
    const dt = Math.min(dtMs / 1000, 0.1);
    const y = app.lenis ? app.lenis.scroll : window.scrollY;
    const v = (y - lastY) / Math.max(dt, 1e-3);
    lastY = y;
    app.vel += (v - app.vel) * 0.2;
    app.scroll = y;
    for (const s of sections) s.tick(time, dt);
    if (app.current === 'foot') app.chrome.setTracker(app.demo ? 'DEMO ▸ Fortsetzung: Shot 03–07' : 'TX 7f3a…c21e · 3 Bestätigungen ✓', !app.demo);
    app.coin.tick(time, dt);
    app.chrome.tick();
  });

  window.addEventListener('resize', debounce(() => {
    computeArt();
    for (const s of sections) s.resize();
    app.coin.resize();
    ScrollTrigger.refresh();
  }, 150));

  ScrollTrigger.refresh();
  document.documentElement.classList.add('is-ready');
  gsap.to('.loader', { autoAlpha: 0, duration: 0.6, delay: 0.15, onStart: () => app.s01.intro() });

  // debug / review: ?at=s012:0.7 jumps to 70 % of that section's scroll range
  const at = new URLSearchParams(location.search).get('at');
  if (at) {
    const [id, pp] = at.split(':');
    const sec = { s01: app.s01, s012: app.s012, s02: app.s02, s03: app.s03, s04: app.s04, s05: app.s05, s06: app.s06, s07: app.s07 }[id];
    if (sec) {
      const y = sec.st.start + (+pp || 0) * (sec.st.end - sec.st.start);
      if (app.lenis) app.lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    }
  }
}

boot().catch((e) => {
  console.error(e);
  const l = document.querySelector('.loader span');
  if (l) l.textContent = 'FEHLER · ' + e.message;
});
