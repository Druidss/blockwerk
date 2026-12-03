import { Shot3D } from './base.js';
import { createMempool, FEES } from '../three/mempool.js';
import { Leaders } from '../lib/leaders.js';
import { seg, E, pad, clamp } from '../lib/util.js';
import { buildFlip, lockWidths, hideChars, glyphFlip } from '../lib/text.js';
import { art } from '../lib/artboard.js';

const { ScrollTrigger } = window;
const CAM = { pos: [10, 14, 26], tgt: [0, 2.6, 0], fov: 36, at: [880, 560], zoom: 0.98 };
const TX = ['3e1f…a2 · 2,1 sat/vB', 'a90c…77 · 14 sat/vB', '51d2…0c · 6 sat/vB', null, 'c08b…e1 · 22 sat/vB', '9d44…b3 · 1,0 sat/vB', '2a7e…19 · 48 sat/vB', 'f3c1…5d · 9 sat/vB'];

export class S05 extends Shot3D {
  constructor(app) {
    super(app, 's05', { pin: '200%', dash: [0.16, 0.12] });
    this.mp = createMempool(this.stage.kit);
    this.stage.scene.add(this.mp.root);
    const q = (s) => this.el.querySelector(s);
    this.lead = new Leaders(q('.leaders'));
    this.cOurs = q('.callout[data-a="ours"]');
    this.cCand = q('.callout[data-a="cand"]');
    this.iOurs = this.lead.add(this.cOurs);
    this.iCand = this.lead.add(this.cCand);
    this.pos = this.cOurs.querySelector('.pos');
    this.tV = q('.t-v');
    this.tN = q('.t-n');
    this.tNext = q('.t-next');
    this.txt = q('.txt');
    this.ticks = FEES.map((f) => {
      const s = document.createElement('span');
      s.textContent = f;
      q('.ticks').appendChild(s);
      return s;
    });
    // ticker: the same run twice so the loop is seamless
    const run = TX.map((t) => (t ? `+ ${t}` : '<b>▸ 7f3a…c21e · 3,5 sat/vB  DEINE</b>')).join('      ') + '      ';
    this.tick$ = q('.ticker .mq-track');
    [...this.tick$.children].forEach((s) => (s.innerHTML = run));
    this.tx = 0;
    this.wait = 7 * 60 + 42;
    this.flips = [...this.el.querySelectorAll('.flip')].map(buildFlip);
    this.flips.forEach(lockWidths);
    if (!app.reduced) this.flips.forEach(hideChars);
    this.shown = false;
    ScrollTrigger.create({ trigger: this.el, start: 'top 55%', onEnter: () => this.reveal(true), onLeaveBack: () => this.reveal(false) });
  }

  reveal(on) {
    if (this.app.reduced || on === this.shown) return;
    this.shown = on;
    if (on) this.flips.forEach((c) => glyphFlip(c, { delay: 0.15, stagger: 0.04 }));
    else this.flips.forEach(hideChars);
  }

  tick(t, dt) {
    const app = this.app, st = this.stage, p = this.p;
    st.measure();
    if (!st.visible) return;
    const pick = seg(p, 0.48, 0.86);
    const rise = E.inCubic(seg(p, 0.86, 1));
    this.mp.update(pick, rise, t);
    const [px, py] = this.parallax(1.2);
    st.frame({ ...CAM, pos: [CAM.pos[0] + px, CAM.pos[1] + py, CAM.pos[2]], tgt: [0, 2.6 + rise * 6, 0] });
    st.render();

    // waiting clock: runs in real time while the TX sits in the pool, freezes once it is picked
    if (pick <= 0) this.wait += dt;
    const w = Math.floor(this.wait);
    this.tV.textContent = `${pad(Math.floor(w / 60) % 100, 2)}:${pad(w % 60, 2)}`;
    const nx = 600 - ((w + 138) % 600);
    if (pick > 0.6) this.tNext.innerHTML = 'AUSGEWÄHLT&nbsp; ✓&nbsp; KANDIDATEN-BLOCK';
    else this.tNext.innerHTML = `NÄCHSTER BLOCK&nbsp; ≈ <i class="t-n">${pad(Math.floor(nx / 60), 2)}:${pad(nx % 60, 2)}</i>`;
    this.pos.textContent = pick > 0.6 ? 'im Kandidaten-Block ✓' : `Position ${(2341 - Math.floor(seg(p, 0.1, 0.48) * 2290)).toLocaleString('de-DE')} von 48.992`;
    this.txt.style.opacity = seg(p, 0.04, 0.12).toFixed(3);

    // callouts follow their 3D anchors
    const o = this.project(this.mp.ours.getWorldPosition(this.v));
    const ko = seg(p, 0.08, 0.14) * (1 - seg(p, 0.92, 0.97));
    this.cOurs.style.opacity = ko.toFixed(3);
    this.lead.move(this.iOurs, clamp(o.ax + 90, 0, 1440 - this.iOurs.w - 20), clamp(o.ay - 150, 120, 760));
    this.lead.draw(this.iOurs, o.ax, o.ay, ko);
    const c = this.project(this.mp.cand.getWorldPosition(this.v));
    const kc = seg(p, 0.5, 0.56) * (1 - seg(p, 0.9, 0.95));
    this.cCand.style.opacity = kc.toFixed(3);
    this.lead.move(this.iCand, clamp(c.ax + 230, 0, 1180), clamp(c.ay - 120, 110, 700));
    this.lead.draw(this.iCand, c.ax + 150, c.ay - 40, kc);
    this.mp.ticks.forEach((tp, i) => {
      const a = this.project(this.mp.root.localToWorld(this.v.copy(tp)));
      this.ticks[i].style.transform = `translate3d(${a.ax.toFixed(1)}px,${(a.ay + 6).toFixed(1)}px,0) translate(-50%,0)`;
    });

    // ticker: velocity-coupled marquee (real px, it lives outside the artboard)
    const first = this.tick$.children[0];
    const len = first.getBoundingClientRect().width;
    this.tx -= (40 + Math.min(Math.abs(app.vel) * 0.5, 600)) * dt * art.s;
    if (this.tx <= -len) this.tx += len;
    this.tick$.style.transform = `translate3d(${this.tx.toFixed(1)}px,0,0)`;
    if (app.current === 's05') app.chrome.setTracker(pick > 0.6 ? 'TX 7f3a…c21e · im Kandidaten-Block' : 'TX 7f3a…c21e · im Mempool · wartet');
  }

  resize() {
    super.resize();
    this.lead.remeasure();
  }
}
