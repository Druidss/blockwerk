import { THREE, ST, prep, pal, tint, glowSprite, Line2, LineGeometry, LineSegments2, LineSegmentsGeometry } from './kit.js';
import { clamp } from '../lib/util.js';

// deterministic PRNG so the network looks identical on every load
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// same recipe as network_layout() in 3d/models.py: ellipsoid cloud, 3-NN links + MST, BFS hops from the origin
export function layout(n = 60, seed = 11) {
  const r = rng(seed);
  const pts = [];
  let guard = 0;
  while (pts.length < n && guard++ < 50000) {
    const p = new THREE.Vector3((r() * 2 - 1) * 29, (r() * 2 - 1) * 9, (r() * 2 - 1) * 15);
    if ((p.x / 29) ** 2 + (p.y / 9) ** 2 + (p.z / 15) ** 2 > 1) continue;
    if (pts.every((q) => q.distanceTo(p) > 4.4)) pts.push(p);
  }
  const N = pts.length;
  const d = pts.map((a) => pts.map((b) => a.distanceTo(b)));
  const E = new Set();
  const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  for (let i = 0; i < N; i++) {
    const nn = [...Array(N).keys()].filter((j) => j !== i).sort((a, b) => d[i][a] - d[i][b]).slice(0, 3);
    nn.forEach((j) => E.add(key(i, j)));
  }
  const inT = new Set([0]);
  const best = d[0].slice();
  const par = new Array(N).fill(0);
  while (inT.size < N) {
    let j = -1;
    for (let k = 0; k < N; k++) if (!inT.has(k) && (j < 0 || best[k] < best[j])) j = k;
    E.add(key(j, par[j]));
    inT.add(j);
    for (let k = 0; k < N; k++) if (!inT.has(k) && d[j][k] < best[k]) { best[k] = d[j][k]; par[k] = j; }
  }
  const edges = [...E].map((s) => s.split(',').map(Number));
  let origin = 0;
  pts.forEach((p, i) => {
    const s = Math.abs(p.x + 18) + 0.5 * Math.abs(p.z - 6) + 0.3 * Math.abs(p.y);
    const o = pts[origin];
    if (s < Math.abs(o.x + 18) + 0.5 * Math.abs(o.z - 6) + 0.3 * Math.abs(o.y)) origin = i;
  });
  const adj = pts.map(() => []);
  edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  const hop = new Array(N).fill(99);
  hop[origin] = 0;
  let fr = [origin];
  while (fr.length) {
    const nx = [];
    for (const a of fr) for (const b of adj[a]) if (hop[b] > hop[a] + 1) { hop[b] = hop[a] + 1; nx.push(b); }
    fr = nx;
  }
  const maxHop = Math.max(...hop.filter((h) => h < 99));
  const cand = pts.map((_, i) => i).filter((i) => hop[i] === 3);
  const focus = cand.sort((a, b) => (Math.abs(pts[a].x - 9) + 0.5 * Math.abs(pts[a].z - 4)) - (Math.abs(pts[b].x - 9) + 0.5 * Math.abs(pts[b].z - 4)))[0] ?? origin;
  return { pts, edges, origin, hop, maxHop, focus, adj };
}

