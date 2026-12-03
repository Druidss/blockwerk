import { THREE } from '../three/kit.js';
import { Stage } from '../three/stage.js';
import { clamp } from '../lib/util.js';

const { ScrollTrigger } = window;

// shared plumbing for the pinned 3D shots (S04–S07): stage, pin trigger, pointer parallax, hover picking
export class Shot3D {
  constructor(app, id, { pin = '250%', dash, canvas = '.gl' } = {}) {
    this.app = app;
    this.el = document.getElementById(id);
    this.id = id;
    this.stage = new Stage(this.el.querySelector(canvas), { dash });
    this.st = ScrollTrigger.create({ trigger: this.el, start: 'top top', end: '+=' + pin, pin: true, anticipatePin: 1 });
    this.mx = 0;
    this.my = 0;
    this.v = new THREE.Vector3();
    this.o = {};
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2(9, 9);
    this.hover = null;
    this.el.addEventListener('pointermove', (e) => {
      const r = this.stage.rect;
      this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    });
    this.el.addEventListener('pointerleave', () => this.ndc.set(9, 9));
  }

  get p() {
    return this.st.progress;
  }

  parallax(k = 1) {
    const ptr = this.app.chrome.pointer();
    this.mx += (clamp((ptr.x / window.innerWidth) * 2 - 1, -1, 1) - this.mx) * 0.05;
    this.my += (clamp((ptr.y / window.innerHeight) * 2 - 1, -1, 1) - this.my) * 0.05;
    return [this.mx * k, -this.my * k * 0.75];
  }

  project(p) {
    return this.stage.project(p, this.o);
  }

  // label(hitObject) → cursor label string ('' = none)
  pick(objects, label) {
    let l = '';
    if (Math.abs(this.ndc.x) <= 1 && Math.abs(this.ndc.y) <= 1) {
      this.ray.setFromCamera(this.ndc, this.stage.camera);
      const hit = this.ray.intersectObjects(objects, false).find((h) => h.object.visible && h.object.parent.visible);
      if (hit) l = label(hit.object) || '';
    }
    if (l !== this.hover) {
      this.hover = l;
      this.app.chrome.label3d = l;
    }
  }

  clearHover() {
    if (this.hover) {
      this.hover = '';
      this.app.chrome.label3d = '';
    }
  }

  resize() {
    this.stage.resize();
  }
}
