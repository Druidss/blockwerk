import { computeArt } from './lib/artboard.js';
import { initChrome } from './lib/chrome.js';
import { debounce } from './lib/util.js';
import { S01 } from './sections/s01.js';
import { S012 } from './sections/s012.js';
import { S02 } from './sections/s02.js';
import { S03 } from './sections/s03.js';
import { CoinOverlay } from './sections/coinOverlay.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

const app = (window.__app = {
  vel: 0,
  scroll: 0,
  current: 's01',
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
});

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

  app.chrome = initChrome(app);
  app.s01 = new S01(app);
  step(45);
  app.s012 = new S012(app);
  step(70);
  app.s02 = new S02(app);
  step(85);
  app.s03 = new S03(app);
  app.coin = new CoinOverlay(app);
  step(100);
  const sections = [app.s01, app.s012, app.s02, app.s03];

  let lastY = 0;
  gsap.ticker.add((time, dtMs) => {
    const dt = Math.min(dtMs / 1000, 0.1);
    const y = app.lenis ? app.lenis.scroll : window.scrollY;
    const v = (y - lastY) / Math.max(dt, 1e-3);
    lastY = y;
    app.vel += (v - app.vel) * 0.2;
    app.scroll = y;
    for (const s of sections) s.tick(time, dt);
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
    const sec = { s01: app.s01, s012: app.s012, s02: app.s02, s03: app.s03 }[id];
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
