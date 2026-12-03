import { THREE } from '../three/kit.js';
import { Stage, mixCam } from '../three/stage.js';
import { createWallet } from '../three/wallet.js';
import { seg, E, lerp, clamp } from '../lib/util.js';
import { buildFlip, lockWidths, hideChars, glyphFlip, scramble, maskSet, maskIn, maskOut, Marquee } from '../lib/text.js';

const { gsap, ScrollTrigger } = window;

// keyframe cameras of wallet_closed.png / wallet_open.png
const CAM_C = { pos: [6, 15, 21], tgt: [0.5, 1.2, 0], fov: 34, at: [520, 540], zoom: 0.86 };
const CAM_O = { pos: [4, 17, 23], tgt: [0, 2.6, -0.6], fov: 38, at: [500, 500], zoom: 0.84 };

export class S02 {
  constructor(app) {
    this.app = app;
    this.el = document.getElementById('s02');
    this.stage = new Stage(document.getElementById('gl-wallet'), { dash: [0.16, 0.12] });
    this.wallet = createWallet(this.stage.kit);
    this.stage.scene.add(this.wallet.root);
    this.v = new THREE.Vector3();
    this.pocketS = { x: window.innerWidth * 0.35, y: window.innerHeight * 2 };
    this.cardS = { x: 0, y: 0 };
    this.mx = 0;
    this.my = 0;

    const q = (s) => this.el.querySelector(s);
    this.h2 = q('.h2');
    this.sch = buildFlip(q('.schluessel'));
    lockWidths(this.sch);
    this.schEl = q('.schluessel');
    this.schOn = false;
    this.muenzen = q('.muenzen');
    this.scrib = [...this.el.querySelectorAll('.scribble path')];
    this.hand = q('.hand');
    this.arrow = [...this.el.querySelectorAll('.hand-arrow path')];
    this.txt = q('.txt');
    this.insp = q('.insp');
    this.rows = [...this.el.querySelectorAll('.i-row .v')].map((v) => ({ v, f: v.dataset.final }));
    this.utxoRow = q('.i-row.or');
    this.absorb = q('.absorb');
    this.wipe = q('.wipe');
    this.vmq = new Marquee(q('.vmq'), { speed: 22 });
    if (!app.reduced) {
      maskSet(this.h2);
      hideChars(this.sch);
    }

    this.enter = ScrollTrigger.create({ trigger: this.el, start: 'top bottom', end: 'top top' });
    this.st = ScrollTrigger.create({ trigger: this.el, start: 'top top', end: '+=220%', pin: true, anticipatePin: 1 });
    ScrollTrigger.create({ trigger: this.el, start: 'top 60%', onEnter: () => !app.reduced && maskIn(this.h2), onLeaveBack: () => !app.reduced && maskOut(this.h2) });

    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2(9, 9);
    this.hover = '';
    this.el.addEventListener('pointermove', (e) => {
      const r = this.stage.rect;
      this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    });
    this.el.addEventListener('pointerleave', () => this.ndc.set(9, 9));
  }

  tick(t, dt) {
    const app = this.app, st = this.stage;
    const p = (this.p = this.st.progress);
    st.measure();
    const open = E.inOutQuart(seg(p, 0.04, 0.28));
    const out = [0, 1, 2].map((k) => E.outBack(seg(p, 0.34 + 0.05 * k, 0.52 + 0.05 * k), 1.25));
    const key = E.outCubic(seg(p, 0.44, 0.6));
    const line = E.inOutCubic(seg(p, 0.6, 0.74));
    const ab = seg(p, 0.29, 0.38);
    const pulse = Math.max(Math.sin(ab * Math.PI) * 0.85, line >= 1 ? 0.16 + 0.16 * Math.sin(t * 4) : 0);
    this.wallet.setState({ phi: lerp(178, 14, open), out, key, line, time: t, pulse });

    const ptr = app.chrome.pointer();
    this.mx += (clamp((ptr.x / window.innerWidth) * 2 - 1, -1, 1) - this.mx) * 0.05;
    this.my += (clamp((ptr.y / window.innerHeight) * 2 - 1, -1, 1) - this.my) * 0.05;
    const cam = mixCam(CAM_C, CAM_O, open);
    cam.pos = [cam.pos[0] + this.mx * 1.2, cam.pos[1] - this.my * 0.9, cam.pos[2]];
    st.frame(cam);
    st.project(this.wallet.pocketWorld(this.v), this.pocketS);
    st.project(this.wallet.cardWorld(this.v), this.cardS);
    if (!st.visible) {
      if (this.hover) this.setHover('');
      return;
    }
    st.render();
    this.overlays(p, ab, dt);
    this.raycast();
    if (app.current === 's02') {
      app.chrome.setTracker(p < 0.29 ? 'TRACKER ▸ Münze fällt ins Wallet …' : p < 0.6 ? 'UTXO #1 · 100.000 sat · spendbar' : 'SCHLÜSSEL ↔ UTXO #1 · bereit zum Signieren');
    }
  }

