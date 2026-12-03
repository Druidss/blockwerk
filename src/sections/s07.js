import { Shot3D } from './base.js';
import { createChain } from '../three/chain.js';
import { Leaders } from '../lib/leaders.js';
import { seg, E, lerp } from '../lib/util.js';
import { buildFlip, lockWidths, hideChars, glyphFlip } from '../lib/text.js';

const { ScrollTrigger } = window;
const CAM = { pos: [-9, 7.5, 15], tgt: [11, -0.5, 0], fov: 40, at: [700, 600], zoom: 0.58 };
const STOP_P = [0.02, 0.12, 0.4, 0.66, 0.95];

export class S07 extends Shot3D {
  constructor(app) {
    super(app, 's07', { pin: '260%', dash: [0.3, 0.25] });
    this.ch = createChain(this.stage.kit);
    this.stage.scene.add(this.ch.root);
    const q = (s) => this.el.querySelector(s);
    this.lead = new Leaders(q('.leaders'));
    this.badges = [...this.el.querySelectorAll('.badge')].map((el) => ({ el, it: this.lead.add(el, { cls: el.classList.contains('badge--or') ? 'or' : '' }) }));
    this.cfs = [...this.el.querySelectorAll('.cf')];
    this.stops = [...this.el.querySelectorAll('.cb')];
    this.stops.forEach((b, i) => b.addEventListener('click', () => this.goStop(i)));
    this.ctas = q('.ctas');
    this.txt = q('.txt');
    this.conf = 0;
    this.flips = [...this.el.querySelectorAll('.flip')].map(buildFlip);
    this.flips.forEach(lockWidths);
    if (!app.reduced) this.flips.forEach(hideChars);
    this.shown = false;
    ScrollTrigger.create({ trigger: this.el, start: 'top 55%', onEnter: () => this.reveal(true), onLeaveBack: () => this.reveal(false) });
  }

  reveal(on) {
    if (this.app.reduced || on === this.shown) return;
    this.shown = on;
    if (on) this.flips.forEach((c) => glyphFlip(c, { delay: 0.1, stagger: 0.03 }));
    else this.flips.forEach(hideChars);
  }

  goStop(i) {
    const y = this.st.start + STOP_P[i] * (this.st.end - this.st.start);
    if (this.app.lenis) this.app.lenis.scrollTo(y, { duration: 1.2 });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  }

  tick(t) {
    const app = this.app, st = this.stage, p = this.p;
    st.measure();
    if (!st.visible) return this.clearHover();
    const built = [1, 1, seg(p, 0.18, 0.38), seg(p, 0.44, 0.64), 0];
    const conf = 1 + (built[2] >= 1) + (built[3] >= 1);
    this.ch.update(built, t, conf);
    // truck along the chain while pulling back sideways, so the camera passes the blocks instead of diving in
    const cx = lerp(0, 8, E.inOutSine(seg(p, 0.04, 0.9)));
    const [px, py] = this.parallax(1.2);
    st.frame({ ...CAM, pos: [CAM.pos[0] + cx * 0.45 + px, CAM.pos[1] + py, CAM.pos[2] + cx * 0.95], tgt: [CAM.tgt[0] + cx, CAM.tgt[1], CAM.tgt[2]] });
    st.render();

    this.badges.forEach((b, i) => {
      const o = this.project(this.ch.top(i, this.v));
      const k = i < 2 ? seg(p, 0.02, 0.08) : i < 4 ? seg(built[i], 0.6, 1) : seg(p, 0.66, 0.72) * 0.6;
      b.el.style.opacity = k.toFixed(3);
      this.lead.move(b.it, o.ax - b.it.w / 2, o.ay - 96 - (i % 2) * 44);
      this.lead.draw(b.it, o.ax, o.ay, k > 0.05 ? 1 : 0);
    });
    if (conf !== this.conf) {
      this.conf = conf;
      this.cfs.forEach((c, i) => {
        c.classList.toggle('done', i < conf - 1);
        c.classList.toggle('on', i === conf - 1);
      });
    }
    this.stops.forEach((s, i) => {
      s.classList.toggle('done', built[i] >= 1 && i !== 1);
      s.classList.toggle('ours', i === 1);
    });
    this.ctas.style.opacity = seg(p, 0.78, 0.86).toFixed(3);
    this.ctas.style.pointerEvents = p > 0.8 ? 'auto' : 'none';
    this.txt.style.opacity = seg(p, 0.06, 0.14).toFixed(3);

    this.pick(this.ch.picks, (o) => {
      const i = o.userData.block;
      return `BLOCK ${this.ch.names[i]}${i === 1 ? ' · DEINE TX · ' + conf + ' BEST.' : i > 1 && built[i] >= 1 ? ' · +' + (i - 1) : ''}`;
    });
    if (app.current === 's07') app.chrome.setTracker(`TX 7f3a…c21e · ${conf} Bestätigung${conf > 1 ? 'en' : ''}${conf >= 3 ? ' ✓' : ''}`);
  }

  resize() {
    super.resize();
    this.lead.remeasure();
  }
}
