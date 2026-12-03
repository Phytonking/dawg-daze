// Cross-gables for Tudor/Collegiate-Gothic halls (style.gables): front-facing gabled bays set into the eave line of
// long outer walls, the silhouette that reads as Hansee, Lewis/Clark and the Quad halls from the paths. Each bay is a
// triangular gable face in wall colour, a stone coping edge and two slate slopes running back into the main roof.
// One draw call for all of them.
import * as THREE from 'three';
import { makeLit } from './shared.js';
import { styleFor } from './styles.js';

export function buildGables(scene, world) {
  const pos = [], nrm = [], col = [];
  const C = new THREE.Color(), push = (p, n, c) => { pos.push(...p); nrm.push(...n); col.push(c.r, c.g, c.b); };
  const tri = (a, b, c, k) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1;
    for (const p of [a, b, c]) push(p, [n[0] / l, n[1] / l, n[2] / l], k); };
  let n = 0;
  world.buildings.forEach((b, idx) => {
    if (b.hidden) return; const st = styleFor(b, idx); if (!st.gables) return;
    const ring = []; for (let i = 0; i < b.r.length; i += 2) ring.push([b.r[i] / 10, b.r[i + 1] / 10]);
    let A = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; }
    const s = A > 0 ? 1 : -1, eave = b.y + b.h, wallC = new THREE.Color(st.wall), roofC = new THREE.Color(st.roofC ?? 0x5a6064), trimC = new THREE.Color(st.trim);
    const W = st.gables.w || 4.6, H = st.gables.h || 3.4, D = st.gables.d || 3.2, every = st.gables.every || 11;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < W + 4) continue;
      const tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L, ox = tz * s, oz = -tx * s; // outward normal
      const k = Math.max(1, Math.floor(L / every));
      for (let j = 0; j < k; j++) {
        const c = (j + 0.5) * L / k, cx = p[0] + tx * c + ox * 0.15, cz = p[1] + tz * c + oz * 0.15;
        const l = [cx - tx * W / 2, eave - 0.2, cz - tz * W / 2], r = [cx + tx * W / 2, eave - 0.2, cz + tz * W / 2], t = [cx, eave + H, cz];
        const back = (v) => [v[0] - ox * D, v[1], v[2] - oz * D];
        tri(l, r, t, wallC);                                   // gable face
        tri(l, t, back(t), roofC); tri(l, back(t), back(l), roofC); // left slope
        tri(r, back(r), back(t), roofC); tri(r, back(t), t, roofC); // right slope
        const cp = 0.25; tri([l[0] - tx * cp, l[1], l[2] - tz * cp], [t[0], t[1] + cp, t[2]], t, trimC); tri([r[0] + tx * cp, r[1], r[2] + tz * cp], t, [t[0], t[1] + cp, t[2]], trimC); // coping
        n++;
      }
    }
  });
  if (!n) return 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, makeLit({ vcol: true, side: THREE.DoubleSide })); m.name = 'gables'; m.userData.noCollide = true; scene.add(m);
  return n;
}
