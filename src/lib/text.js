import { art } from './artboard.js';

const { gsap } = window;
export const POOL = '0123456789abcdef#%&*+=<>/\\';
const rc = () => POOL[(Math.random() * POOL.length) | 0];

/* ---------- T1 · Glyph-Flip (Lando-style font swapping, geek version) ---------- */
export function buildFlip(el) {
  const text = el.dataset.text ?? el.textContent;
  const list = (k) => new Set((el.dataset[k] || '').split(',').filter((s) => s !== '').map(Number));
  const dot = list('dot');
  const or = list('or');
  el.textContent = '';
  el.setAttribute('aria-label', text);
  const chars = [...text].map((ch, i) => {
    const s = document.createElement('span');
    const sp = ch === ' ';
    s.className = 'ch' + (dot.has(i) ? ' dot' : '') + (or.has(i) ? ' or' : '') + (sp ? ' sp' : '');
    s.textContent = sp ? '\u00a0' : ch;
    s.dataset.ch = s.textContent;
    s.setAttribute('aria-hidden', 'true');
    el.appendChild(s);
    return s;
  });
  el._chars = chars;
  return chars;
}

// fix each glyph box to its final width so swapping fonts never reflows the line
export function lockWidths(chars) {
  chars.forEach((c) => (c.style.width = ''));
  const ws = chars.map((c) => c.getBoundingClientRect().width / art.s);
  chars.forEach((c, i) => (c.style.width = ws[i].toFixed(2) + 'px'));
}

export function hideChars(chars) {
  chars.forEach((c) => c.classList.contains('sp') || c.classList.add('pre'));
}

export function settleChars(chars) {
  chars.forEach((c) => {
    c.classList.remove('pre');
    delete c.dataset.g;
    c.textContent = c.dataset.ch;
  });
}

export function glyphFlip(chars, { delay = 0, stagger = 0.03, min = 3, max = 6, step = 0.06 } = {}) {
  const tl = gsap.timeline({ delay });
  chars.forEach((c, i) => {
    if (c.classList.contains('sp')) return;
    const fin = c.dataset.ch;
    const isDot = c.classList.contains('dot');
    const n = min + ((Math.random() * (max - min + 1)) | 0);
    const t0 = i * stagger;
    for (let k = 0; k < n; k++) {
      tl.call(() => {
        c.classList.remove('pre');
        const r = Math.random();
        const g = r < 0.4 ? (isDot ? 'sg' : 'doto') : r < 0.74 ? 'mono' : 'hex';
        c.dataset.g = g;
        c.textContent = g === 'hex' ? rc() : fin;
      }, null, t0 + k * step);
    }
    tl.call(() => {
      delete c.dataset.g;
      c.textContent = fin;
      c.classList.remove('pre');
    }, null, t0 + n * step);
  });
  return tl;
}

/* ---------- T3 · Scramble-Decode ---------- */
export function scramble(el, final, ratio, tail = 6) {
  let s;
  if (ratio >= 1) s = final;
  else if (ratio <= 0) s = '';
  else {
    const n = final.length;
    const k = Math.floor(ratio * n);
    s = final.slice(0, k);
    const t = Math.min(n - k, tail);
    for (let i = 0; i < t; i++) s += final[k + i] === ' ' ? ' ' : rc();
  }
  if (el.textContent !== s) el.textContent = s;
}

export function decode(el, final, { duration = 0.6, delay = 0 } = {}) {
  const o = { r: 0 };
  gsap.killTweensOf(el._dec || {});
  el._dec = o;
  return gsap.to(o, { r: 1, duration, delay, ease: 'none', onUpdate: () => scramble(el, final, o.r) });
}

/* ---------- T2 · Mask-Rise ---------- */
export function maskSet(root, hidden = true) {
  gsap.set(root.querySelectorAll('.ln-i'), hidden ? { yPercent: 115, skewY: 7 } : { yPercent: 0, skewY: 0 });
}
export function maskIn(root, { delay = 0, stagger = 0.08, duration = 0.9 } = {}) {
  return gsap.to(root.querySelectorAll('.ln-i'), { yPercent: 0, skewY: 0, duration, delay, stagger, ease: 'expo.out', overwrite: true });
}
export function maskOut(root) {
  return gsap.to(root.querySelectorAll('.ln-i'), { yPercent: 115, skewY: 7, duration: 0.35, ease: 'power2.in', overwrite: true });
}

/* ---------- T8 · Velocity-Marquee ---------- */
export class Marquee {
  constructor(el, { speed = 30 } = {}) {
    this.el = el;
    this.track = el.querySelector('.mq-track');
    this.speed = speed;
    this.pos = 0;
    this.dir = -1;
    this.measure();
  }
  measure() {
    const first = this.track.children[0];
    this.len = first ? first.getBoundingClientRect().width / art.s : 0;
    if (this.el.classList.contains('vmq')) this.len = first ? first.offsetWidth : 0;
  }
  tick(dt, vel) {
    if (!this.len) return;
    if (Math.abs(vel) > 40) this.dir = vel > 0 ? -1 : 1;
    const v = this.speed * (1 + Math.min(Math.abs(vel) * 0.004, 7));
    this.pos += this.dir * v * dt;
    if (this.pos <= -this.len) this.pos += this.len;
    if (this.pos > 0) this.pos -= this.len;
    this.track.style.transform = `translate3d(${this.pos.toFixed(2)}px,0,0)`;
  }
}
