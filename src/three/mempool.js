import { THREE, ST, Builder, prep, box, LineSegments2, LineSegmentsGeometry } from './kit.js';
import { clamp, E } from '../lib/util.js';

const HEIGHTS = [2, 4, 7, 9, 6, 5, 8, 3, 6, 4, 2];
export const FEES = ['1', '2', '3', '5', '8', '12', '18', '25', '40', '60', '90'];
const OURS = [5, 3];
const GY = 7.6;

function rng(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function createMempool(kit) {
  const root = new THREE.Group();
  const r = rng(4);
  const stat = new Builder(kit);
  const moving = [];
  const slots = [];
  for (let L = 0; L < 3; L++) for (const z of [-0.75, 0.75]) for (const x of [-3.3, -1.1, 1.1, 3.3]) slots.push(new THREE.Vector3(x, GY - 1.05 + 0.42 * L, z));
  const slabGeo = prep(new THREE.BoxGeometry(1.9, 0.34, 1.3));
  let ours = null;
  HEIGHTS.forEach((hc, ci) => {
    for (let k = 0; k < hc; k++) {
      const p = new THREE.Vector3((ci - 5) * 2.3, k * 0.52, (r() - 0.5) * 0.5);
      const isOurs = ci === OURS[0] && k === OURS[1];
      const st = isOurs ? ST.orangeP : (ci + k) % 3 ? ST.paper : ST.paper2;
      const pick = isOurs || ([2, 3, 4, 6].includes(ci) && k >= hc - 3);
      if (!pick) {
        stat.add(box(p.x, p.y, p.z, 1.9, 0.34, 1.3), st, { part: 'slab', hidden: true });
        continue;
      }
      const g = new THREE.Group();
      g.position.copy(p);
      const m = new THREE.Mesh(slabGeo, kit.flat(st));
      g.add(m, kit.edges(slabGeo, st, { hidden: false }));
      root.add(g);
      const item = { g, mat: m.material, from: p.clone(), ours: isOurs, fee: ci };
      if (isOurs) ours = item;
      else moving.push(item);
    }
  });
  stat.build(root, []);
  moving.sort((a, b) => b.fee - a.fee); // highest fee first
  moving.push(ours); // ours is picked last (lower fee rate)
  moving.forEach((m, i) => (m.to = slots[i]));

  // candidate block: wireframe box that the picked slabs pack into
  const cand = new THREE.Group();
  cand.position.set(0, GY, 0);
  const cg = new THREE.BoxGeometry(9.6, 2.9, 3.6);
  const eg = new THREE.EdgesGeometry(cg);
  const cl = new LineSegments2(new LineSegmentsGeometry().fromEdgesGeometry(eg), kit.line(0x0b0b0b, { width: 1.2, opacity: 0.7 }));
  cand.add(cl);
  root.add(cand);

  // fee axis ruler
  const ax = [-13.5, -0.3, 1.6, 13.5, -0.3, 1.6];
  HEIGHTS.forEach((_, ci) => ax.push((ci - 5) * 2.3, -0.3, 1.6, (ci - 5) * 2.3, -0.3, 2.1));
  const ag = new LineSegmentsGeometry();
  ag.setPositions(ax);
  root.add(new LineSegments2(ag, kit.line(0x0b0b0b, { width: 1, opacity: 0.6 })));

  const ticks = HEIGHTS.map((_, ci) => new THREE.Vector3((ci - 5) * 2.3, -0.3, 2.3));

  // pick 0→1: staggered flights into the candidate block; rise 0→1: the block leaves upwards
  function update(pick, rise, t) {
    const n = moving.length;
    cl.material.opacity = 0.7 * clamp(pick * 4);
    cand.position.y = GY + rise * 14;
    moving.forEach((m, i) => {
      const s = E.inOutCubic(clamp((pick - (i / n) * 0.55) / 0.42));
      m.g.position.lerpVectors(m.from, m.to, s);
      m.g.position.y += Math.sin(s * Math.PI) * 3.2 + (s >= 1 ? rise * 14 : 0);
      m.g.rotation.y = Math.sin(s * Math.PI) * 0.6;
      if (m.ours && pick <= 0) m.g.position.y += Math.sin(t * 2.2) * 0.08;
    });
    ours.mat.uniforms.uEmissive.value = 0.12 + 0.12 * Math.sin(t * 3);
  }

  return { root, update, ours: ours.g, ticks, cand };
}
