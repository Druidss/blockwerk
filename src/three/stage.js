import { THREE, Kit } from './kit.js';
import { art, fromArt } from '../lib/artboard.js';
import { lerp } from '../lib/util.js';

const v3 = new THREE.Vector3();

// one WebGL canvas per section; camera is "lens-shifted" so the look-at point lands on a given
// artboard coordinate and the object scales with the artboard, not with the raw viewport.
export class Stage {
  constructor(canvas, { dash, width, dpr = 2 } = {}) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.dprMax = dpr;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.5, 400);
    this.kit = new Kit({ dash, width });
    this.rect = { left: 0, top: 0, width: 1, height: 1 };
    this.visible = false;
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.dprMax));
    this.renderer.setSize(w, h, false);
    this.kit.setResolution(w, h);
  }

  measure() {
    this.rect = this.canvas.getBoundingClientRect();
    this.visible = this.rect.bottom > 0 && this.rect.top < window.innerHeight;
    return this.visible;
  }

  frame({ pos, tgt, fov, roll = 0, at = [720, 450], zoom = 1 }) {
    const c = this.camera;
    c.fov = fov;
    c.position.set(pos[0], pos[1], pos[2]);
    c.up.set(0, 1, 0);
    c.lookAt(tgt[0], tgt[1], tgt[2]);
    if (roll) c.rotateZ((roll * Math.PI) / 180);
    c.aspect = this.w / this.h;
    c.zoom = (zoom * 900 * art.s) / this.h;
    const [sx, sy] = fromArt(at[0], at[1]);
    c.setViewOffset(this.w, this.h, -(sx - this.w / 2), -(sy - this.h / 2), this.w, this.h);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.kit.updateLight(c);
  }

  // world → { x, y } viewport px and { ax, ay } artboard px
  project(p, out = {}) {
    v3.copy(p).project(this.camera);
    const cx = (v3.x * 0.5 + 0.5) * this.w;
    const cy = (-v3.y * 0.5 + 0.5) * this.h;
    out.x = this.rect.left + cx;
    out.y = this.rect.top + cy;
    out.ax = (cx - art.ox) / art.s;
    out.ay = (cy - art.oy) / art.s;
    out.z = v3.z;
    return out;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}

export function mixCam(A, B, t) {
  const m = (a, b) => a.map((v, i) => lerp(v, b[i], t));
  return { pos: m(A.pos, B.pos), tgt: m(A.tgt, B.tgt), fov: lerp(A.fov, B.fov, t), roll: lerp(A.roll || 0, B.roll || 0, t), at: m(A.at, B.at), zoom: lerp(A.zoom, B.zoom, t) };
}