  overlays(p, ab, dt) {
    if (!this.app.reduced) this.vmq.tick(dt, this.app.vel);
    this.muenzen.style.opacity = seg(p, 0.1, 0.18).toFixed(3);
    this.scrib[0].style.strokeDashoffset = (1 - seg(p, 0.3, 0.42)).toFixed(4);
    this.scrib[1].style.strokeDashoffset = (1 - seg(p, 0.34, 0.46)).toFixed(4);
    const sk = E.outCubic(seg(p, 0.42, 0.52));
    this.schEl.style.opacity = sk.toFixed(3);
    this.schEl.style.transform = `translate3d(0,${((1 - sk) * 40).toFixed(1)}px,0)`;
    if (p > 0.43 && !this.schOn) {
      this.schOn = true;
      if (!this.app.reduced) glyphFlip(this.sch, { stagger: 0.04 });
    } else if (p < 0.4 && this.schOn) {
      this.schOn = false;
      if (!this.app.reduced) hideChars(this.sch);
    }
    const tk = E.outCubic(seg(p, 0.5, 0.6));
    this.txt.style.opacity = tk.toFixed(3);
    this.txt.style.transform = `translate3d(0,${((1 - tk) * 24).toFixed(1)}px,0)`;
    this.insp.style.opacity = seg(p, 0.56, 0.62).toFixed(3);
    this.rows.forEach((r, i) => scramble(r.v, r.f, seg(p, 0.6 + i * 0.03, 0.66 + i * 0.03)));
    this.utxoRow.classList.toggle('live', p > 0.74);
    this.hand.style.clipPath = `inset(-20% ${((1 - seg(p, 0.76, 0.86)) * 100).toFixed(2)}% -20% 0)`;
    this.arrow.forEach((a, i) => (a.style.strokeDashoffset = (1 - seg(p, 0.84 + i * 0.03, 0.9 + i * 0.03)).toFixed(4)));
    // absorb flash where the coin vanishes into the pocket
    const ps = this.pocketS;
    this.absorb.style.opacity = (Math.sin(ab * Math.PI) * 0.9).toFixed(3);
    this.absorb.style.transform = `translate3d(${ps.ax.toFixed(1)}px,${ps.ay.toFixed(1)}px,0) scale(${(0.3 + ab * 1.4).toFixed(3)})`;
    // orange wipe from UTXO #1 → S03
    const wk = this.app.demo ? 0 : E.inOutCubic(seg(p, 0.9, 1)); // no orange wipe when S03 is not part of the page
    if (wk <= 0) this.wipe.style.visibility = 'hidden';
    else {
      const r = this.stage.rect;
      const cx = this.cardS.x - r.left, cy = this.cardS.y - r.top;
      const R = Math.hypot(Math.max(cx, r.width - cx), Math.max(cy, r.height - cy)) + 4;
      this.wipe.style.visibility = 'visible';
      this.wipe.style.clipPath = `circle(${(R * wk).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
    }
  }

  setHover(part) {
    this.hover = part;
    this.app.chrome.label3d = part ? this.wallet.labels[part] : '';
  }

  raycast() {
    if (Math.abs(this.ndc.x) > 1 || Math.abs(this.ndc.y) > 1 || this.p > 0.9) {
      if (this.hover) this.setHover('');
      return;
    }
    this.ray.setFromCamera(this.ndc, this.stage.camera);
    const hit = this.ray.intersectObjects(this.wallet.picks, false).find((h) => h.object.visible && h.object.parent.visible);
    const part = hit ? hit.object.userData.part : '';
    if (part !== this.hover) this.setHover(part);
  }

  resize() {
    this.stage.resize();
    this.vmq.measure();
  }
}
