// North campus dressing: Denny Field's artificial turf, the red-brick pedestrian spine between the new north-campus
// residence halls (Little Canoe Channel NE / NE Chelan Lane), boulders by Spratlen Hall, and the weeping willows on
// the lawn south of Denny Field. Two draw calls: one vertex-coloured static mesh + one instanced willow mesh.
// Reference (viewed, never shipped): Commons "Denny Field 2021.jpg" (bright green synthetic turf, white lines,
// Hansee's Tudor gables behind); Mapillary 1352112183143811 (2025: red-brown herringbone brick plaza between charcoal /
// wood-tone halls, granite boulders), 1296063432020785 and 2214191592415710 (2025: weeping willows on the lawn toward
// Hansee Hall). Willow and boulder positions are approximate (read from those photos' viewpoints, not surveyed).

export default {
  name: 'North campus dressing',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, world, ground, spatial, rng } = ctx;
    const R = rng(1903);
    const P = [], N = [], C = [];
    const col = (h, k = 1) => [((h >> 16) & 255) / 255 * k, ((h >> 8) & 255) / 255 * k, (h & 255) / 255 * k];
    const tri = (a, b, c, cc) => { // world-space tri, facing up (fixes winding)
      const cr = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
      const v = cr < 0 ? [a, b, c] : [a, c, b];
      for (const p of v) { P.push(...p); N.push(0, 1, 0); C.push(...cc); }
    };
    const at = (x, z, y) => [x, ground(x, z) + y, z];

    // ------------------------------------------------------------ Denny Field turf (court polygon from OSM)
    const court = world.areas.find((a) => {
      if (a.k !== 'court') return false; let cx = 0, cz = 0; const n = a.r.length / 2;
      for (let i = 0; i < a.r.length; i += 2) { cx += a.r[i] / 10 / n; cz += a.r[i + 1] / 10 / n; }
      return Math.abs(cx - 267) < 30 && Math.abs(cz + 431) < 30;
    });
    if (court) {
      const ring = []; for (let i = 0; i < court.r.length; i += 2) ring.push([court.r[i] / 10, court.r[i + 1] / 10]);
      const pip = (x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
      // triangulate, then subdivide twice so the sheet follows the terrain
      const tris = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []).map((t) => t.map((i) => ring[i]));
      let list = tris;
      for (let s = 0; s < 3; s++) {
        const nx = [];
        for (const [a, b, c] of list) { const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; const ab = m(a, b), bc = m(b, c), ca = m(c, a); nx.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]); }
        list = nx;
      }
      // two-tone mowing stripes along the field's long axis (synthetic turf is laid in rolls)
      const ax = Math.atan2(-404.8 + 452.0, 325.8 - 275.7), ux = Math.cos(ax), uz = Math.sin(ax);
      for (const t of list) {
        const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cz = (t[0][1] + t[1][1] + t[2][1]) / 3;
        const band = Math.floor((cx * ux + cz * uz) / 5) & 1;
        void band; tri(at(...t[0], 0.07), at(...t[1], 0.07), at(...t[2], 0.07), col(0x4e9842));
      }
      // white boundary 1.6 m inside the edge, as thin strips along each edge
      let A = 0; for (let i = 0; i < ring.length; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length]; A += x0 * z1 - x1 * z0; }
      const inward = A > 0 ? 1 : -1, W = 0.14, INS = 1.6, white = col(0xeeeeea);
      for (let i = 0; i < ring.length; i++) {
        const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length]; const L = Math.hypot(x1 - x0, z1 - z0); if (L < 6) continue;
        const tx = (x1 - x0) / L, tz = (z1 - z0) / L, nx = -tz * inward, nz = tx * inward;
        for (let s = INS; s < L - INS; s += 3) {
          const s2 = Math.min(s + 3, L - INS);
          const p = (u, w) => [x0 + tx * u + nx * w, z0 + tz * u + nz * w];
          const a = p(s, INS), b = p(s2, INS), c = p(s2, INS + W), d = p(s, INS + W);
          if (!pip(...a) || !pip(...c)) continue;
          tri(at(...a, 0.1), at(...b, 0.1), at(...c, 0.1), white); tri(at(...a, 0.1), at(...c, 0.1), at(...d, 0.1), white);
        }
      }
    }

    // ------------------------------------------------------------ red-brick spine between the north-campus halls
    const spine = [];
    for (const r of world.roads) if (r.k === 'mall' && /Little Canoe Channel|Chelan Lane/.test(r.n || '')) {
      const pts = []; for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i] / 10, r.p[i + 1] / 10]);
      if (pts.some(([x, z]) => x > 270 && x < 420 && z > -480 && z < -320)) spine.push({ pts, w: /Chelan/.test(r.n) ? 9 : 14 });
    }
    const BR = [0x74463c, 0x6f4339, 0x784a3f, 0x72463d];
    for (const { pts, w } of spine) {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue;
        const tx = (x1 - x0) / L, tz = (z1 - z0) / L, nx = -tz, nz = tx;
        const S = 1.5; // 1.5 m tiles, low contrast, alternating brick tones read as a laid pattern at a distance
        for (let u = -1; u < L + 1; u += S) for (let v = -w / 2; v < w / 2 - 0.01; v += S) {
          const p = (a, b) => [x0 + tx * a + nx * b, z0 + tz * a + nz * b];
          const a = p(u, v), b = p(u + S, v), c = p(u + S, v + S), d = p(u, v + S);
          const mc = p(u + S / 2, v + S / 2);
          if (!spatial.nearestBuilding(mc[0], mc[1], 15)) continue; // brick only between the halls; lawn edges stay
          const k = BR[(Math.floor(u / S) + Math.floor(v / S) * 3 + (R() < 0.15 ? 1 : 0)) & 3];
          const cc = col(k, 0.97 + R() * 0.06);
          tri(at(...a, 0.06), at(...b, 0.06), at(...c, 0.06), cc); tri(at(...a, 0.06), at(...c, 0.06), at(...d, 0.06), cc);
        }
      }
    }

    // ------------------------------------------------------------ granite boulders along the spine (approximate)
    const boulder = (x, z, r) => {
      const g0 = new THREE.IcosahedronGeometry(r, 0), g = g0.index ? g0.toNonIndexed() : g0; const p = g.attributes.position;
      const sy = 0.55 + R() * 0.2, rot = R() * 6.28, cs = Math.cos(rot), sn = Math.sin(rot), y0 = ground(x, z) - r * 0.2;
      const shade = 0.85 + R() * 0.2, cc = col(0x9a9890, shade);
      for (let i = 0; i < p.count; i += 3) {
        const v = [0, 1, 2].map((j) => { const px = p.getX(i + j) * (1 + R() * 0.15), py = p.getY(i + j) * sy, pz = p.getZ(i + j); return [x + px * cs - pz * sn, y0 + py + r * sy, z + px * sn + pz * cs]; });
        const [a, b, c] = v; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1;
        for (const q of v) { P.push(...q); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(...cc); }
      }
      if (spatial.addCircle) spatial.addCircle(x, z, r * 0.9, r);
    };
    for (const [x, z, r] of [[318, -432, 0.9], [321, -429, 0.6], [314, -436, 0.7], [338, -426, 0.8], [342, -423, 0.55], [305, -444, 0.75]]) {
      if (spatial.buildingAt(x, z) < 0) boulder(x, z, r);
    }

    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    sg.computeBoundingSphere();
    const st = new THREE.Mesh(sg, makeLit({ vcol: true }));
    st.matrixAutoUpdate = false; st.name = 'northCampusGround';
    group.add(st);

    // ------------------------------------------------------------ weeping willows (instanced)
    const parts = [];
    const add = (g, c) => parts.push([g.index ? g.toNonIndexed() : g, c]);
    add(new THREE.CylinderGeometry(0.22, 0.38, 6.2, 6, 1, true).translate(0, 3.1, 0), 0x5a4c3c);
    add(new THREE.SphereGeometry(3.4, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 0.6, 1).translate(0, 6.3, 0), 0x86a440); // crown top
    // hanging curtain: fluted (alternate radial vertices pulled in) so it reads as strands, not a tent
    const flute = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const seg = Math.round(a / (Math.PI * 2) * 20 + 20); const f = (seg & 1) ? k : 1; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); if (p.getY(i) < 0) p.setY(i, p.getY(i) + ((seg * 7919) % 5) * 0.35 - 0.2); } g.computeVertexNormals(); return g; };
    add(flute(new THREE.CylinderGeometry(3.3, 3.8, 5.8, 20, 1, true), 0.55).translate(0, 4.0, 0), 0x7a9a3a);  // hanging curtain
    add(flute(new THREE.CylinderGeometry(2.3, 2.7, 4.4, 20, 1, true), 0.55).rotateY(0.3).translate(0.3, 4.9, 0.2), 0x92ae48); // inner layer, lighter
    const pos = [], nrm = [], cl = [];
    for (const [g, c] of parts) { pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); const cc = col(c); const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const k = c === 0x5a4c3c ? 1 : 0.62 + 0.45 * Math.min(1, Math.max(0, (pa.getY(i) - 1) / 6.5)); cl.push(cc[0] * k, cc[1] * k, cc[2] * k); } }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    wg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    wg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    wg.computeBoundingSphere();
    const spots = [];
    for (let x = 246; x <= 286; x += 8 + R() * 3) spots.push([x, -468 + (R() - 0.5) * 3]);
    spots.push([292, -463], [300, -456]);
    const ok = spots.filter(([x, z]) => spatial.buildingAt(x, z) < 0 && !spatial.nearestBuilding(x, z, 1.5));
    const wm = new THREE.InstancedMesh(wg, makeLit({ vcol: true, wind: true, side: THREE.DoubleSide }), Math.max(1, ok.length));
    const d = new THREE.Object3D(), tint = new THREE.Color();
    ok.forEach(([x, z], i) => {
      const s = 0.85 + R() * 0.3;
      d.position.set(x, ground(x, z) - 0.05, z); d.rotation.set(0, R() * 6.28, 0); d.scale.set(s, s * (0.9 + R() * 0.2), s); d.updateMatrix();
      wm.setMatrixAt(i, d.matrix); wm.setColorAt(i, tint.setRGB(0.9 + R() * 0.15, 0.92 + R() * 0.1, 0.85 + R() * 0.15));
      if (spatial.addCircle) spatial.addCircle(x, z, 0.5);
    });
    wm.count = ok.length; wm.instanceMatrix.needsUpdate = true; if (wm.instanceColor) wm.instanceColor.needsUpdate = true;
    wm.computeBoundingSphere(); wm.name = 'willows';
    group.add(wm);

    const tris = P.length / 9 + ok.length * pos.length / 9;
    console.info(`[northcampus] tris ${Math.round(tris)}, willows ${ok.length}, calls 2`);
    return { tris, calls: 2 };
  },
};
