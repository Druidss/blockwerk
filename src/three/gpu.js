import { THREE, ST, Builder, prep, box, cyl, annulus, tex, decal, drawBtc, glowTex } from './kit.js';

const MEM = [[-3.4, 2.0], [-3.4, -1.6], [3.4, 2.0], [3.4, -1.6], [-1.5, 3.55], [1.5, 3.55], [-1.5, -3.15], [1.5, -3.15]];
const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

const PART = {
  fans: 'A // LÜFTER ×3',
  shroud: 'SHROUD // Luftführung',
  heat: 'B // KÜHLKÖRPER',
  die: 'C // SHA-256-DIE',
  vrm: 'D // VRM · 14 Phasen',
  pcie: 'E // PCIe ×16',
  pcb: 'PLATINE // 12 Lagen',
  back: 'F // BACKPLATE',
};
export const GPU_PART_LABEL = PART;

function fan(kit, picks, hubTex) {
  const f = new THREE.Group();
  const rotor = new THREE.Group();
  f.add(rotor);
  const hub = prep(cyl(0, 0, 0.06, 1.35, 0.55, 32, 'z'));
  const hm = new THREE.Mesh(hub, kit.flat(ST.dark2));
  hm.userData.part = 'fans';
  picks.push(hm);
  rotor.add(hm, kit.edges(hub, ST.dark2, { hidden: false }));
  const hd = decal(hubTex, 1.9, 1.9);
  hd.position.z = 0.06 + 0.275 + 0.004;
  rotor.add(hd);
  // 9 twisted blades (same parametrisation as models.py fan())
  const pos = [];
  for (let k = 0; k < 9; k++) {
    const th = (k / 9) * Math.PI * 2;
    const A = [], B = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const r = 1.35 + 2.6 * t;
      const lead = th + (30 * t * Math.PI) / 180;
      const trail = lead + ((21 + 9 * t) * Math.PI) / 180;
      A.push([r * Math.cos(lead), r * Math.sin(lead), 0.24]);
      B.push([r * Math.cos(trail), r * Math.sin(trail), -0.2]);
    }
    for (let i = 0; i < 5; i++) pos.push(...A[i], ...A[i + 1], ...B[i + 1], ...A[i], ...B[i + 1], ...B[i]);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const bm = new THREE.Mesh(bg, kit.flat(ST.blade));
  bm.userData.part = 'fans';
  picks.push(bm);
  rotor.add(bm, kit.edges(bg, ST.blade, { threshold: 25, hidden: false, width: 1.05 }));
  const ring = prep(annulus(4.03, 4.17, 0.32, 64).translate(0, 0, -0.21));
  const rm = new THREE.Mesh(ring, kit.flat(ST.dark2));
  rm.userData.part = 'fans';
  picks.push(rm);
  f.add(rm, kit.edges(ring, ST.dark2, { hidden: false }));
  return { f, rotor };
}

