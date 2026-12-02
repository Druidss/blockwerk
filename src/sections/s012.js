import { THREE } from '../three/kit.js';
import { Stage, mixCam } from '../three/stage.js';
import { createGPU } from '../three/gpu.js';
import { seg, E, lerp, pad, dots, randHex, clamp } from '../lib/util.js';
import { scramble, maskSet, maskIn, maskOut } from '../lib/text.js';

const { gsap, ScrollTrigger } = window;
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};

// A: card standing (product shot) → B: lying flat, seen from above (keyframe camera of gpu_*.png)
const CAM_A = { pos: [22, 9, 33], tgt: [0.5, -0.4, 0], fov: 30, roll: -7, at: [1000, 470], zoom: 0.9 };
const CAM_B = { pos: [17, 26, 42], tgt: [0.6, 0, 0.6], fov: 40, roll: -4, at: [990, 452], zoom: 0.95 };
const STEP_T = [0.25, 0.4, 0.6, 0.8, 0.94];

export class S012 {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('s012');
    this.stage = new Stage(document.getElementById('gl-gpu'), { dash: [0.22, 0.16] });
    this.gpu = createGPU(this.stage.kit);
    this.stage.scene.add(this.gpu.root);
    this.svg = this.el.querySelector('.leaders');
    this.callouts = [...this.el.querySelectorAll('.callout')].map((el) => {
      const or = el.classList.contains('callout--or') ? 'or' : '';
      const b = el.querySelector('b');
      const path = svgEl('path', { class: or });
      const ring = svgEl('circle', { r: 0, class: or });
      const dot = svgEl('circle', { r: 0, class: 'fill ' + or });
      this.svg.append(path, ring, dot);
      return { el, b, text: b.textContent, part: el.dataset.part, at: +el.dataset.at, x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight, path, ring, dot };
    });
    this.dieLead = svgEl('path', { class: 'dash' });
    this.svg.append(this.dieLead);
    this.steps = [...this.el.querySelectorAll('.st')].map((s) => ({ el: s, k: s.querySelector('.st-k'), base: s.querySelector('.st-k').textContent, state: '' }));
    this.stFill = this.el.querySelector('.st-fill');
    this.tries = this.el.querySelector('.tries');
    this.segs = [...this.el.querySelectorAll('.scrub i')];
    this.scrubPct = this.el.querySelector('.scrub-pct');
    this.raten = this.el.querySelector('.raten');
    this.hs = this.el.querySelector('.hashstream');
    this.hsLines = Array.from({ length: 6 }, () => {
      const d = document.createElement('div');
      d.textContent = `${randHex(4)} ${randHex(4)} ${randHex(4)} ${randHex(4)}`;
      this.hs.appendChild(d);
      return d;
    });
    this.hsAcc = 0;
    this.hsN = 0;
    this.fan = 0;
    this.mx = 0;
    this.my = 0;
    this.v = new THREE.Vector3();
    this.o = {};
    this.dieS = { x: window.innerWidth * 0.7, y: window.innerHeight * 1.5 };