export function createNetwork(kit) {
  const L = layout();
  const { pts, edges, hop, origin, focus } = L;
  const root = new THREE.Group();
  const D = pal(ST.dark2);
  const O = pal({ lo: [150, 54, 14], hi: [255, 160, 96] });
  const sphere = prep(new THREE.IcosahedronGeometry(1, 1));
  const hullGeo = new THREE.IcosahedronGeometry(1, 2); // keeps normals for the outline shell
  const hullC = [new THREE.Vector3(0.42, 0.43, 0.44), new THREE.Vector3(1, 0.8, 0.66)];
  const picks = [];

  const nodes = pts.map((p, i) => {
    const g = new THREE.Group();
    g.position.copy(p);
    const r = i === origin ? 0.95 : 0.62;
    g.scale.setScalar(r);
    const mat = kit.flat(ST.dark2);
    const mesh = new THREE.Mesh(sphere, mat);
    mesh.userData.node = i;
    picks.push(mesh);
    const hm = kit.hull([107, 110, 112], 0.06);
    const hull = new THREE.Mesh(hullGeo, hm);
    const glow = glowSprite(3.4 / r);
    g.add(hull, mesh, glow);
    root.add(g);
    return { g, mat, hm, glow, k: -1 };
  });

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.05, 6, 64), new THREE.MeshBasicMaterial({ color: 0xd65a1f }));
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(pts[origin]);
  root.add(ring);

  // dormant links (all) + lit links (rebuilt per frame, partial while a hop is in flight)
  const all = new LineSegmentsGeometry();
  all.setPositions(edges.flatMap(([a, b]) => [pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z]));
  const allL = new LineSegments2(all, kit.line(0xa6aaad, { width: 1, opacity: 0.32 }));
  root.add(allL);
  const lit = new LineSegmentsGeometry();
  lit.setPositions(new Float32Array(edges.length * 2 * 6));
  const litL = new LineSegments2(lit, kit.line(0xe2672a, { width: 2.1, opacity: 1 }));
  litL.frustumCulled = false;
  litL.renderOrder = 6;
  root.add(litL);

  // packets riding the links
  const pk = new THREE.BoxGeometry(0.46, 0.46, 0.46);
  const pkMat = kit.flat(ST.die);
  pkMat.uniforms.uEmissive.value = 0.7;
  const packets = Array.from({ length: 60 }, () => {
    const m = new THREE.Mesh(pk, pkMat);
    m.visible = false;
    root.add(m);
    return m;
  });

  // polar floor grid
  const fm = kit.line(0xa6aaad, { width: 1, opacity: 0.16, dashed: true, dash: [0.6, 0.8] });
  for (const rr of [8, 16, 24, 32]) {
    const g = new LineGeometry();
    const arr = [];
    for (let k = 0; k <= 120; k++) {
      const t = (k / 120) * Math.PI * 2;
      arr.push(rr * Math.cos(t), -9.5, rr * 0.55 * Math.sin(t));
    }
    g.setPositions(arr);
    const l = new Line2(g, fm);
    l.computeLineDistances();
    root.add(l);
  }
  const spokes = new LineSegmentsGeometry();
  const sp = [];
  for (let k = 0; k < 12; k++) {
    const t = (k / 12) * Math.PI * 2;
    sp.push(8 * Math.cos(t), -9.5, 4.4 * Math.sin(t), 32 * Math.cos(t), -9.5, 17.6 * Math.sin(t));
  }
  spokes.setPositions(sp);
  root.add(new LineSegments2(spokes, kit.line(0xa6aaad, { width: 1, opacity: 0.12 })));

  const tmp = new THREE.Vector3();
  const ib = lit.attributes.instanceStart.data;

  // level: continuous hop front (0 = only origin lit, maxHop = everything)
  function update(level, t) {
    let reached = 0;
    nodes.forEach((n, i) => {
      const k = clamp((level - hop[i] + 0.06) / 0.3);
      if (k > 0.5) reached++;
      if (Math.abs(k - n.k) < 1e-3) return;
      n.k = k;
      tint(n.mat, D, O, k);
      n.mat.uniforms.uEmissive.value = 0.25 * k;
      n.hm.uniforms.uC.value.lerpVectors(hullC[0], hullC[1], k);
      n.glow.material.opacity = 0.5 * k;
    });
    const arr = ib.array;
    let c = 0, pi = 0;
    for (const [a, b] of edges) {
      let s = a, e = b;
      if (hop[b] < hop[a]) { s = b; e = a; }
      const f = hop[s] === hop[e] ? clamp(level - hop[s] - 0.6) * 2.5 : clamp(level - hop[s]);
      if (f <= 0) continue;
      const fe = Math.min(f, 1);
      tmp.lerpVectors(pts[s], pts[e], fe);
      arr.set([pts[s].x, pts[s].y, pts[s].z, tmp.x, tmp.y, tmp.z], c * 6);
      c++;
      if (fe < 1 && pi < packets.length && hop[s] !== hop[e]) {
        const m = packets[pi++];
        m.visible = true;
        m.position.copy(tmp);
        m.rotation.set(t * 2, t * 3, 0);
      }
    }
    for (; pi < packets.length; pi++) packets[pi].visible = false;
    lit.instanceCount = c;
    ib.needsUpdate = true;
    ring.scale.setScalar(1 + 0.12 * Math.sin(t * 3));
    return reached;
  }

  return { root, picks, update, layout: L, pts, focusPos: pts[focus].clone(), originPos: pts[origin].clone() };
}
