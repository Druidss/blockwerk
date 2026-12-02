import { buildFlip, lockWidths, hideChars, settleChars, glyphFlip, decode, maskSet, maskIn, Marquee } from '../lib/text.js';
import { SplitFlap } from '../lib/splitflap.js';
import { pad, randHex, inView } from '../lib/util.js';

const { gsap, ScrollTrigger } = window;

export class S01 {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('s01');
    this.flips = [...this.el.querySelectorAll('.flip')].map(buildFlip);
    this.flips.forEach(lockWidths);
    this.slot = document.getElementById('coin-slot');
    this.flap = new SplitFlap(document.getElementById('nonce'), 8, 6);
    this.nonce = 4829000;
    this.flap.set(pad(this.nonce, 8), false);
    this.mq = new Marquee(this.el.querySelector('.mq-hash'), { speed: 26 });
    this.rows = [...this.el.querySelectorAll('.t-row.rej .t-h')];
    this.hit = this.el.querySelector('.t-row.hit');
    this.hitH = this.hit.querySelector('.t-h');
    this.pct = this.el.querySelector('.pct');
    this.fadeEls = this.el.querySelectorAll('.hud, .code, .intro .kick, .intro .hint, .term, .lbl, .flaps, .tele, .scroll-hint, .band');
    this.acc = 0;
    this.tAcc = 0;
    this.cycle = 0;

    if (!app.reduced) {
      this.flips.forEach(hideChars);
      maskSet(this.el.querySelector('.intro'));
      gsap.set(this.fadeEls, { autoAlpha: 0 });
    }

    // exit progress (0 → 1 while the hero scrolls away) — drives the shared-element coin flight
    this.st = ScrollTrigger.create({ trigger: this.el, start: 'top top', end: 'bottom top' });
    const outs = this.el.querySelectorAll('.x-out');
    gsap.timeline({ scrollTrigger: { trigger: this.el, start: 'top top', end: 'bottom top', scrub: true } })
      .to(outs, { y: (i) => -(90 + i * 26), opacity: 0, ease: 'power1.in', stagger: 0.03 }, 0);
  }

  intro() {
    if (this.app.reduced) {
      this.flips.forEach(settleChars);
      return;
    }
    const tl = gsap.timeline();
    this.flips.forEach((chars, i) => tl.add(glyphFlip(chars, { stagger: 0.035 }), 0.05 + i * 0.11));
    tl.to(this.fadeEls, { autoAlpha: 1, duration: 0.7, stagger: 0.04, ease: 'power2.out' }, 0.35);
    tl.add(maskIn(this.el.querySelector('.intro'), { stagger: 0.06 }), 0.55);
    tl.call(() => this.app.coin.popIn(), null, 0.45);
  }

  flash(big = false) {
    decode(this.hitH, '0000 ' + randHex(15), { duration: 0.4 });
    this.hit.classList.add('flash');
    clearTimeout(this._ft);
    this._ft = setTimeout(() => this.hit.classList.remove('flash'), big ? 520 : 260);
  }

  termStep() {
    this.rows[0].textContent = this.rows[1].textContent;
    this.rows[1].textContent = this.rows[2].textContent;
    decode(this.rows[2], randHex(4) + ' ' + randHex(15), { duration: 0.32 });
    if (this.cycle % 7 === 0) {
      this.flash();
      this.app.coin.hop();
    }
  }

  tick(t, dt) {
    const app = this.app;
    if (!inView(this.el)) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    this.pct.textContent = pad(Math.round(max > 0 ? (app.scroll / max) * 100 : 0), 3) + '%';
    if (app.current === 's01') app.chrome.setTracker('TX ———— · existiert noch nicht', false);
    if (app.reduced) return;
    this.mq.tick(dt, app.vel);
    this.acc += dt;
    if (this.acc > 0.08) {
      this.nonce += Math.floor(this.acc / 0.08);
      this.acc %= 0.08;
      this.flap.set(pad(this.nonce % 1e8, 8));
    }
    this.tAcc += dt;
    if (this.tAcc > 0.62) {
      this.tAcc = 0;
      this.cycle++;
      this.termStep();
    }
  }

  resize() {
    this.mq.measure();
  }
}
