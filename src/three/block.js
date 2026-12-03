import { THREE, ST, prep, monoTex, decal, glowSprite, LineSegments2, LineSegmentsGeometry } from './kit.js';
import { clamp, E } from '../lib/util.js';

const N = 14;
const OURS = 6;
const Y0 = -3.6;
const LEVELS = [[-3.15, -2.25, -1.35, -0.45, 0.45, 1.35, 2.25, 3.15], [-2.7, -0.9, 0.9, 2.7], [-1.8, 1.8], [0]];
const PATH = [5, 2, 1, 0];

export const BLOCK_LABEL = { header: 'BLOCKKOPF // 80 Byte', tx: 'DEINE TX // Schicht 07 / 14', slice: 'TRANSAKTION // 1 von 3.127', merkle: 'MERKLE-BAUM // Hash-Paare' };

export function createBlock(kit) {
  const root = new THREE.Group();
  const picks = [];
  const slab = prep(new THREE.BoxGeometry(7.6, 0.26, 7.6));
  const D = { ...ST.dark, hid: undefined }, D2 = { ...ST.dark2, hid: undefined };

  const slices = [];
  for (let i = 0; i < N; i++) {
    const ours = i === OURS;
    const st = ours ? ST.die : i % 2 ? D : D2;
    const g = new THREE.Group();
    const m = new THREE.Mesh(slab, kit.flat(st));
    m.userData.part = ours ? 'tx' : 'slice';
    picks.push(m);
    g.add(m, kit.edges(slab, st, { hidden: false, width: ours ? 1.4 : 1.15 }));
    if (ours) {
      const d = decal(monoTex(1520, 1520, [
        ['TX 7f3a…c21e', 120, 'rgba(11,11,11,0.92)'],
        ['', 40, 'rgba(0,0,0,0)'],
        ['IN    100.000 sat', 90, 'rgba(11,11,11,0.86)'],
        ['OUT    60.000 → bc1q…9x4m', 90, 'rgba(11,11,11,0.86)'],
        ['OUT    39.500 → Wechselgeld', 90, 'rgba(11,11,11,0.86)'],
        ['FEE       500', 90, 'rgba(11,11,11,0.86)'],
      ], 90, 110), 7.6, 7.6);
      d.rotation.x = -Math.PI / 2;
      d.position.y = 0.132;
      g.add(d);
      g.add((g.userData.glow = glowSprite(16)));
    }
    root.add(g);
    slices.push(g);
  }

  const head = new THREE.Group();
  const hg = prep(new THREE.BoxGeometry(7.8, 0.9, 7.8));
  const hm = new THREE.Mesh(hg, kit.flat(ST.dark2));
  hm.userData.part = 'header';
  picks.push(hm);
  head.add(hm, kit.edges(hg, ST.dark2, { hidden: false }));
  const hd = decal(monoTex(1560, 1560, [
    ['BLOCK #840.001', 130, 'rgba(240,237,230,0.95)'],
    ['', 40, 'rgba(0,0,0,0)'],
    ['VERSION   0x2000_0000', 78, 'rgba(166,170,173,0.9)'],
    ['PREV      0000…a7c3', 78, 'rgba(166,170,173,0.9)'],
    ['MERKLE    4a5e…f71c', 78, 'rgba(214,90,31,1)'],
    ['TIME      1713571767', 78, 'rgba(166,170,173,0.9)'],
    ['BITS      0x17034219', 78, 'rgba(166,170,173,0.9)'],
    ['NONCE     04829104', 78, 'rgba(240,237,230,0.95)'],
  ], 90, 90), 7.8, 7.8);
  hd.rotation.x = -Math.PI / 2;
  hd.position.y = 0.452;
  head.add(hd);
  root.add(head);

  // merkle tree cubes
  const cube = prep(new THREE.BoxGeometry(1, 1, 1));
  const merkle = LEVELS.map((xs, L) => xs.map((x, k) => {
    const on = k === PATH[L];
    const mat = kit.flat(ST.dark2);
    const m = new THREE.Mesh(cube, mat);
    m.userData.part = 'merkle';
    picks.push(m);
    const g = new THREE.Group();
    g.add(m, kit.edges(cube, ST.dark2, { hidden: false, width: 1 }));
    g.userData = { x, L, on, mat, s: L === 0 ? 0.42 : 0.5 };
    root.add(g);
    return g;
  }));
  const ORA = ST.die;
  const orLo = new THREE.Vector3(...ORA.lo.map((v) => v / 255)), orHi = new THREE.Vector3(...ORA.hi.map((v) => v / 255));
  const dkLo = new THREE.Vector3(...ST.dark2.lo.map((v) => v / 255)), dkHi = new THREE.Vector3(...ST.dark2.hi.map((v) => v / 255));
  const grey = kit.dynSegs(40, 0xa6aaad, { width: 1, opacity: 0.55 });
  const lit = kit.dynSegs(10, 0xe2672a, { width: 2, opacity: 1, order: 7 });
  root.add(grey.line, lit.line);

  // dashed ghost of the assembled block
  const a = 4.1, ylo = Y0 - 0.3, yhi = Y0 + (N - 1) * 0.48 + 1.5;
  const gg = new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * a, yhi - ylo, 2 * a).translate(0, (ylo + yhi) / 2, 0));
  const ghost = new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(gg), kit.line(0xf0ede6, { width: 1, opacity: 0.3, dashed: true, dash: [0.3, 0.3] }));
  ghost.computeLineDistances();
  root.add(ghost);

  const A = new THREE.Vector3(), B = new THREE.Vector3();
  const st = { ex: 0, ytop: 0, hy: 0, ys: [] };

  // build 0→1: slices drop in bottom-up · ex: explode · m: merkle path leaf→root · t: time
  function update({ build = 1, ex = 0, m = 0, t = 0 }) {
    const gap = 0.48 + 0.42 * ex;
    const drop = (k) => {
      const s = E.outCubic(clamp((build - (k / (N + 1)) * 0.7) / 0.3));
      return { y: (1 - s) * 10, v: s > 0.001 };
    };
    slices.forEach((g, i) => {
      const d = drop(i);
      g.visible = d.v;
      g.position.set(i === OURS ? 2.6 * ex : 0, Y0 + i * gap + d.y, 0);
      if (i === OURS) g.userData.glow.material.opacity = 0.35 + 0.45 * ex + 0.1 * Math.sin(t * 3);
    });
    const ytop = Y0 + (N - 1) * gap;
    const hy = ytop + 0.9 + 3.4 * ex;
    const dh = drop(N);
    head.visible = dh.v;
    head.position.set(0, hy + dh.y, 0);
    const ly = ytop + 0.9 + 0.35 * ex;
    const ys = [ly, ly + 0.95 * ex, ly + 1.8 * ex, ly + 2.6 * ex];
    const vis = ex > 0.12;
    grey.begin();
    lit.begin();
    merkle.forEach((lev, L) => lev.forEach((g, k) => {
      const u = g.userData;
      g.visible = vis;
      g.position.set(u.x, ys[L], 0);
      g.scale.setScalar(u.s * clamp((ex - 0.12) / 0.4));
      const on = u.on && m >= L * 0.25 + 0.05;
      u.mat.uniforms.uLo.value.copy(on ? orLo : dkLo);
      u.mat.uniforms.uHi.value.copy(on ? orHi : dkHi);
      u.mat.uniforms.uEmissive.value = on ? 0.4 : 0;
      if (!vis || L === 0) return;
      for (const ch of [2 * k, 2 * k + 1]) {
        A.set(LEVELS[L - 1][ch], ys[L - 1] + 0.22, 0);
        B.set(u.x, ys[L] - 0.25, 0);
        const onL = u.on && ch === PATH[L - 1] && m >= L * 0.25 + 0.05;
        (onL ? lit : grey).push(A, B);
      }
    }));
    if (vis && m > 0.95) lit.push(A.set(0, ys[3] + 0.25, 0), B.set(0, hy - 0.45, 0));
    grey.end();
    lit.end();
    ghost.visible = ex > 0.5;
    ghost.material.opacity = 0.3 * clamp((ex - 0.5) * 4);
    Object.assign(st, { ex, ytop, hy, ys });
  }

  const anchors = {
    header: () => A.set(3.9, st.hy + 0.45, 3.9),
    merkle: () => A.set(LEVELS[1][PATH[1]], st.ys[1] || 0, 0),
    tx: () => A.set(2.6 * st.ex + 3.8, Y0 + OURS * (0.48 + 0.42 * st.ex) + 0.13, 3.8),
  };
  const anchor = (name, out) => root.localToWorld(out.copy(anchors[name]()));

  return { root, picks, update, anchor, labels: BLOCK_LABEL };
}
