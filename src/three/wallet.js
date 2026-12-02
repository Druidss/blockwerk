import { THREE, ST, Builder, prep, box, rrectShape, tex, decal, Line2, LineGeometry } from './kit.js';
import { rad } from '../lib/util.js';

const extrudeY = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2);

function rrectPts(w, h, r, seg = 6) {
  const pts = [];
  const cs = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]];
  for (const [cx, cy, a0] of cs) for (let k = 0; k <= seg; k++) {
    const a = rad(a0 + (90 * k) / seg);
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function polyLine(kit, pts, mat) {
  const g = new LineGeometry();
  g.setPositions(pts.flat());
  const l = new Line2(g, mat);
  l.computeLineDistances();
  return l;
}

function cardTex(lines) {
  return tex(856, 540, (g) => {
    let y = 60;
    for (const [t, size, a, w] of lines) {
      g.fillStyle = `rgba(11,11,11,${a})`;
      g.font = `${w} ${size}px "IBM Plex Mono"`;
      g.fillText(t, 60, y);
      y += size * 1.45;
    }
  });
}

export const WALLET_LABEL = { wallet: 'WALLET // verwaltet Schlüssel', key: 'PRIVATER SCHLÜSSEL // geheim', utxo1: 'UTXO #1 · 100.000 sat · spendbar', utxo2: 'UTXO #2 · 21.000 sat', utxo3: 'UTXO #3 · 4.200 sat', seed: 'SEED // NIEMALS TEILEN' };

export function createWallet(kit) {
  const root = new THREE.Group();
  const picks = [];
  const P = ST.paper, P2 = ST.paper2, O = ST.orangeP;
  const add = (parent, geo, st, part, opts = {}) => {
    const g = prep(geo);
    const m = new THREE.Mesh(g, kit.flat(st));
    m.userData.part = part;
    picks.push(m);
    parent.add(m, kit.edges(g, st, opts));
    return m;
  };

  // halves: right is fixed, left hinges around the spine (z axis at y = 0.5)
  add(root, extrudeY(rrectShape(10.2, 7.8, 0.9, 5.1, 0), 0.5), P, 'wallet');
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.5, 0);
  root.add(pivot);
  add(pivot, extrudeY(rrectShape(10.2, 7.8, 0.9, -5.1, 0), 0.5).translate(0, -0.5, 0), P, 'wallet');
  const stitchMat = kit.line(0x0b0b0b, { width: 1, opacity: 0.55, dashed: true, dash: [0.16, 0.13] });
  const sp = rrectPts(9.4, 7.0, 0.55);
  sp.push(sp[0]);
  root.add(polyLine(kit, sp.map(([u, v]) => [u + 5.1, 0.51, v]), stitchMat));
  pivot.add(polyLine(kit, sp.map(([u, v]) => [u - 5.1, 0.01, v]), stitchMat));
  [0.4, 1.3, 2.2].forEach((zf, k) => {
    const depth = 3.7 - zf + 3.6;
    add(pivot, box(-5.1, 0.06 + 0.07 * k, 3.7 - depth / 2, 9.6, 0.06, depth), k % 2 ? P2 : P, 'wallet', { hidden: false });
  });

  // seed card on the right half
  add(root, box(5.2, 0.55, 0.3, 8.2, 0.06, 5.6), P2, 'seed', { hidden: false });
  const sT = tex(820, 560, (g) => {
    g.fillStyle = 'rgba(11,11,11,0.86)';
    g.font = '500 44px "IBM Plex Mono"';
    g.fillText('SEED · 12 WÖRTER', 50, 60);
    g.fillStyle = 'rgba(11,11,11,0.78)';
    g.font = '500 64px "IBM Plex Mono"';
    g.fillText('••••  ••••  ••••', 50, 150);
    g.fillText('••••  ••••  ••••', 50, 250);
    g.fillStyle = 'rgba(214,90,31,1)';
    g.font = '500 40px "IBM Plex Mono"';
    g.fillText('NIEMALS TEILEN.', 50, 420);
  });
  const sD = decal(sT, 8.2, 5.6);
  sD.rotation.x = -Math.PI / 2;
  sD.position.set(5.2, 0.582, 0.3);
  root.add(sD);

  // UTXO cards: stowed in the left pocket (pivot frame) ↔ fanned out (root frame)
  const defs = [
    ['UTXO #1', '100.000 sat', 'txid 7f3a…c21e:0', O, 'utxo1'],
    ['UTXO #2', '21.000 sat', 'txid 1b0d…a417:1', P, 'utxo2'],
    ['UTXO #3', '4.200 sat', 'txid e93c…0f5b:0', P2, 'utxo3'],
  ];
  const cards = defs.map(([a, b, c, st, part], k) => {
    const g = new THREE.Group();
    root.add(g);
    const mesh = add(g, new THREE.BoxGeometry(8.56, 0.07, 5.4), st, part, { hidden: false });
    const d = decal(cardTex([[a, 46, 0.92, 500], [b, 78, 0.92, 500], [c, 34, 0.67, 400]]), 8.56, 5.4);
    d.rotation.x = -Math.PI / 2;
    d.position.y = 0.037;
    g.add(d);
    return {
      g,
      mat: mesh.material,
      stow: new THREE.Vector3(-5.1, 0.12 + 0.08 * k, 0.6 - 0.9 * k),
      fanPos: new THREE.Vector3(-5.4 + [-1, 0.4, 1.9][k], 3.4 + (k === 0 ? 1.1 : 0.3 * k), -0.9 - 0.55 * k),
      fanQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(70), 0, rad([-11, 1, 12][k]), 'ZYX')),
    };
  });

  // key (ring + shaft + bit + orange tag)
  const key = new THREE.Group();
  root.add(key);
  const ringGeo = new THREE.TorusGeometry(1.25, 0.32, 10, 40);
  const hull = new THREE.Mesh(ringGeo, kit.hull([11, 11, 11], 0.035));
  const ring = new THREE.Mesh(ringGeo, kit.flat(P2));
  ring.userData.part = 'key';
  picks.push(ring);
  key.add(hull, ring, kit.edges(ringGeo, P2, { threshold: 28, hidden: false, width: 1 }));
  const kb = new Builder(kit);
  kb.add(box(3.9, 0, 0, 5.4, 0.6, 0.42), P2, { part: 'key', hidden: false });
  [[5.0, 1.0], [5.9, 0.7], [6.6, 1.15]].forEach(([x, h]) => kb.add(box(x, -0.3 - h / 2, 0, 0.45, h, 0.42), P2, { part: 'key', hidden: false }));
  kb.add(box(-0.4, -2.05, 0, 1.5, 1.0, 0.12), O, { part: 'key', hidden: false });
  kb.build(key, picks);
  const kc = new THREE.Vector3(3.9, 5.2, 1.7);

  // orange dashed link: key tag → corner of UTXO #1 (updated in place, no per-frame allocations)
  const N = 40;
  const lg = new LineGeometry();
  lg.setPositions(new Float32Array((N + 1) * 3));
  const linkMat = kit.line(0xd65a1f, { width: 2.4, opacity: 1, dashed: true, dash: [0.34, 0.22] });
  const link = new Line2(lg, linkMat);
  link.computeLineDistances();
  link.frustumCulled = false;
  link.renderOrder = 6;
  root.add(link);
  const bead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), kit.flat(O));
  bead.add(kit.edges(bead.geometry, O, { threshold: 30, hidden: false, width: 1 }));
  root.add(bead);

  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), ctrl = new THREE.Vector3();
  const LIFT = new THREE.Vector3(0, 3.4, 0.6);
  const pt = (t, out) => {
    const u = 1 - t;
    return out.set(0, 0, 0).addScaledVector(tmpA, u * u).addScaledVector(ctrl, 2 * u * t).addScaledVector(tmpB, t * t);
  };
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();

  function setState({ phi = 178, out = [0, 0, 0], key: kk = 1, line = 0, time = 0, pulse = 0 }) {
    pivot.rotation.z = -rad(phi);
    pivot.updateMatrix();
    cards.forEach((c, k) => {
      const o = out[k];
      tmpA.copy(c.stow).applyMatrix4(pivot.matrix);
      c.g.position.lerpVectors(tmpA, c.fanPos, o);
      c.g.position.y += Math.sin(o * Math.PI) * 1.4;
      c.g.quaternion.slerpQuaternions(pivot.quaternion, c.fanQ, o);
    });
    cards[0].mat.uniforms.uEmissive.value = pulse;
    key.visible = kk > 0.002;
    const ke = kk;
    key.position.set(kc.x, kc.y + 7 * (1 - ke), kc.z);
    key.rotation.set(0, rad(-22) + (1 - ke) * Math.PI * 1.5, rad(16), 'ZYX');
    key.scale.setScalar(0.82 * (0.55 + 0.45 * ke));
    root.updateMatrixWorld(true);

    const show = line > 0.002 && key.visible;
    link.visible = bead.visible = show;
    if (show) {
      key.localToWorld(tmpA.set(-0.4, -2.55, 0));
      cards[0].g.localToWorld(tmpB.set(4.28, 0.04, -2.7));
      root.worldToLocal(tmpA);
      root.worldToLocal(tmpB);
      ctrl.addVectors(tmpA, tmpB).multiplyScalar(0.5).add(LIFT);
      const ib = lg.attributes.instanceStart.data;
      const arr = ib.array;
      const db = lg.attributes.instanceDistanceStart.data;
      const darr = db.array;
      let acc = 0;
      for (let i = 0; i < N; i++) {
        pt((i / N) * line, P0);
        pt(((i + 1) / N) * line, P1);
        arr.set([P0.x, P0.y, P0.z, P1.x, P1.y, P1.z], i * 6);
        darr[i * 2] = acc;
        acc += P0.distanceTo(P1);
        darr[i * 2 + 1] = acc;
      }
      ib.needsUpdate = true;
      db.needsUpdate = true;
      linkMat.dashOffset = -time * 0.9;
      bead.position.copy(P1);
    }
  }

  const pocketLocal = new THREE.Vector3(-5.1, 0.25, 0.4);
  const pocketWorld = (out = new THREE.Vector3()) => pivot.localToWorld(out.copy(pocketLocal));
  const cardWorld = (out = new THREE.Vector3()) => cards[0].g.localToWorld(out.set(0, 0, 0));

  return { root, picks, setState, pocketWorld, cardWorld, labels: WALLET_LABEL };
}