export function createGPU(kit) {
  const root = new THREE.Group();
  const card = new THREE.Group();
  root.add(card);
  const L = {};
  for (const n of ['back', 'pcb', 'heat', 'shroud', 'fans']) {
    L[n] = new THREE.Group();
    card.add(L[n]);
  }
  const picks = [];

  // ---- backplate
  new Builder(kit).add(box(0, 0, -2.52, 28.2, 11.4, 0.16), ST.dark2, { part: 'back' }).build(L.back, picks);
  const bpT = tex(1400, 560, (g) => {
    g.fillStyle = 'rgba(240,237,230,0.8)';
    g.font = '500 48px "IBM Plex Mono"';
    g.fillText('BLOCKWERK  /  HASHWERK-01', 60, 60);
    g.fillStyle = 'rgba(166,170,173,0.7)';
    g.font = '400 40px "IBM Plex Mono"';
    g.fillText('SHA-256 · REV.B · 0x0000…', 60, 132);
    g.fillStyle = 'rgba(166,170,173,0.45)';
    g.font = '400 64px "IBM Plex Mono"';
    for (let i = 0; i < 25; i++) g.fillText('/', 60 + 52 * i, 320);
  });
  const bpD = decal(bpT, 28.2, 11.4);
  bpD.position.set(0, 0, -2.52 + 0.083);
  L.back.add(bpD);

  // ---- PCB + components
  const pb = new Builder(kit);
  pb.add(box(0, 0, -2.12, 27.4, 10.6, 0.16), ST.dark2, { part: 'pcb' });
  pb.add(box(9.6, 5.75, -1.7, 4.4, 1.1, 0.8), ST.dark, { part: 'pcb', hidden: false });
  pb.add(box(-14.3, 0.3, -0.55, 0.25, 12.6, 4.1), ST.metal, { part: 'pcb', hidden: false });
  pb.add(box(-3, 0.2, -1.98, 5, 5, 0.12), ST.dark, { part: 'pcb', hidden: false });
  for (const [dx, dy] of MEM) pb.add(box(-3 + dx, 0.2 + dy, -1.97, 1.3, 1.0, 0.14), ST.dark2, { part: 'pcb', hidden: false });
  for (const x of linspace(3.4, 11.8, 7)) {
    pb.add(box(x, 1.8, -1.69, 1, 1, 0.7), ST.dark, { part: 'vrm', hidden: false });
    pb.add(box(x, -0.9, -1.69, 1, 1, 0.7), ST.dark, { part: 'vrm', hidden: false });
    pb.add(cyl(x, -3.4, -1.69, 0.33, 0.7, 14, 'z'), ST.metal, { part: 'vrm', threshold: 28, hidden: false });
  }
  pb.add(box(-3.5, -5.75, -2.12, 10.5, 0.9, 0.16), ST.orange, { part: 'pcie', hidden: false });
  pb.build(L.pcb, picks);
  const fT = tex(1050, 90, (g) => {
    g.fillStyle = 'rgba(11,11,11,0.75)';
    for (let i = 0; i < 40; i++) g.fillRect(18 + 26 * i, 12, 9, 66);
  });
  const fD = decal(fT, 10.5, 0.9);
  fD.position.set(-3.5, -5.75, -2.12 + 0.083);
  L.pcb.add(fD);

  // ---- SHA-256 die (animated separately)
  const dieG = new THREE.Group();
  L.pcb.add(dieG);
  const dieGeo = prep(new THREE.BoxGeometry(2.6, 2.6, 0.24));
  const dieMat = kit.flat(ST.die);
  const dieMesh = new THREE.Mesh(dieGeo, dieMat);
  dieMesh.userData.part = 'die';
  picks.push(dieMesh);
  dieG.add(dieMesh, kit.edges(dieGeo, ST.die, { hidden: false }));
  const dT = tex(520, 520, (g) => {
    g.fillStyle = 'rgba(11,11,11,0.9)';
    g.font = '500 120px "IBM Plex Mono"';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('SHA', 260, 205);
    g.fillText('256', 260, 325);
  });
  const dD = decal(dT, 2.6, 2.6);
  dD.position.z = 0.123;
  dieG.add(dD);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(11, 11, 1);
  glow.renderOrder = 10;
  dieG.add(glow);

  // ---- heatsink: base, 46 fins, 4 heatpipes
  const hb = new Builder(kit);
  hb.add(box(0, 0, -1.68, 26.6, 9.9, 0.18), ST.metal, { part: 'heat' });
  for (const x of linspace(-13, 13, 46)) hb.add(box(x, 0, -0.42, 0.09, 9.8, 2.3), ST.dark2, { part: 'heat', threshold: 40, hidden: false });
  for (const y of [-2.7, -0.9, 0.9, 2.7]) hb.add(cyl(0.6, y, -1.0, 0.3, 28.6, 12, 'x'), ST.metal, { part: 'heat', threshold: 28, hidden: false });
  hb.build(L.heat, picks);

  // ---- shroud plate with 3 fan openings
  const sh = new THREE.Shape();
  sh.moveTo(-13.65, -5.2);
  sh.lineTo(13.65, -5.2);
  sh.lineTo(13.65, 5.2);
  sh.lineTo(-13.65, 5.2);
  sh.closePath();
  for (const cx of [-9.1, 0, 9.1]) {
    const h = new THREE.Path();
    h.absarc(cx, 0, 4.15, 0, Math.PI * 2, true);
    sh.holes.push(h);
  }
  const sb = new Builder(kit);
  sb.add(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false, curveSegments: 48 }).translate(0, 0, 0.95), ST.dark, { part: 'shroud' });
  sb.add(box(10.6, 4.65, 1.5, 5.6, 0.7, 0.06), ST.dark2, { part: 'shroud', hidden: false });
  sb.add(box(0, -4.95, 1.48, 27.0, 0.14, 0.05), ST.orange, { part: 'shroud', hidden: false });
  sb.build(L.shroud, picks);
  const pT = tex(1120, 140, (g) => {
    g.fillStyle = 'rgba(240,237,230,0.86)';
    g.font = '500 64px "IBM Plex Mono"';
    g.textBaseline = 'middle';
    g.fillText('HASHWERK·01 // 120 MH/s', 30, 72);
  });
  const pD = decal(pT, 5.6, 0.7);
  pD.position.set(10.6, 4.65, 1.5 + 0.032);
  L.shroud.add(pD);

  // ---- fans
  const hubTex = tex(400, 400, (g) => drawBtc(g, 400, 'rgba(240,237,230,0.82)'));
  const rotors = [-9.1, 0, 9.1].map((cx) => {
    const { f, rotor } = fan(kit, picks, hubTex);
    f.position.set(cx, 0, 1.15);
    L.fans.add(f);
    return rotor;
  });

  const anchors = {
    fans: [L.fans, new THREE.Vector3(9.1, 0, 1.49)],
    heat: [L.heat, new THREE.Vector3(6.0, -4.9, 0.73)],
    die: [dieG, new THREE.Vector3(0, 0, 0.12)],
    vrm: [L.pcb, new THREE.Vector3(7.6, -0.9, -1.34)],
    pcie: [L.pcb, new THREE.Vector3(-3.5, -5.75, -2.04)],
    back: [L.back, new THREE.Vector3(8.0, -5.7, -2.44)],
    socket: [L.pcb, new THREE.Vector3(-3, 0.2, -1.92)],
  };
  const anchorWorld = (name, out = new THREE.Vector3()) => {
    const [o, p] = anchors[name];
    return o.localToWorld(out.copy(p));
  };

  function setState({ flat = 0, explode = 0, chip = 0, fan: fanA = 0 }) {
    card.rotation.x = (-Math.PI / 2) * flat;
    const H = { back: -9 * explode, pcb: -4.8 * explode, heat: 0, shroud: 5 * explode, fans: 8.8 * explode };
    for (const k in H) L[k].position.set(0, 0.34 * H[k], H[k]);
    dieG.position.set(-3 - 8.6 * chip, 0.2 - 9.0 * chip, -1.82 + 13.5 * chip);
    const sc = (2.6 + 0.8 * chip) / 2.6;
    dieG.scale.set(sc, sc, 1);
    dieMat.uniforms.uEmissive.value = chip;
    glow.material.opacity = Math.min(1, chip * 1.25) * 0.95;
    rotors.forEach((r, i) => (r.rotation.z = fanA + i * 0.7));
    root.updateMatrixWorld(true);
  }

  return { root, card, L, picks, anchorWorld, setState, labels: PART };
}
