// Pedestrian bridges from OSM (highway=footway/steps/path/cycleway + bridge=yes): concrete deck between the ground
// heights at the bridge's two ends, side railings, piers where the drop below is real, a canopy when covered=yes.
// Every deck segment is registered in world.surfaces so the player can walk over it (and under it on the road).
import * as THREE from 'three';
import { makeLit } from './shared.js';
import { ground } from './data.js';

export function buildBridges(scene, world) {
  const surfaces = (world.surfaces ||= []);
  const C = { deck: new THREE.Color(0xbdb8ae), side: new THREE.Color(0x9c978e), rail: new THREE.Color(0x3a3f44), roof: new THREE.Color(0x5b6268) };
  const tri = [], triCol = [];
  const quad = (a, b, c, d, color) => {
    for (const p of [a, b, c, a, c, d]) { tri.push(p.x, p.y, p.z); triCol.push(color.r, color.g, color.b); }
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // ---- deck heights for elevated walkway chains ----
  const ways = world.roads.filter((r) => r.k !== 'road' && (r.b || r.ly >= 1));
  const P = (r) => { const pts = []; for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i] / 10, r.p[i + 1] / 10]); return pts; };
  const key = (p) => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10);
  const segX = (a, b, c, d) => { const d1 = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(d1) < 1e-9) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / d1, u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / d1; return t > 0 && t < 1 && u > 0 && u < 1 ? [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] : null; };
  const roadsK = world.roads.filter((r) => r.k === 'road' && !r.b).map(P);
  const H = new Map();
  for (const r of ways) {
    if (!r.b) continue;
    const pts = P(r); let need = -1e9;
    for (let i = 0; i + 1 < pts.length; i++) for (const rp of roadsK) for (let j = 0; j + 1 < rp.length; j++) {
      const hit = segX(pts[i], pts[i + 1], rp[j], rp[j + 1]); if (hit) need = Math.max(need, ground(hit[0], hit[1]) + 5.2);
    }
    if (need > -1e9) { const d = Math.max(need, ground(...pts[0]), ground(...pts.at(-1))); r._deck = d; H.set(key(pts[0]), Math.max(H.get(key(pts[0])) ?? -1e9, d)); H.set(key(pts.at(-1)), Math.max(H.get(key(pts.at(-1))) ?? -1e9, d)); }
  }
  // propagate along connected elevated ways (steps / ramps / layer=1 walkways): known end -> ground at the far end
  for (let pass = 0; pass < 4; pass++) for (const r of ways) {
    if (r._deck !== undefined) continue;
    const pts = P(r), ka = key(pts[0]), kb = key(pts.at(-1));
    if (H.has(ka) && !H.has(kb)) { r._ya = H.get(ka); r._yb = ground(...pts.at(-1)); }
    else if (H.has(kb) && !H.has(ka)) { r._yb = H.get(kb); r._ya = ground(...pts[0]); }
    else if (H.has(ka) && H.has(kb)) { r._ya = H.get(ka); r._yb = H.get(kb); }
  }
  let n = 0;
  for (const r of ways) {
    const pts = P(r);
    if (pts.length < 2) continue;
    let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); }
    if (L < 2) continue;
    const yA = r._deck ?? r._ya ?? ground(pts[0][0], pts[0][1]), yB = r._deck ?? r._yb ?? ground(pts.at(-1)[0], pts.at(-1)[1]);
    const deckY = (s) => yA + (yB - yA) * (s / L);
    // only draw walkways that actually leave the ground somewhere
    let lift = 0; for (let i = 0; i < pts.length; i++) lift = Math.max(lift, deckY(acc[i]) - ground(pts[i][0], pts[i][1]));
    for (let i = 0; i + 1 < pts.length; i++) { const x = (pts[i][0] + pts[i + 1][0]) / 2, z = (pts[i][1] + pts[i + 1][1]) / 2; lift = Math.max(lift, deckY((acc[i] + acc[i + 1]) / 2) - ground(x, z)); }
    if (lift < 1.0) continue;
    let minClear = lift;
    const w = (r._deck !== undefined ? Math.max(4.6, r.w + 1.2) : Math.max(2.2, r.w + 0.6)) / 2;
    n++;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const dx = x1 - x0, dz = z1 - z0, sl = Math.hypot(dx, dz); if (sl < 0.05) continue;
      const nx = -dz / sl * w, nz = dx / sl * w;
      // deck sits on top of terrain where the ground rises above the straight ramp (approach ends)
      const y0 = Math.max(deckY(acc[i]), ground(x0, z0) + 0.05), y1 = Math.max(deckY(acc[i + 1]), ground(x1, z1) + 0.05);
      const a = V(x0 + nx, y0, z0 + nz), b = V(x0 - nx, y0, z0 - nz), c = V(x1 - nx, y1, z1 - nz), d = V(x1 + nx, y1, z1 + nz);
      quad(a, d, c, b, C.deck);                                              // top
      const th = r._deck !== undefined ? 1.2 : 0.55;
      quad(V(a.x, a.y - th, a.z), V(d.x, d.y - th, d.z), d, a, C.side);  // sides
      quad(b, c, V(c.x, c.y - th, c.z), V(b.x, b.y - th, b.z), C.side);
      quad(V(a.x, a.y - th, a.z), V(b.x, b.y - th, b.z), V(c.x, c.y - th, c.z), V(d.x, d.y - th, d.z), C.side); // underside
      // railings: posts every ~2.5 m + a top rail, both sides
      for (const sgn of [1, -1]) {
        const ex = nx * sgn * 0.97, ez = nz * sgn * 0.97;
        const r0 = V(x0 + ex, y0 + 1.05, z0 + ez), r1 = V(x1 + ex, y1 + 1.05, z1 + ez);
        const off = V(-dz / sl * 0.05 * sgn, 0, dx / sl * 0.05 * sgn);
        quad(r0, r1, V(r1.x, r1.y - 0.09, r1.z), V(r0.x, r0.y - 0.09, r0.z), C.rail);
        for (let s = 0; s <= sl; s += 5) {
          const t = s / sl, px = x0 + dx * t + ex, pz = z0 + dz * t + ez, py = y0 + (y1 - y0) * t;
          const hw = 0.04;
          quad(V(px - hw, py, pz), V(px + hw, py, pz), V(px + hw, py + 1.05, pz), V(px - hw, py + 1.05, pz), C.rail);
        }
      }
      // canopy for covered walkways
      if (r.cov) {
        const h = 2.9, e = 0.3;
        const ca = V(a.x + nx / w * e, y0 + h, a.z + nz / w * e), cb = V(b.x - nx / w * e, y0 + h, b.z - nz / w * e), cc = V(c.x - nx / w * e, y1 + h, c.z - nz / w * e), cd = V(d.x + nx / w * e, y1 + h, d.z + nz / w * e);
        quad(ca, cd, cc, cb, C.roof); quad(cb, cc, cd, ca, C.roof);
      }
      // piers at segment starts where the drop is more than 2.5 m
      for (const [px, pz, py] of [[x0, z0, y0], [x1, z1, y1]]) {
        const gy = ground(px, pz); if (py - gy < 2.5) continue;
        const s = 0.45;
        for (const [ux, uz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const vx = -uz, vz = ux;
          quad(V(px + ux * s + vx * s, gy - 0.5, pz + uz * s + vz * s), V(px + ux * s - vx * s, gy - 0.5, pz + uz * s - vz * s), V(px + ux * s - vx * s, py - th, pz + uz * s - vz * s), V(px + ux * s + vx * s, py - th, pz + uz * s + vz * s), C.side);
        }
      }
      surfaces.push({ seg: [x0, z0, x1, z1], w: w + 0.6, y0, y1, name: r.n || 'footbridge' });
    }
    void minClear;
  }
  // ---------------- road bridges (University Bridge, Portage Bay Viaduct, NE 45th St viaduct...) ----------------
  // Chains of bridged road segments with the same name; deck interpolated between the chain's end grounds, kept at
  // least 9.5 m over water (University Bridge clears Portage Bay by ~30 ft) and 5.2 m over crossed roads.
  const WATER = world.height.water;
  const isW = (x, z) => (world.isWater ? world.isWater(x, z) : false);
  const roadB = world.roads.filter((r) => r.b && r.k === 'road' && !/Montlake Boulevard/.test(r.n || ''));
  const used = new Set();
  const chains = [];
  for (const r of roadB) {
    if (used.has(r)) continue;
    let pts = P(r); used.add(r);
    let grew = true;
    while (grew) {
      grew = false;
      for (const q of roadB) {
        if (used.has(q) || (q.hw || '').startsWith('motorway') !== (r.hw || '').startsWith('motorway')) continue;
        const qp = P(q), A0 = key(pts[0]), A1 = key(pts.at(-1)), B0 = key(qp[0]), B1 = key(qp.at(-1));
        if (A1 === B0) pts = pts.concat(qp.slice(1)); else if (A1 === B1) pts = pts.concat(qp.reverse().slice(1));
        else if (A0 === B1) pts = qp.concat(pts.slice(1)); else if (A0 === B0) pts = qp.reverse().concat(pts.slice(1)); else continue;
        used.add(q); grew = true;
      }
    }
    chains.push({ r, pts });
  }
  const steel = new THREE.Color(0x6f9468), conc = new THREE.Color(0xb3ada3), concD = new THREE.Color(0x8f8a82), asphalt = new THREE.Color(0x55565a), win = new THREE.Color(0x2a3338);
  const boxQ = (cx, cz, ux, uz, hw, hd, y0, y1, color) => {
    const vx = -uz, vz = ux; const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [cx + ux * a + vx * b, cz + uz * a + vz * b]);
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; quad(V(p[0], y0, p[1]), V(q[0], y0, q[1]), V(q[0], y1, q[1]), V(p[0], y1, p[1]), color); }
    quad(V(c[0][0], y1, c[0][1]), V(c[1][0], y1, c[1][1]), V(c[2][0], y1, c[2][1]), V(c[3][0], y1, c[3][1]), color);
  };
  for (const { r, pts } of chains) {
    if (pts.length < 2) continue;
    let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); }
    if (L < 8) continue;
    const motor = r.hw && r.hw.startsWith('motorway');
    const yA = ground(...pts[0]), yB = ground(...pts.at(-1));
    // sample along the chain every 4 m: water / crossed-road requirements
    const S = []; for (let s = 0; s <= L; s += 4) { let i = 0; while (i < acc.length - 2 && acc[i + 1] < s) i++; const t = (s - acc[i]) / Math.max(1e-6, acc[i + 1] - acc[i]); const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; S.push({ s, x, z, w: isW(x, z), g: ground(x, z) }); }
    const waterRun = S.filter((q) => q.w);
    const needW = waterRun.length ? WATER + (motor ? 14 : 9.5) : -1e9;
    const deckY = (s) => { const base = yA + (yB - yA) * (s / L); return Math.max(base, needW > -1e9 ? Math.min(needW, Math.max(yA, yB)) : base); };
    // smooth approach ramps into the water clearance
    const yAt = (s) => { let y = deckY(s); if (needW > -1e9) { const ramp = Math.min(s, L - s) / 60; const base = yA + (yB - yA) * (s / L); y = base + (Math.max(base, needW) - base) * Math.min(1, ramp); } return y; };
    let lift = 0; for (const q of S) lift = Math.max(lift, yAt(q.s) - q.g);
    if (lift < 1.5) continue;
    n++;
    const hw = (r.w + (motor ? 2 : 4)) / 2, th = motor ? 2.2 : 1.6;
    // bascule span: the channel (longest water run) on non-motorway bridges
    let b0 = -1, b1 = -1;
    if (!motor && waterRun.length) {
      let best = [0, 0], cur = null;
      for (const q of S) { if (q.w) { if (!cur) cur = [q.s, q.s]; cur[1] = q.s; if (cur[1] - cur[0] > best[1] - best[0]) best = cur.slice(); } else cur = null; }
      const mid = (best[0] + best[1]) / 2, half = Math.min(33, (best[1] - best[0]) / 2 + 4);
      b0 = mid - half; b1 = mid + half;
    }
    const at = (s) => { let i = 0; while (i < acc.length - 2 && acc[i + 1] < s) i++; const t = (s - acc[i]) / Math.max(1e-6, acc[i + 1] - acc[i]); const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dz) || 1; return { x: pts[i][0] + dx * t, z: pts[i][1] + dz * t, ux: dx / l, uz: dz / l }; };
    const STEP = 4;
    for (let s = 0; s < L - 0.01; s += STEP) {
      const s2 = Math.min(L, s + STEP), A = at(s), B = at(s2), ya = yAt(s), yb = yAt(s2);
      const nxA = -A.uz * hw, nzA = A.ux * hw, nxB = -B.uz * hw, nzB = B.ux * hw;
      const inSpan = s >= b0 && s2 <= b1;
      const a = V(A.x + nxA, ya, A.z + nzA), b = V(A.x - nxA, ya, A.z - nzA), c = V(B.x - nxB, yb, B.z - nzB), d = V(B.x + nxB, yb, B.z + nzB);
      quad(a, d, c, b, asphalt);
      // girder depth: arched (deep at the piers, shallow mid-span) on the bascule leaves, flat elsewhere
      const depth = (ss) => inSpan ? 1.3 + 4.2 * Math.pow(Math.abs(((ss - b0) / (b1 - b0)) * 2 - 1), 1.6) : th;
      const col = inSpan ? steel : conc;
      quad(V(a.x, ya - depth(s), a.z), V(d.x, yb - depth(s2), d.z), d, a, col);
      quad(b, c, V(c.x, yb - depth(s2), c.z), V(b.x, ya - depth(s), b.z), col);
      quad(V(a.x, ya - depth(s), a.z), V(b.x, ya - depth(s), b.z), V(c.x, yb - depth(s2), c.z), V(d.x, yb - depth(s2), d.z), inSpan ? steel : concD);
      // parapets: concrete walls on viaducts, open green steel rails on the bascule
      for (const sg of [1, -1]) {
        const p0 = sg > 0 ? a : b, p1 = sg > 0 ? d : c;
        const hgt = inSpan ? 1.1 : 0.95;
        if (sg > 0) quad(p0, p1, V(p1.x, p1.y + hgt, p1.z), V(p0.x, p0.y + hgt, p0.z), inSpan ? steel : conc);
        else quad(p1, p0, V(p0.x, p0.y + hgt, p0.z), V(p1.x, p1.y + hgt, p1.z), inSpan ? steel : conc);
      }
      // overhead lamp arms on the bascule every ~16 m (the green inverted-L arms in the photos)
      if (inSpan && Math.floor(s / 16) !== Math.floor(s2 / 16)) for (const sg of [1, -1]) {
        const px = A.x + sg * nxA * 0.98, pz = A.z + sg * nzA * 0.98;
        boxQ(px, pz, A.ux, A.uz, 0.15, 0.15, ya, ya + 6.5, steel);
        const ex = -sg * nxA / hw * 2.2, ez = -sg * nzA / hw * 2.2;
        boxQ(px + ex / 2, pz + ez / 2, -A.uz * sg, A.ux * sg, 1.2, 0.12, ya + 6.2, ya + 6.5, steel);
      }
      // columns under the viaducts every ~24 m where the drop is real (not under the bascule)
      if (!inSpan && Math.floor(s / 24) !== Math.floor(s2 / 24)) {
        const gy = Math.max(ground(A.x, A.z), WATER - 1);
        if (ya - th - gy > 3) for (const off of [-0.55, 0.55]) boxQ(A.x + nxA * off, A.z + nzA * off, A.ux, A.uz, 0.9, 0.9, gy - 1, ya - th, conc);
      }
      surfaces.push({ seg: [A.x, A.z, B.x, B.z], w: hw - 0.2, y0: ya, y1: yb, name: r.n || 'bridge' });
    }
    // bascule piers + operator houses at both ends of the span
    if (b0 >= 0) for (const [sp, side] of [[b0, -1], [b1, 1]]) {
      const P0 = at(sp), y = yAt(sp);
      const pc = { x: P0.x + P0.ux * side * 6, z: P0.z + P0.uz * side * 6 };
      boxQ(pc.x, pc.z, P0.ux, P0.uz, 7, hw + 2.5, WATER - 3, y - 0.2, concD);
      // operator house on the downstream corner, plus a smaller one opposite
      for (const [o, sz, hgt] of [[1, 3.2, 7.5], [-1, 2.4, 4.5]]) {
        const hx = pc.x - P0.uz * (hw + 1.2) * o, hz = pc.z + P0.ux * (hw + 1.2) * o;
        boxQ(hx, hz, P0.ux, P0.uz, sz, 2.6, y - 0.2, y + hgt, conc);
        boxQ(hx - P0.uz * 2.62 * o, hz + P0.ux * 2.62 * o, P0.ux, P0.uz, sz * 0.8, 0.05, y + hgt * 0.55, y + hgt * 0.85, win);
        boxQ(hx, hz, P0.ux, P0.uz, sz + 0.3, 2.9, y + hgt, y + hgt + 0.5, concD);
      }
    }
  }

  if (!tri.length) return { count: 0 };
  // one mesh per 400 m cell (by triangle centroid) so the camera and sun-shadow frustums can cull them: as a single
  // mesh every bridge in the city was drawn twice a frame (~53k tris) wherever the player stood
  const CELL = 400, cells = new Map();
  for (let t = 0; t < tri.length; t += 9) {
    const k = Math.floor((tri[t] + tri[t + 3] + tri[t + 6]) / 3 / CELL) + ',' + Math.floor((tri[t + 2] + tri[t + 5] + tri[t + 8]) / 3 / CELL);
    let c = cells.get(k); if (!c) cells.set(k, c = { p: [], c: [] });
    for (let q = 0; q < 9; q++) { c.p.push(tri[t + q]); c.c.push(triCol[t + q]); }
  }
  const mat = makeLit({ vcol: true, side: THREE.DoubleSide });
  const mesh = new THREE.Group(); mesh.name = 'bridges';
  for (const c of cells.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c.c, 3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; mesh.add(m);
  }
  scene.add(mesh);
  return { count: n, tris: tri.length / 9 };
}
