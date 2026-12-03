import { Shot3D } from './base.js';
import { createBlock } from '../three/block.js';
import { mixCam } from '../three/stage.js';
import { Leaders } from '../lib/leaders.js';
import { seg, E, lerp, pad, rad } from '../lib/util.js';
import { buildFlip, lockWidths, hideChars, glyphFlip, scramble } from '../lib/text.js';

const { ScrollTrigger } = window;
const CAM_A = { pos: [15, 12, 18], tgt: [0, 0.2, 0], fov: 32, at: [420, 480], zoom: 0.86 };
const CAM_B = { pos: [20, 15, 25], tgt: [0.9, 4.6, 0], fov: 38, at: [420, 460], zoom: 0.9 };
const SHOW = { merkle: 0.44, tx: 0.5 };

export class S06 extends Shot3D {
  constructor(app) {
    super(app, 's06', { pin: '260%', dash: [0.3, 0.25] });
    this.blk = createBlock(this.stage.kit);
    this.stage.scene.add(this.blk.root);
    const q = (s) => this.el.querySelector(s);
    this.lead = new Leaders(q('.leaders'));
    this.callouts = [...this.el.querySelectorAll('.callout')].map((el) => ({ el, a: el.dataset.a, it: this.lead.add(el, { cls: 'or' }), b: el.querySelector('b'), text: el.querySelector('b').textContent }));
    this.table = q('.htable');
    this.tIt = this.lead.add(this.table, { cls: 'dash' });
    this.rows = [...this.el.querySelectorAll('.ht-row span')].map((s) => ({ s, f: s.dataset.final }));
    this.mrow = q('.ht-or');
    this.conf = q('.conf1');
    this.txt = q('.txt');
    this.byte = q('.byte');
    this.needle = q('.o-needle');
    this.oV = q('.o-v');
    const ticks = q('.o-ticks');
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12, r2 = i % 6 ? 46 : 42;
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', 60 + 50 * Math.cos(a));
      l.setAttribute('y1', 60 + 50 * Math.sin(a));
      l.setAttribute('x2', 60 + r2 * Math.cos(a));
      l.setAttribute('y2', 60 + r2 * Math.sin(a));
      ticks.appendChild(l);
    }
    this.flips = [...this.el.querySelectorAll('.flip')].map(buildFlip);
    this.flips.forEach(lockWidths);
    if (!app.reduced) this.flips.forEach(hideChars);
    this.shown = false;
    ScrollTrigger.create({ trigger: this.el, start: 'top 55%', onEnter: () => this.reveal(true), onLeaveBack: () => this.reveal(false) });
  }

  reveal(on) {
    if (this.app.reduced || on === this.shown) return;
    this.shown = on;
    if (on) this.flips.forEach((c, i) => glyphFlip(c, { delay: 0.1 + i * 0.16, stagger: 0.04 }));
    else this.flips.forEach(hideChars);
  }

  tick(t) {
    const app = this.app, st = this.stage, p = this.p;
    st.measure();
    const build = seg(p, 0, 0.14);
    const ex = E.inOutQuart(seg(p, 0.15, 0.55));
    const m = seg(p, 0.42, 0.62);
    this.blk.update({ build, ex, m, t });
    const orbit = lerp(-18, 52, E.inOutSine(seg(p, 0.12, 0.82)));
    const cam = mixCam(CAM_A, CAM_B, ex);
    const [tx, , tz] = cam.tgt;
    const dx = cam.pos[0] - tx, dz = cam.pos[2] - tz, c = Math.cos(rad(orbit)), s = Math.sin(rad(orbit));
    const [px, py] = this.parallax(1.2);
    cam.pos = [tx + dx * c - dz * s + px, cam.pos[1] + py, tz + dx * s + dz * c];
    st.frame(cam);
    if (!st.visible) return this.clearHover();
    st.render();

    for (const co of this.callouts) {
      const k = seg(p, SHOW[co.a], SHOW[co.a] + 0.05);
      co.el.style.opacity = k.toFixed(3);
      scramble(co.b, co.text, k);
      const o = this.project(this.blk.anchor(co.a, this.v));
      this.lead.draw(co.it, o.ax, o.ay, k);
    }
    const kt = seg(p, 0.56, 0.62);
    this.table.style.opacity = kt.toFixed(3);
    this.rows.forEach((r, i) => scramble(r.s, r.f, seg(p, 0.58 + i * 0.025, 0.64 + i * 0.025)));
    this.mrow.classList.toggle('on', m >= 1 && p > 0.64);
    const oh = this.project(this.blk.anchor('header', this.v));
    this.lead.draw(this.tIt, oh.ax, oh.ay, seg(p, 0.6, 0.68));
    const kc = seg(p, 0.8, 0.86);
    this.conf.style.opacity = kc.toFixed(3);
    this.conf.style.transform = `translate3d(0,${((1 - kc) * 30).toFixed(1)}px,0)`;
    this.conf.classList.toggle('on', p > 0.88);
    this.txt.style.opacity = seg(p, 0.04, 0.12).toFixed(3);
    this.needle.style.transform = `rotate(${orbit.toFixed(1)}deg)`;
    this.oV.textContent = (orbit < 0 ? '−' : '') + pad(Math.abs(Math.round(orbit)), 3) + '°';
    this.byte.style.transform = `translate3d(${(-p * 260).toFixed(1)}px,0,0)`;

    this.pick(this.blk.picks, (o) => this.blk.labels[o.userData.part]);
    if (app.current === 's06') app.chrome.setTracker(p > 0.86 ? 'TX 7f3a…c21e · #840.001 · 1 Best. ✓' : 'TX 7f3a…c21e · Prüfung in #840.001');
  }

  resize() {
    super.resize();
    this.lead.remeasure();
  }
}
