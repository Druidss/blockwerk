import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE, Line2, LineGeometry, LineSegments2, LineSegmentsGeometry };

// Same palette + shading ramps as the Python hidden-line renderer (3d/render3d.py)
export const ST = {
  dark:    { name: 'dark',    lo: [14, 14, 15],    hi: [50, 50, 54],    edge: 0xf0ede6, ea: 0.9,  hid: 0xa6aaad, ha: 0.22 },
  dark2:   { name: 'dark2',   lo: [20, 20, 22],    hi: [74, 74, 80],    edge: 0xf0ede6, ea: 0.9,  hid: 0xa6aaad, ha: 0.22 },
  blade:   { name: 'blade',   lo: [26, 26, 28],    hi: [92, 92, 98],    edge: 0xf0ede6, ea: 0.85 },
  metal:   { name: 'metal',   lo: [40, 41, 43],    hi: [128, 131, 134], edge: 0xf6f4ef, ea: 0.92, hid: 0xa6aaad, ha: 0.28 },
  orange:  { name: 'orange',  lo: [112, 40, 10],   hi: [255, 132, 70],  edge: 0xffe4d2, ea: 0.95, hid: 0xffa078, ha: 0.3 },
  die:     { name: 'die',     lo: [170, 62, 18],   hi: [255, 170, 110], edge: 0xffe4d2, ea: 0.95 },
  paper:   { name: 'paper',   lo: [196, 191, 181], hi: [250, 248, 243], edge: 0x0b0b0b, ea: 0.88, hid: 0x0b0b0b, ha: 0.2 },
  paper2:  { name: 'paper2',  lo: [168, 163, 154], hi: [226, 222, 214], edge: 0x0b0b0b, ea: 0.88, hid: 0x0b0b0b, ha: 0.2 },
  orangeP: { name: 'orangeP', lo: [150, 52, 14],   hi: [255, 140, 80],  edge: 0x0b0b0b, ea: 0.92, hid: 0x0b0b0b, ha: 0.2 },
};

