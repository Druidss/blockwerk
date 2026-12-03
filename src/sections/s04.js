import { Shot3D } from './base.js';
import { createNetwork } from '../three/network.js';
import { mixCam } from '../three/stage.js';
import { Leaders } from '../lib/leaders.js';
import { seg, E, lerp, pad, clamp } from '../lib/util.js';
import { buildFlip, lockWidths, hideChars, glyphFlip, scramble } from '../lib/text.js';

const { ScrollTrigger } = window;
const CAM_W = { pos: [-3, 9, 40], tgt: [-2.5, -1.2, 0], fov: 42, at: [700, 350], zoom: 0.9 };
const PEERS = [['node-a1  84.112.x.x  38ms', ''], ['node-b7  51.4.x.x    52ms', ''], ['node-04  95.217.x.x  61ms ◉', 'or'], ['node-c9  18.9.x.x    —', 'dim']];
const SHOW = { origin: 0.04, first: 0.16, front: 0.32, focus: 0.7 };

export class S04 extends Shot3D {
  constructor(app) {
    super(app, 's04', { pin: '260%', dash: [0.5, 0.6] });
    this.net = createNetwork(this.stage.kit);
    this.stage.scene.add(this.net.root);
    const L = this.net.layout;
    this.byHop = [];
    L.hop.forEach((h, i) => (this.byHop[h] = this.byHop[h] || []).push(i));
    const F = this.net.focusPos;
    this.CAM_F = { pos: [F.x + 5, F.y + 8, F.z + 24], tgt: [F.x, F.y, F.z], fov: 36, at: [700, 360], zoom: 1 };
    this.firstNode = this.byHop[1][0];

    const q = (s) => this.el.querySelector(s);
    this.lead = new Leaders(q('.leaders'));
    this.callouts = [...this.el.querySelectorAll('.callout')].map((el) => ({ el, a: el.dataset.a, it: this.lead.add(el, { cls: el.classList.contains('callout--or') ? 'or' : '' }), b: el.querySelector('b'), text: el.querySelector('b').textContent }));
    this.checks = [...this.el.querySelectorAll('.ck')];
    this.hopV = q('.hop-v');
    this.hopR = q('.hop-r');
    this.hopT = q('.hop-t');
    this.el.querySelector('.hop-n em').textContent = '/ ' + pad(L.maxHop, 2);
    this.peers = q('.peers');
    this.plist = q('.p-list');
    this.prow = PEERS.map(([t, c]) => {
      const s = document.createElement('span');
      s.className = c;
      s.dataset.final = t;
      this.plist.appendChild(s);
      return s;
    });
    this.wipe = q('.wipe');
    this.txt = q('.txt');
    this.flips = [...this.el.querySelectorAll('.flip')].map(buildFlip);
    this.flips.forEach(lockWidths);
    if (!app.reduced) this.flips.forEach(hideChars);
    this.shown = false;
    ScrollTrigger.create({ trigger: this.el, start: 'top 35%', onEnter: () => this.reveal(true), onLeaveBack: () => this.reveal(false) });
  }

  reveal(on) {
    if (this.app.reduced || on === this.shown) return;
    this.shown = on;
    if (on) this.flips.forEach((c, i) => glyphFlip(c, { delay: 0.1 + i * 0.18, stagger: 0.035 }));
    else this.flips.forEach(hideChars);
  }

  anchorOf(a, level) {
    const P = this.net.pts, L = this.net.layout;
    if (a === 'origin') return P[L.origin];
    if (a === 'first') return P[this.firstNode];
    if (a === 'focus') return P[L.focus];
    const h = clamp(Math.floor(level), 1, L.maxHop);
    const list = this.byHop[h] || this.byHop[1];
    return P[list.reduce((b, i) => (P[i].x > P[b].x ? i : b), list[0])];
  }

  tick(t) {
    const app = this.app, st = this.stage, L = this.net.layout;
    const p = this.p;
    st.measure();
    const level = lerp(-0.3, L.maxHop + 0.2, seg(p, 0.05, 0.84));
    const reached = this.net.update(level, t);
    const dolly = E.inOutCubic(seg(p, 0.68, 0.92));
    const cam = mixCam(CAM_W, this.CAM_F, dolly);
    const [px, py] = this.parallax(1.6 * (1 - dolly * 0.6));
    cam.pos = [cam.pos[0] + px, cam.pos[1] + py, cam.pos[2]];
    st.frame(cam);
    if (!st.visible) return this.clearHover();
    st.render();

    for (const c of this.callouts) {
      const k = seg(p, SHOW[c.a], SHOW[c.a] + 0.05);
      c.el.style.opacity = k.toFixed(3);
      scramble(c.b, c.text, k);
      const o = this.project(this.anchorOf(c.a, level));
      this.lead.draw(c.it, o.ax, o.ay, k);
    }
    this.checks.forEach((c, i) => c.classList.toggle('on', p > 0.19 + i * 0.03));
    const hop = clamp(Math.floor(level), 0, L.maxHop);
    this.hopV.textContent = pad(hop, 2);
    this.hopR.textContent = pad(Math.max(1, reached), 2);
    this.hopT.textContent = Math.max(0, level * 0.7).toFixed(1).replace('.', ',');
    this.peers.style.opacity = seg(p, 0.3, 0.36).toFixed(3);
    this.prow.forEach((r, i) => scramble(r, r.dataset.final, seg(p, 0.34 + i * 0.08, 0.4 + i * 0.08)));
    this.txt.style.opacity = seg(p, 0.08, 0.16).toFixed(3);

    // paper wipe out of Knoten 04 → S05 (the camera has followed this node into its mempool)
    const wk = E.inOutCubic(seg(p, 0.9, 1));
    if (wk <= 0) this.wipe.style.visibility = 'hidden';
    else {
      const o = this.project(this.net.focusPos);
      const r = st.rect;
      const cx = o.x - r.left, cy = o.y - r.top;
      const R = Math.hypot(Math.max(cx, r.width - cx), Math.max(cy, r.height - cy)) + 4;
      this.wipe.style.visibility = 'visible';
      this.wipe.style.clipPath = `circle(${(R * wk).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
    }
    const light = wk > 0.55;
    this.el.dataset.theme = light ? 'light' : 'dark';
    this.el.dataset.shot = light ? '05' : '04';
    this.el.dataset.chapter = light ? '5' : '4';

    this.pick(this.net.picks, (o) => {
      const i = o.userData.node;
      return `NODE-${pad(i, 2)} · HOP ${pad(L.hop[i], 2)}${L.hop[i] <= level ? ' · WEITERGELEITET' : ''}`;
    });
    if (app.current === 's04') app.chrome.setTracker(`TX 7f3a…c21e · Hop ${pad(hop, 2)} · ${pad(Math.max(1, reached), 2)}/60`);
  }

  resize() {
    super.resize();
    this.lead.remeasure();
  }
}
