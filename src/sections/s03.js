import { seg, E, lerp, clamp, inView } from '../lib/util.js';
import { buildFlip, lockWidths, hideChars, glyphFlip, scramble, maskSet, maskIn, maskOut } from '../lib/text.js';
import { art, fromArt } from '../lib/artboard.js';

const { gsap, ScrollTrigger } = window;
const STEP = 424; // card 400 + gap 24
const X0 = 330; // card 01 centred on the focus column (x ≈ 530)
const DOT = [1290, 840]; // where the payment collapses into the signal

export class S03 {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('s03');
    const q = (s) => this.el.querySelector(s);
    const qa = (s) => [...this.el.querySelectorAll(s)];
    this.orange = q('.orange');
    this.track = q('.track');
    this.cards = qa('.card');
    this.cards.forEach((c, i) => (c.style.left = i * STEP + 'px'));
    this.terms = qa('.term');
    this.nums = qa('.term .tn').map((n) => ({ n, f: n.textContent }));
    this.eq = q('.eq');
    this.raws = qa('.rb[data-r]');
    this.segs = qa('.pg-seg');
    this.pgN = q('.pg-n');
    this.sig = q('.c-sig path');
    this.flips = qa('.orange .flip').map(buildFlip);
    this.flips.forEach(lockWidths);
    this.fades = qa('.orange .hud, .orange .code, .orange .raw, .orange .pager, .orange .foot-note');
    this.after = { h2: q('.after .h2'), fades: qa('.after .fade'), sig: q('.sig'), shown: false };
    this.revealed = false;
    this.ai = -1;
    this.numK = 1;
    if (!app.reduced) {
      this.flips.forEach(hideChars);
      gsap.set(this.fades, { autoAlpha: 0 });
      this.numK = 0;
      maskSet(this.after.h2);
      gsap.set(this.after.fades, { autoAlpha: 0, y: 20 });
    }

    this.st = ScrollTrigger.create({ trigger: this.el, start: 'top top', end: '+=320%', pin: true, anticipatePin: 1 });
    ScrollTrigger.create({ trigger: this.el, start: 'top 65%', onEnter: () => this.reveal(true), onLeaveBack: () => this.reveal(false) });

    // drag the carousel → translate into scroll distance
    this.drag = null;
    this.track.addEventListener('pointerdown', (e) => {
      if (this.st.progress <= 0 || this.st.progress >= 0.86) return;
      this.drag = { x: e.clientX, y0: app.scroll };
      this.track.setPointerCapture(e.pointerId);
    });
    this.track.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      const ratio = (0.76 * (this.st.end - this.st.start)) / (STEP * 4 * art.s);
      const target = clamp(this.drag.y0 - (e.clientX - this.drag.x) * ratio, this.st.start + 1, this.st.start + 0.84 * (this.st.end - this.st.start));
      if (app.lenis) app.lenis.scrollTo(target, { lerp: 0.18 });
      else window.scrollTo(0, target);
    });
    const end = () => (this.drag = null);
    this.track.addEventListener('pointerup', end);
    this.track.addEventListener('pointercancel', end);
  }

  reveal(on) {
    if (this.app.reduced || on === this.revealed) return;
    this.revealed = on;
    if (on) {
      this.flips.forEach((c, i) => glyphFlip(c, { delay: 0.1 + i * 0.2, stagger: 0.04 }));
      gsap.to(this.fades, { autoAlpha: 1, duration: 0.7, stagger: 0.06, delay: 0.25 });
      gsap.to(this, { numK: 1, duration: 1.1, delay: 0.45, ease: 'none' });
    } else {
      this.flips.forEach(hideChars);
      gsap.to(this.fades, { autoAlpha: 0, duration: 0.25 });
      gsap.killTweensOf(this);
      this.numK = 0;
    }
  }

  tick(t) {
    const app = this.app;
    if (!inView(this.el)) return;
    const p = this.st.progress;
    const c = seg(p, 0.06, 0.82);
    this.track.style.transform = `translate3d(${(X0 - STEP * 4 * c).toFixed(1)}px,0,0)`;
    const a = c * 4;
    const ai = Math.round(a);
    this.cards.forEach((el, i) => {
      const d = Math.min(Math.abs(i - a), 1);
      el.style.transform = `scale(${(1 - 0.06 * d).toFixed(4)})`;
      el.style.opacity = (1 - 0.3 * d).toFixed(3);
    });
    if (ai !== this.ai) {
      this.ai = ai;
      this.cards.forEach((el, i) => el.classList.toggle('on', i === ai));
      this.terms.forEach((el, i) => el.classList.toggle('on', i === ai));
      this.eq.classList.toggle('all', ai === 4);
      this.raws.forEach((el) => el.classList.toggle('on', +el.dataset.r === ai));
      this.segs.forEach((el, i) => {
        el.classList.toggle('done', i < ai);
        el.classList.toggle('on', i === ai);
      });
      this.pgN.textContent = `0${ai + 1} / 05`;
    }
    this.nums.forEach((n, i) => scramble(n.n, n.f, seg(this.numK, i * 0.18, i * 0.18 + 0.46), 3));
    this.sig.style.strokeDashoffset = (1 - seg(p, 0.72, 0.82)).toFixed(4);

    // the whole orange payment collapses into a 12 px signal dot
    const k = E.inOutQuart(seg(p, 0.86, 0.97));
    if (k <= 0) this.orange.style.clipPath = 'none';
    else {
      const [dx, dy] = fromArt(DOT[0], DOT[1]);
      const W = art.vw, H = art.vh;
      const R = Math.hypot(Math.max(dx, W - dx), Math.max(dy, H - dy)) + 2;
      this.orange.style.clipPath = `circle(${lerp(R, 6, k).toFixed(1)}px at ${dx.toFixed(1)}px ${dy.toFixed(1)}px)`;
    }
    const dark = k > 0.55;
    this.el.dataset.theme = dark ? 'dark' : 'orange';
    this.el.dataset.shot = dark ? '04' : '03';
    this.el.dataset.chapter = dark ? '4' : '3';
    const ak = seg(p, 0.92, 1);
    this.after.sig.style.opacity = seg(p, 0.9, 0.95).toFixed(3);
    if (ak > 0.05 && !this.after.shown) {
      this.after.shown = true;
      if (!app.reduced) {
        maskIn(this.after.h2);
        gsap.to(this.after.fades, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.1, delay: 0.2, ease: 'expo.out' });
      }
    } else if (ak <= 0 && this.after.shown) {
      this.after.shown = false;
      if (!app.reduced) {
        maskOut(this.after.h2);
        gsap.to(this.after.fades, { autoAlpha: 0, y: 20, duration: 0.3 });
      }
    }
    if (app.current === 's03') {
      app.chrome.setTracker(p < 0.82 ? 'TX 7f3a…c21e · wird signiert' : p < 0.92 ? 'TX 7f3a…c21e · signiert ✓' : 'SIGNAL ▸ bereit für Broadcast');
    }
  }

  resize() {}
}
