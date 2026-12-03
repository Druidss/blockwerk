import { THREE, ST, prep, tex, decal, LineSegments2, LineSegmentsGeometry } from './kit.js';
import { clamp, E } from '../lib/util.js';

export const XS = [0, 7.4, 14.8, 22.2, 29.6];
const NAMES = ['#840.000', '#840.001', '#840.002', '#840.003', '#840.004'];
const SUBS = ['VORGÄNGER', 'UNSERE TX', '+1', '+2', 'MINING …'];

function frontDraw(i, conf) {
  return (g) => {
    g.fillStyle = 'rgba(166,170,173,0.18)';
    g.font = '400 40px "IBM Plex Mono"';
    for (let k = 0; k < 15; k++) g.fillText('─'.repeat(40), 0, 18 + 52 * k);
    g.fillStyle = 'rgba(240,237,230,0.96)';
    g.font = '500 112px "IBM Plex Mono"';
    g.fillText(NAMES[i], 56, 70);
    g.fillStyle = i === 1 ? 'rgba(214,90,31,1)' : 'rgba(166,170,173,0.9)';
    g.font = '500 64px "IBM Plex Mono"';
    g.fillText(SUBS[i], 56, 230);
    if (i === 1) {
      g.fillStyle = 'rgba(240,237,230,0.9)';
      g.font = '500 58px "IBM Plex Mono"';
      g.fillText(`BESTÄTIGT ×${conf}`, 56, 620);
    }
  };
}

export function createChain(kit) {
  const root = new THREE.Group();
  const picks = [];
  const D = { ...ST.dark, hid: undefined }, D2 = { ...ST.dark2, hid: undefined };
  const bodyG = prep(new THREE.BoxGeometry(4.6, 3.9, 4.6).translate(0, 1.95, 0));
  const headG = prep(new THREE.BoxGeometry(4.6, 0.7, 4.6).translate(0, 4.25, 0));
  const ghostEdges = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.6, 4.6, 4.6).translate(0, 2.3, 0)));

  const blocks = XS.map((x, i) => {
    const g = new THREE.Group();
    g.position.set(x, -2.3, 0);
    root.add(g);
    const solid = new THREE.Group();
    g.add(solid);
    const bm = new THREE.Mesh(bodyG, kit.flat(D));
    bm.userData.block = i;
    picks.push(bm);
    const hs = i === 1 ? { ...ST.orange, hid: undefined } : D2;
    const hm = new THREE.Mesh(headG, kit.flat(hs));
    hm.userData.block = i;
    picks.push(hm);
    solid.add(bm, kit.edges(bodyG, D, { hidden: false }), hm, kit.edges(headG, hs, { hidden: false }));
    const ft = tex(920, 780, frontDraw(i, 1));
    const fd = decal(ft, 4.6, 3.9);
    fd.position.set(0, 1.95, 2.302);
    solid.add(fd);
    if (i === 1) {
      const tab = prep(new THREE.BoxGeometry(2.6, 0.28, 0.9));
      const tm = new THREE.Mesh(tab, kit.flat(ST.die));
      tm.material.uniforms.uEmissive.value = 0.5;
      tm.position.set(0.9, 1.05, 2.62);
      solid.add(tm, kit.edges(tab, ST.die, { hidden: false }));
    }
    const wire = new LineSegments2(ghostEdges, kit.line(0xf0ede6, { width: 1.1, opacity: 0.45 }));
    g.add(wire);
    return { g, solid, wire, ft, conf: 1 };
  });

  // links between neighbouring blocks: two rails + an orange data line + packets
  const railG = prep(new THREE.BoxGeometry(1, 0.42, 0.42));
  const links = XS.slice(0, -1).map((x, i) => {
    const x0 = x + 2.3, x1 = XS[i + 1] - 2.3;
    const g = new THREE.Group();
    g.position.set(x0, 0.9, 0);
    root.add(g);
    const rails = [-1.1, 1.1].map((z) => {
      const m = new THREE.Mesh(railG, kit.flat({ ...ST.metal, hid: undefined }));
      m.position.set(0, 0, z);
      const e = kit.edges(railG, ST.metal, { hidden: false, width: 1 });
      e.position.copy(m.position);
      g.add(m, e);
      return [m, e];
    });
    const pk = prep(new THREE.BoxGeometry(0.6, 0.6, 0.6));
    const pmat = kit.flat(ST.die);
    pmat.uniforms.uEmissive.value = 0.7;
    const packets = [0, 0.5].map((off) => {
      const m = new THREE.Mesh(pk, pmat);
      g.add(m);
      return { m, off };
    });
    return { g, len: x1 - x0, rails, packets };
  });
  const data = kit.dynSegs(4, 0xe2672a, { width: 1.8, opacity: 0.9 });
  root.add(data.line);

  const fl = [];
  for (let x = -6; x <= 40; x += 2) fl.push(x, -2.75, -5, x, -2.75, 5);
  for (let z = -5; z <= 5.01; z += 2) fl.push(-6, -2.75, z, 38, -2.75, z);
  const fg = new LineSegmentsGeometry();
  fg.setPositions(fl);
  root.add(new LineSegments2(fg, kit.line(0xa6aaad, { width: 1, opacity: 0.12 })));

  const A = new THREE.Vector3(), B = new THREE.Vector3();

  // built[i] ∈ [0,1] per block (0 = wireframe ghost, 1 = solid)
  function update(built, t, conf) {
    blocks.forEach((b, i) => {
      const e = E.outCubic(clamp(built[i]));
      b.solid.visible = e > 0.001;
      b.solid.scale.set(1, Math.max(e, 0.001), 1);
      b.wire.visible = e < 0.999;
      b.wire.material.opacity = 0.45 * (1 - e) + 0.15;
      if (i === 1 && b.conf !== conf) {
        b.conf = conf;
        const c = b.ft.image.getContext('2d');
        c.clearRect(0, 0, 920, 780);
        frontDraw(1, conf)(c);
        b.ft.needsUpdate = true;
      }
    });
    data.begin();
    links.forEach((l, i) => {
      const e = clamp(built[i + 1]);
      l.rails.forEach(([m, ed]) => {
        const s = Math.max(e, 0.001);
        m.scale.set(l.len * s, 1, 1);
        m.position.x = (l.len * s) / 2;
        ed.scale.copy(m.scale);
        ed.position.x = m.position.x;
        m.visible = ed.visible = e > 0.001;
      });
      const live = e >= 0.999;
      l.packets.forEach((p) => {
        p.m.visible = live;
        p.m.position.set(l.len * ((t * 0.55 + p.off + i * 0.27) % 1), 0.55, 1.1);
        p.m.rotation.set(t * 2, t * 3, 0);
      });
      if (live) data.push(A.set(l.g.position.x, 1.12, 1.32), B.set(l.g.position.x + l.len, 1.12, 1.32));
    });
    data.end();
  }

  const top = (i, out) => root.localToWorld(out.set(XS[i], 2.6, 0));
  return { root, picks, update, top, names: NAMES };
}
