import { THREE, Kit } from '../three/kit.js';
import { createCoin } from '../three/coin.js';
import { seg, E, lerp } from '../lib/util.js';
import { art } from '../lib/artboard.js';

const { gsap } = window;

// The coin is the protagonist of shots 01–02: one fixed, transparent overlay canvas renders it on top of
// every section so it can leave the hero headline, dive into the GPU die and later fall across the
// section boundary into the wallet ("bricht den Rahmen").
export class CoinOverlay {
  constructor(app) {
    this.app = app;
    this.canvas = document.getElementById('gl-coin');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(0, 1, 0, -1, -2000, 2000);
    this.cam.position.z = 1000;
    this.kit = new Kit({ ortho: true, dash: [0.25, 0.2], width: 1.05 });
    this.coin = createCoin(this.kit);
    this.scene.add(this.coin.root);
    this.a = { flip: 0, hop: 0, squash: 1, pop: app.reduced ? 1 : 0 };
    this.spin = 0;
    this.drawn = true;
    this.flipping = false;
    this.resize();
    app.s01.slot.addEventListener('click', () => this.flip());
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    Object.assign(this.cam, { left: 0, right: w, top: 0, bottom: -h });
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
    this.kit.setResolution(w, h);
    this.kit.updateLight(this.cam);
  }

  popIn() {
    gsap.to(this.a, { pop: 1, duration: 1.2, ease: 'elastic.out(1, 0.55)' });
  }

  // click on the coin rim: rotateX 540° with a spring-ish ease, three landing bounces
  flip() {
    if (this.flipping || this.app.scroll > window.innerHeight * 0.3) return;
    this.flipping = true;
    const a = this.a;
    gsap.to(a, { flip: a.flip + Math.PI * 3, duration: 1.3, ease: 'power3.out', onComplete: () => (this.flipping = false) });
    gsap.timeline()
      .to(a, { hop: -120, duration: 0.34, ease: 'power2.out' })
      .to(a, { hop: 0, duration: 0.26, ease: 'power2.in' })
      .to(a, { squash: 0.86, duration: 0.05 })
      .to(a, { squash: 1, duration: 0.3, ease: 'back.out(3)' })
      .to(a, { hop: -40, duration: 0.2, ease: 'power2.out' }, '<')
      .to(a, { hop: 0, duration: 0.18, ease: 'power2.in' })
      .to(a, { hop: -12, duration: 0.12, ease: 'power2.out' })
      .to(a, { hop: 0, duration: 0.1, ease: 'power2.in' });
    this.app.s01.flash(true);
  }

  hop() {
    if (this.flipping) return;
    gsap.timeline().to(this.a, { hop: -26, duration: 0.18, ease: 'power2.out' }).to(this.a, { hop: 0, duration: 0.35, ease: 'bounce.out' });
  }

  tick(t, dt) {
    const app = this.app, a = this.a, y = app.scroll;
    const s12 = app.s012.st, s2 = app.s02.st;
    // the hero coin sways around its face instead of spinning edge-on, so it always reads as the "O"
    this.spin = app.reduced ? 0 : Math.sin(t * 0.9) * 0.55;
    let show = false, x = 0, yy = 0, size = 0, extra = 0, tumble = 0;

    if (y < s12.start) {
      // phase A · hero → shrinks and flies into the GPU die
      const q = app.s01.st.progress;
      const r = app.s01.slot.getBoundingClientRect();
      const d = app.s012.dieS;
      const k = E.inOutCubic(seg(q, 0.3, 0.98));
      x = lerp(r.left + r.width / 2, d.x, k);
      yy = lerp(r.top + r.height / 2 + a.hop * art.s, d.y, k);
      size = lerp(r.width * 0.96, 56 * art.s, k) * a.pop * (1 - seg(q, 0.9, 1));
      extra = k * Math.PI * 2;
      show = size > 0.5;
    } else {
      // phase C · a fresh coin pops out of the die and falls across the boundary into the wallet
      const fs = s12.start + 0.9 * (s12.end - s12.start);
      const fe = s2.start + 0.3 * (s2.end - s2.start);
      if (y >= fs && y < fe) {
        const f = (y - fs) / (fe - fs);
        const d = app.s012.dieS, pk = app.s02.pocketS;
        const pop = E.outBack(seg(f, 0, 0.12), 2.2);
        const g = seg(f, 0.12, 1);
        const sx0 = d.x, sy0 = d.y - 90 * art.s * pop;
        x = lerp(sx0, pk.x, E.inOutSine(g)) + Math.sin(g * Math.PI) * 90 * art.s;
        yy = lerp(sy0, pk.y, E.inOutSine(g));
        size = 120 * art.s * pop * (1 + 0.4 * Math.sin(g * Math.PI)) * (1 - E.inCubic(seg(f, 0.86, 1)));
        tumble = g * Math.PI * 5;
        show = size > 0.5;
      }
    }

    if (!show) {
      if (this.drawn) {
        this.renderer.clear();
        this.drawn = false;
      }
      return;
    }
    const s = size / 10;
    this.coin.root.position.set(x, -yy, 0);
    this.coin.root.scale.set(s / Math.sqrt(a.squash), s * a.squash, s);
    this.coin.flip.rotation.x = a.flip + tumble;
    this.coin.spin.rotation.y = this.spin + extra;
    this.renderer.render(this.scene, this.cam);
    this.drawn = true;
  }
}