    this.st = ScrollTrigger.create({ trigger: this.el, start: 'top top', end: '+=300%', pin: true, anticipatePin: 1 });
    this.heads = [this.el.querySelector('.h2'), this.el.querySelector('.sub')];
    this.txt = this.el.querySelector('.txt');
    if (!app.reduced) {
      this.heads.forEach((h) => maskSet(h));
      gsap.set(this.txt, { autoAlpha: 0, y: 24 });
    }
    ScrollTrigger.create({ trigger: this.el, start: 'top 62%', onEnter: () => this.reveal(true), onLeaveBack: () => this.reveal(false) });

    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2(9, 9);
    this.hover = '';
    this.el.addEventListener('pointermove', (e) => {
      const r = this.stage.rect;
      this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    });
    this.el.addEventListener('pointerleave', () => this.ndc.set(9, 9));
  }

  reveal(on) {
    if (this.app.reduced) return;
    if (on) {
      this.heads.forEach((h, i) => maskIn(h, { delay: i * 0.12 }));
      gsap.to(this.txt, { autoAlpha: 1, y: 0, duration: 0.8, delay: 0.3, ease: 'expo.out' });
    } else {
      this.heads.forEach((h) => maskOut(h));
      gsap.to(this.txt, { autoAlpha: 0, y: 24, duration: 0.3 });
    }
  }

  tick(t, dt) {
    const app = this.app;
    const st = this.stage;
    const p = (this.p = this.st.progress);
    st.measure();
    const flat = E.inOutQuart(seg(p, 0.02, 0.2));
    const ex = E.inOutQuart(seg(p, 0.16, 0.66));
    const chip = E.inOutQuart(seg(p, 0.8, 0.94));
    this.fan += dt * (1.6 + 7 * ex + Math.min(Math.abs(app.vel) * 0.006, 10));
    this.gpu.setState({ flat, explode: ex, chip, fan: this.fan });

    const ptr = app.chrome.pointer();
    this.mx += (clamp((ptr.x / window.innerWidth) * 2 - 1, -1, 1) - this.mx) * 0.05;
    this.my += (clamp((ptr.y / window.innerHeight) * 2 - 1, -1, 1) - this.my) * 0.05;
    const cam = mixCam(CAM_A, CAM_B, flat);
    cam.pos = [cam.pos[0] + this.mx * 1.6, cam.pos[1] - this.my * 1.2, cam.pos[2]];
    st.frame(cam);
    st.project(this.gpu.anchorWorld('die', this.v), this.o);
    this.dieS = { x: this.o.x, y: this.o.y, ax: this.o.ax, ay: this.o.ay };
    if (!st.visible) {
      if (this.hover) this.setHover('');
      return;
    }
    st.render();
    this.overlays(p, chip, dt);
    this.raycast();
    if (app.current === 's012') app.chrome.setTracker(p > 0.94 ? 'TRACKER ▸ Münze geprägt ✓ · +3,125 BTC' : 'TRACKER ▸ Münze wird geprägt …');
  }

  overlays(p, chip, dt) {
    const g = this.gpu, st = this.stage, v = this.v, o = this.o;
    for (const c of this.callouts) {
      const k = seg(p, c.at, c.at + 0.06);
      const kl = seg(p, c.at - 0.03, c.at + 0.03);
      c.el.style.opacity = k > 0 ? Math.min(1, k * 3).toFixed(3) : '0';
      c.el.style.pointerEvents = k > 0.5 ? 'auto' : 'none';
      scramble(c.b, c.text, k);
      c.el.classList.toggle('hot', this.hover === c.part);
      if (kl <= 0) {
        c.path.setAttribute('d', '');
        c.ring.setAttribute('r', 0);
        c.dot.setAttribute('r', 0);
        continue;
      }
      st.project(g.anchorWorld(c.part, v), o);
      const bx = o.ax < c.x ? c.x : o.ax > c.x + c.w ? c.x + c.w : c.x + 12;
      const by = o.ay < c.y ? c.y : o.ay > c.y + c.h ? c.y + c.h : c.y + c.h / 2;
      c.path.setAttribute('d', `M${o.ax.toFixed(1)} ${o.ay.toFixed(1)} L${lerp(o.ax, bx, kl).toFixed(1)} ${lerp(o.ay, by, kl).toFixed(1)}`);
      for (const [el, r] of [[c.ring, 4.5 * kl], [c.dot, 1.8 * kl]]) {
        el.setAttribute('cx', o.ax.toFixed(1));
        el.setAttribute('cy', o.ay.toFixed(1));
        el.setAttribute('r', r.toFixed(2));
      }
    }
    if (chip > 0.02) {
      st.project(g.anchorWorld('socket', v), o);
      const sx = o.ax, sy = o.ay;
      this.dieLead.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)} L${lerp(sx, this.dieS.ax, chip).toFixed(1)} ${lerp(sy, this.dieS.ay, chip).toFixed(1)}`);
    } else this.dieLead.setAttribute('d', '');

    // hash stream rising from the die
    const hk = seg(p, 0.24, 0.3);
    this.hs.style.opacity = hk.toFixed(3);
    this.hs.style.transform = `translate3d(${(this.dieS.ax - 46).toFixed(1)}px,${(this.dieS.ay - 176).toFixed(1)}px,0)`;
    this.hsAcc += dt;
    if (hk > 0 && this.hsAcc > 0.11) {
      this.hsAcc = 0;
      this.hsN++;
      for (let i = 0; i < this.hsLines.length - 1; i++) {
        this.hsLines[i].textContent = this.hsLines[i + 1].textContent;
        this.hsLines[i].className = this.hsLines[i + 1].className;
      }
      const last = this.hsLines[this.hsLines.length - 1];
      const hit = p > 0.94 || this.hsN % 17 === 0;
      last.textContent = `${hit ? '0000' : randHex(4)} ${randHex(4)} ${randHex(4)} ${randHex(4)}`;
      last.className = hit ? 'hit' : '';
      this.hsLines.forEach((l, i) => (l.style.opacity = l.className ? 1 : (0.2 + (i / this.hsLines.length) * 0.65).toFixed(2)));
    }

    this.stFill.style.transform = `scaleY(${seg(p, 0.25, 0.95).toFixed(4)})`;
    this.steps.forEach((s, i) => {
      const state = p >= STEP_T[i + 1] ? 'done' : p >= STEP_T[i] ? 'active' : 'todo';
      if (state === s.state) return;
      s.state = state;
      s.el.className = 'st ' + state;
      s.k.textContent = s.base + (state === 'done' ? (i === 3 ? '   ✓ TREFFER' : '   ✓') : state === 'active' ? '   → LÄUFT' : '');
    });
    this.tries.textContent = dots(pad(4800000 + Math.floor(p * 29104), 8));
    const lit = Math.round(p * 8);
    this.segs.forEach((s, i) => s.classList.toggle('on', i < lit));
    this.scrubPct.textContent = pad(Math.round(p * 100), 3) + '%';
    this.raten.style.transform = `translate3d(${(-p * 320).toFixed(1)}px,0,0)`;
  }

  setHover(part) {
    this.hover = part;
    this.app.chrome.label3d = part ? this.gpu.labels[part] : '';
  }

  raycast() {
    if (Math.abs(this.ndc.x) > 1 || Math.abs(this.ndc.y) > 1) {
      if (this.hover) this.setHover('');
      return;
    }
    this.ray.setFromCamera(this.ndc, this.stage.camera);
    const hit = this.ray.intersectObjects(this.gpu.picks, false)[0];
    const part = hit ? hit.object.userData.part : '';
    if (part !== this.hover) this.setHover(part);
  }

  resize() {
    this.stage.resize();
    this.callouts.forEach((c) => {
      c.w = c.el.offsetWidth;
      c.h = c.el.offsetHeight;
    });
  }
}
