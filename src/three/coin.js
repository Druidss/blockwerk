import { THREE, ST, prep, annulus, tex, decal, drawBtc } from './kit.js';
import { rad } from '../lib/util.js';

function faceTex() {
  return tex(900, 900, (g) => {
    drawBtc(g, 900, 'rgba(11,11,11,0.92)', 'rgba(11,11,11,0.59)');
    const txt = 'BLOCK 840.000 · SUBVENTION 3,125 BTC · ';
    const all = txt + txt;
    g.fillStyle = 'rgba(11,11,11,0.78)';
    g.font = '500 34px "IBM Plex Mono"';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < all.length; i++) {
      const a = rad(-90 + (i * 360) / all.length);
      g.save();
      g.translate(450 + 405 * Math.cos(a), 450 + 405 * Math.sin(a));
      g.rotate(a + Math.PI / 2);
      g.fillText(all[i], 0, 0);
      g.restore();
    }
  });
}

// coin axis = local z; root → flip → spin → tilt → parts (tilt = Rz(8°)·Ry(−32°)·Rx(28°) as in models.py)
export function createCoin(kit) {
  const root = new THREE.Group();
  const flip = new THREE.Group();
  const spin = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(flip);
  flip.add(spin);
  spin.add(tilt);
  tilt.rotation.set(rad(28), rad(-32), rad(8), 'ZYX');

  const n = 120;
  const s = new THREE.Shape();
  for (let i = 0; i < n; i++) {
    const r = i % 2 ? 4.9 : 5.0;
    const a = (i / n) * Math.PI * 2;
    if (i === 0) s.moveTo(r * Math.cos(a), r * Math.sin(a));
    else s.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  s.closePath();
  const body = prep(new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -0.45));
  const mat = kit.flat(ST.orange);
  tilt.add(new THREE.Mesh(body, mat));
  tilt.add(kit.edges(body, ST.orange, { threshold: 8, hidden: false, width: 1.05 }));

  for (const z of [0.45, -0.59]) {
    const rim = prep(annulus(4.45, 4.75, 0.14, 96).translate(0, 0, z));
    tilt.add(new THREE.Mesh(rim, mat));
    tilt.add(kit.edges(rim, ST.orange, { threshold: 8, hidden: false, width: 1.05 }));
  }

  const t = faceTex();
  const side = 5 * Math.SQRT2;
  const front = decal(t, side, side);
  front.position.z = 0.452;
  const back = decal(t, side, side);
  back.position.z = -0.452;
  back.rotation.y = Math.PI;
  tilt.add(front, back);

  return { root, flip, spin, tilt, mat };
}
