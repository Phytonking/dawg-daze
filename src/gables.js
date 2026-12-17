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
  // hint: rough outward direction; the face normal is flipped to agree with it (ring winding varies, and an
  // inward normal drew the gable faces dark against their sunlit walls)
  const tri = (a, b, c, k, hint) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; let l = Math.hypot(...n) || 1;
    if (hint && n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) l = -l;
    for (const p of [a, b, c]) push(p, [n[0] / l, n[1] / l, n[2] / l], k); };
  let n = 0;
  world.buildings.forEach((b, idx) => {
    if (b.hidden) return; const st = styleFor(b, idx); if (!st.gables) return;
    const ring = []; for (let i = 0; i < b.r.length; i += 2) ring.push([b.r[i] / 10, b.r[i + 1] / 10]);
    let A = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; }
    const s = A > 0 ? 1 : -1, eave = b.y + b.h, wallC = new THREE.Color(st.wall).multiplyScalar(0.82), /* untextured: darkened to the brick shader's average */ roofC = new THREE.Color(st.roofC ?? 0x5a6064), trimC = new THREE.Color(st.trim);
    const G = st.gables, W0 = G.w || 4.6, H0 = G.h || 3.4, D0 = G.d || 3.2, every = G.every ?? 11, E = G.ends; // every: 0 = wing-end gables only
    // convex corner between edge i and the next edge >= 1.5 m in direction dir (+1 / -1): jogs, chamfers and turret facets are skipped
    const nR = ring.length, ev = (i) => { const p = ring[(i + nR) % nR], q = ring[(i + 1 + nR) % nR]; return [q[0] - p[0], q[1] - p[1]]; };
    const convex = (i, dir) => { let j = i + dir; for (let g = 0; g < 6 && Math.hypot(...ev(j)) < 3; g++) j += dir;
      const a = dir > 0 ? ev(i) : ev(j), b = dir > 0 ? ev(j) : ev(i); return Math.sign(a[0] * b[1] - a[1] * b[0]) === s; };
    for (let i = 0; i < nR; i++) {
      const p = ring[i], q = ring[(i + 1) % nR], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      // wing ends (short wall between two convex corners): one big gable filling most of the end wall (ends: {max, f, h, d, at})
      // ends.at: outline edge indices that always get an end gable (pavilions behind turrets the corner test misses)
      const pinned = E && E.at && E.at.includes(i);
      if (pinned && (L < 6 || L > 18)) console.warn(`gables: ${b.id} edge ${i} is ${L.toFixed(1)} m, outline changed? fix ends.at`);
      const end = E && L <= (E.max || 18) && L >= 6 && (pinned || (convex(i, -1) && convex(i, 1)));
      const W = end ? L * (E.f || 0.7) : W0, H = end ? (E.h || H0 * 1.3) : H0, D = end ? (E.d || D0) : D0;
      if (!end && (!every || L < W + 4)) continue;
      const tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L, ox = tz * s, oz = -tx * s; // outward normal
      const k = end ? 1 : Math.max(1, Math.floor(L / every));
      for (let j = 0; j < k; j++) {
        const c = (j + 0.5) * L / k, cx = p[0] + tx * c + ox * 0.15, cz = p[1] + tz * c + oz * 0.15;
        const l = [cx - tx * W / 2, eave - 0.2, cz - tz * W / 2], r = [cx + tx * W / 2, eave - 0.2, cz + tz * W / 2], t = [cx, eave + H, cz];
        const back = (v) => [v[0] - ox * D, v[1], v[2] - oz * D];
        const out = [ox, 0, oz], lh = [-tx, 1, -tz], rh = [tx, 1, tz];
        tri(l, r, t, wallC, out);                                        // gable face
        tri(l, t, back(t), roofC, lh); tri(l, back(t), back(l), roofC, lh); // left slope
        tri(r, back(r), back(t), roofC, rh); tri(r, back(t), t, roofC, rh); // right slope
        const cp = 0.25; tri([l[0] - tx * cp, l[1], l[2] - tz * cp], [t[0], t[1] + cp, t[2]], t, trimC, out); tri([r[0] + tx * cp, r[1], r[2] + tz * cp], t, [t[0], t[1] + cp, t[2]], trimC, out); // coping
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