const VERT = /* glsl */ `
varying vec3 vPos;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
// flat facets from screen-space derivatives; ramp lo→hi like the Python renderer
const FRAG = /* glsl */ `
uniform vec3 uLo; uniform vec3 uHi; uniform float uOpacity; uniform float uEmissive;
uniform vec3 uLight; uniform float uOrtho;
varying vec3 vPos;
void main() {
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  vec3 v = uOrtho > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(-vPos);
  if (dot(n, v) < 0.0) n = -n;
  float lam = max(dot(n, uLight), 0.0);
  float t = clamp(0.22 + 0.58 * lam + 0.20 * max(dot(n, v), 0.0), 0.0, 1.0);
  vec3 c = mix(uLo, uHi, t);
  c = mix(c, vec3(1.0, 0.86, 0.72), clamp(uEmissive, 0.0, 1.0) * 0.62);
  gl_FragColor = vec4(c, uOpacity);
}`;
const HULL_V = /* glsl */ `uniform float uW; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uW, 1.0); }`;
const HULL_F = /* glsl */ `uniform vec3 uC; void main() { gl_FragColor = vec4(uC, 1.0); }`;

const c3 = (a) => new THREE.Vector3(a[0] / 255, a[1] / 255, a[2] / 255);

// palette helpers: blend a flat material between two styles (e.g. dormant node → lit node)
export const pal = (st) => [c3(st.lo), c3(st.hi)];
export function tint(mat, A, B, t) {
  mat.uniforms.uLo.value.lerpVectors(A[0], B[0], t);
  mat.uniforms.uHi.value.lerpVectors(A[1], B[1], t);
}
export const rgb = (hex) => new THREE.Color(hex);

export class Kit {
  constructor({ ortho = false, dash = [0.22, 0.16], width = 1.35 } = {}) {
    this.Lw = new THREE.Vector3(-0.45, 0.8, 0.55).normalize();
    this.uLight = { value: this.Lw.clone() };
    this.uOrtho = { value: ortho ? 1 : 0 };
    this.dash = dash;
    this.width = width;
    this.lineMats = new Set();
    this.rw = 1;
    this.rh = 1;
  }

  flat(st, { opacity = 1 } = {}) {
    return new THREE.ShaderMaterial({
      uniforms: { uLo: { value: c3(st.lo) }, uHi: { value: c3(st.hi) }, uOpacity: { value: opacity }, uEmissive: { value: 0 }, uLight: this.uLight, uOrtho: this.uOrtho },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.DoubleSide,
      transparent: opacity < 1,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
  }

  hull(color = [11, 11, 11], w = 0.035) {
    return new THREE.ShaderMaterial({ uniforms: { uC: { value: c3(color) }, uW: { value: w } }, vertexShader: HULL_V, fragmentShader: HULL_F, side: THREE.BackSide });
  }

  line(color, { width = this.width, opacity = 1, dashed = false, hidden = false, dash } = {}) {
    const m = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, worldUnits: false });
    if (dashed) {
      const d = dash || this.dash;
      m.dashed = true;
      m.dashSize = d[0];
      m.gapSize = d[1];
    }
    if (hidden) m.depthFunc = THREE.GreaterDepth; // only where the edge is occluded → dashed hidden line
    m.resolution.set(this.rw, this.rh);
    this.lineMats.add(m);
    return m;
  }

  edges(geo, st, { threshold = 20, hidden = true, width } = {}) {
    const eg = new THREE.EdgesGeometry(geo, threshold);
    const lg = new LineSegmentsGeometry().fromEdgesGeometry(eg);
    eg.dispose();
    const g = new THREE.Group();
    const vis = new LineSegments2(lg, this.line(st.edge, { width: width ?? this.width, opacity: st.ea ?? 0.9 }));
    vis.renderOrder = 4;
    g.add(vis);
    if (hidden && st.hid !== undefined) {
      const hl = new LineSegments2(lg, this.line(st.hid, { width: 1, opacity: st.ha ?? 0.2, dashed: true, hidden: true }));
      hl.computeLineDistances();
      hl.renderOrder = 5;
      g.add(hl);
    }
    return g;
  }

  setResolution(w, h) {
    this.rw = w;
    this.rh = h;
    for (const m of this.lineMats) m.resolution.set(w, h);
  }

  updateLight(camera) {
    this.uLight.value.copy(this.Lw).transformDirection(camera.matrixWorldInverse);
  }

  // fixed-capacity fat line segments whose endpoints are rewritten every frame (no reallocation)
  dynSegs(max, color, opts = {}) {
    const geo = new LineSegmentsGeometry();
    geo.setPositions(new Float32Array(max * 6));
    const line = new LineSegments2(geo, this.line(color, opts));
    line.frustumCulled = false;
    line.renderOrder = opts.order ?? 6;
    const data = geo.attributes.instanceStart.data;
    let n = 0;
    return {
      line,
      begin() { n = 0; },
      push(a, b) {
        if (n >= max) return;
        data.array.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6);
        n++;
      },
      end() {
        geo.instanceCount = n;
        data.needsUpdate = true;
      },
    };
  }
}

/* ---------- geometry helpers ---------- */
export function prep(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  g.clearGroups();
  return g;
}
export const box = (cx, cy, cz, sx, sy, sz) => new THREE.BoxGeometry(sx, sy, sz).translate(cx, cy, cz);
export function cyl(cx, cy, cz, r, h, n, axis = 'y') {
  const g = new THREE.CylinderGeometry(r, r, h, n);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(cx, cy, cz);
}
export function annulus(rIn, rOut, depth, seg = 64) {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const h = new THREE.Path();
  h.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  s.holes.push(h);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg });
}
export function rrectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x1, y1 - r);
  s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, y1);
  s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + r);
  s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

// collects geometry per (part, style) and emits one merged mesh + one edge set per bucket
export class Builder {
  constructor(kit) {
    this.kit = kit;
    this.b = new Map();
  }
  add(geo, st, { part = 'x', threshold = 20, hidden = true } = {}) {
    const key = [part, st.name, threshold, hidden].join('|');
    if (!this.b.has(key)) this.b.set(key, { geos: [], st, part, threshold, hidden });
    this.b.get(key).geos.push(prep(geo));
    return this;
  }
  build(parent, picks) {
    for (const v of this.b.values()) {
      const geo = v.geos.length > 1 ? mergeGeometries(v.geos, false) : v.geos[0];
      const mesh = new THREE.Mesh(geo, this.kit.flat(v.st));
      mesh.userData.part = v.part;
      parent.add(mesh);
      if (picks) picks.push(mesh);
      parent.add(this.kit.edges(geo, v.st, { threshold: v.threshold, hidden: v.hidden }));
    }
    return parent;
  }
}

/* ---------- canvas textures / decals ---------- */
export function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.textBaseline = 'top';
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function decal(t, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.renderOrder = 3;
  return m;
}
// ₿ as Space Grotesk "B" with the two strokes, same construction as btc_glyph() in models.py
export function drawBtc(g, S, col, ring) {
  g.save();
  g.fillStyle = col;
  g.font = `700 ${Math.round(S * 0.62)}px "Space Grotesk"`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('B', S / 2, S * 0.722);
  const bw = S * 0.04, bh = S * 0.11;
  for (const x of [S * 0.435, S * 0.545]) {
    g.fillRect(x, S * 0.17, bw, bh);
    g.fillRect(x, S * 0.73, bw, bh);
  }
  if (ring) {
    g.strokeStyle = ring;
    g.lineWidth = Math.max(2, S / 150);
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.43, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
let _glow;
export function glowTex() {
  if (_glow) return _glow;
  _glow = tex(256, 256, (g) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,170,110,1)');
    r.addColorStop(0.25, 'rgba(230,110,45,0.55)');
    r.addColorStop(0.6, 'rgba(214,90,31,0.14)');
    r.addColorStop(1, 'rgba(214,90,31,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
  });
  return _glow;
}
export function glowSprite(scale = 4) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  s.scale.set(scale, scale, 1);
  s.renderOrder = 10;
  return s;
}
// mono label texture on a transparent canvas: lines = [[text, size, rgba, weight], …]
export function monoTex(w, h, lines, x = 60, y0 = 60) {
  return tex(w, h, (g) => {
    let y = y0;
    for (const [t, size, col, wt = 500, gap = 1.45] of lines) {
      g.fillStyle = col;
      g.font = `${wt} ${size}px "IBM Plex Mono"`;
      g.fillText(t, x, y);
      y += size * gap;
    }
  });
}
