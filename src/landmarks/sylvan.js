// Sylvan Grove Theater: the four white Ionic columns from the 1861 Territorial University building,
// standing in a row at the south-east end of a sunken lawn, framed by tall conifers.
// The columns' virtues spell LIFE: Loyalty, Industry, Faith, Efficiency.
// Refs viewed: Commons "University of Washington Sylvan Grove Theater 01" (columns through the trees)
// and "... pano 01" (lawn bowl, columns at the end, tall trees all round). Position from OSM way 54024506.

function kit(THREE) {
  const P = [], N = [], C = [], T = [];
  const cc = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
  const nrm = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  };
  function tri(a, b, c, col, ta, tb, tc) {
    const n = nrm(a, b, c);
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    N.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    C.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
    T.push(...(ta || [0, 0]), ...(tb || [0, 0]), ...(tc || [0, 0]));
  }
  function quad(a, b, c, d, col, hint, uv) {
    if (hint) { const n = nrm(a, b, c); if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) { [b, d] = [d, b]; if (uv) uv = [uv[0], uv[3], uv[2], uv[1]]; } }
    tri(a, b, c, col, uv && uv[0], uv && uv[1], uv && uv[2]);
    tri(a, c, d, col, uv && uv[0], uv && uv[2], uv && uv[3]);
  }
  function obox(c, ax, ay, az, col, cols) {
    const p = (i, j, k) => [c[0] + i * ax[0] + j * ay[0] + k * az[0], c[1] + i * ax[1] + j * ay[1] + k * az[1], c[2] + i * ax[2] + j * ay[2] + k * az[2]];
    const neg = (v) => [-v[0], -v[1], -v[2]];
    const F = [
      [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], ax], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], neg(ax)],
      [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], ay], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], neg(ay)],
      [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], az], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], neg(az)],
    ];
    F.forEach((f, i) => quad(p(...f[0]), p(...f[1]), p(...f[2]), p(...f[3]), cols ? cols[i] : col, f[4]));
  }
  const box = (x0, y0, z0, x1, y1, z1, col, cols) => obox([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, 0, 0], [0, (y1 - y0) / 2, 0], [0, 0, (z1 - z0) / 2], col, cols);
  function beam(p0, p1, w, h, col, up = [0, 1, 0]) {
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d) || 1e-6, dir = d.map((v) => v / L);
    let s = [dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]];
    let sl = Math.hypot(...s); if (sl < 1e-4) { s = [1, 0, 0]; sl = 1; } s = s.map((v) => v / sl);
    const u = [s[1] * dir[2] - s[2] * dir[1], s[2] * dir[0] - s[0] * dir[2], s[0] * dir[1] - s[1] * dir[0]];
    obox([(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], dir.map((v) => v * L / 2), u.map((v) => v * h / 2), s.map((v) => v * w / 2), col);
  }
  function cyl(x, y0, z, r0, r1, h, n, col, cap = true, a0 = 0) {
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * Math.PI * 2, b = a0 + (i + 1) / n * Math.PI * 2, m = (a + b) / 2;
      quad([x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], [x + Math.cos(b) * r1, y0 + h, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y0 + h, z + Math.sin(a) * r1], col, [Math.cos(m), 0, Math.sin(m)]);
      if (cap && r1 > 0) tri([x, y0 + h, z], [x + Math.cos(b) * r1, y0 + h, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y0 + h, z + Math.sin(a) * r1], col);
    }
  }
  // 2D polygon (any simple shape) mapped to 3D by fn(p2) -> [x,y,z]
  function poly(pts2, fn, col, hint) {
    const tris = THREE.ShapeUtils.triangulateShape(pts2.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const t of tris) {
      let a = fn(pts2[t[0]]), b = fn(pts2[t[1]]), c = fn(pts2[t[2]]);
      if (hint) { const n = nrm(a, b, c); if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) [b, c] = [c, b]; }
      tri(a, b, c, col);
    }
  }
  function geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.computeBoundingSphere();
    return g;
  }
  return { tri, quad, obox, box, beam, cyl, poly, cc, geo, tris: () => P.length / 9 };
}



export default {
  name: 'Sylvan Grove Columns',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, ground, spatial, tex, world } = ctx;
    const S = kit(THREE), X = kit(THREE), c = S.cc;
    const white = c(0xffffff), whiteD = c(0xf0ece2), stone = c(0xb9b3a6);
    // row centre on the OSM theatre stage, facing NW down the lawn
    let C = [271.4, 376.2];
    const t = [-0.72, 0.694], f = [-0.694, -0.72];
    const rcyl = (p, ax, r, len, n, col) => { // cylinder along unit axis ax centred at p
      const up = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let s = [ax[1] * up[2] - ax[2] * up[1], ax[2] * up[0] - ax[0] * up[2], ax[0] * up[1] - ax[1] * up[0]]; const sl = Math.hypot(...s); s = s.map((v) => v / sl);
      const u = [s[1] * ax[2] - s[2] * ax[1], s[2] * ax[0] - s[0] * ax[2], s[0] * ax[1] - s[1] * ax[0]];
      const P = (a, e) => [0, 1, 2].map((k) => p[k] + ax[k] * e * len / 2 + (s[k] * Math.cos(a) + u[k] * Math.sin(a)) * r);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2;
        S.quad(P(a, -1), P(b, -1), P(b, 1), P(a, 1), col, [0, 1, 2].map((k) => s[k] * Math.cos(m) + u[k] * Math.sin(m)));
        for (const e of [-1, 1]) S.tri([0, 1, 2].map((k) => p[k] + ax[k] * e * len / 2), P(a, e), P(b, e), col);
      }
    };
    for (const o of [-4.65, -1.55, 1.55, 4.65]) {
      const x = C[0] + t[0] * o, z = C[1] + t[1] * o, y = ground(x, z) - 0.15;
      let h = y;
      S.obox([x, h + 0.2, z], [t[0] * 0.58, 0, t[1] * 0.58], [0, 0.2, 0], [f[0] * 0.58, 0, f[1] * 0.58], stone); h += 0.4;
      S.cyl(x, h, z, 0.55, 0.5, 0.14, 14, whiteD); h += 0.14;
      S.cyl(x, h, z, 0.5, 0.45, 0.14, 14, white); h += 0.14;
      S.cyl(x, h, z, 0.42, 0.36, 5.95, 14, white, false); h += 5.95;
      S.cyl(x, h, z, 0.38, 0.38, 0.08, 14, whiteD); h += 0.08;
      S.cyl(x, h, z, 0.4, 0.47, 0.22, 14, white); h += 0.22;
      // volutes: scrolls on both sides, axes running front-to-back
      S.obox([x, h + 0.12, z], [t[0] * 0.55, 0, t[1] * 0.55], [0, 0.12, 0], [f[0] * 0.42, 0, f[1] * 0.42], white);
      for (const sd of [-1, 1]) rcyl([x + t[0] * sd * 0.55, h + 0.02, z + t[1] * sd * 0.55], [f[0], 0, f[1]], 0.2, 0.86, 10, whiteD);
      h += 0.24;
      S.obox([x, h + 0.07, z], [t[0] * 0.62, 0, t[1] * 0.62], [0, 0.07, 0], [f[0] * 0.62, 0, f[1] * 0.62], white);
      if (spatial && spatial.addCircle) spatial.addCircle(x, z, 0.6);
    }
    // a few low concrete steps at the column end (seen at the right of the photos)
    {
      const sx = C[0] + t[0] * 9.5 + f[0] * 1.5, sz = C[1] + t[1] * 9.5 + f[1] * 1.5, y = ground(sx, sz);
      for (let k = 0; k < 3; k++) S.obox([sx + f[0] * k * 0.4, y - 0.1 + 0.08 + k * 0.08, sz + f[1] * k * 0.4], [t[0] * 1.0, 0, t[1] * 1.0], [0, 0.08 + k * 0.08, 0], [f[0] * 0.2, 0, f[1] * 0.2], stone);
    }
    // plaque on a low stone pedestal in front of the row
    {
      const px = C[0] + f[0] * 4.2 + t[0] * 2.6, pz = C[1] + f[1] * 4.2 + t[1] * 2.6, y = ground(px, pz);
      S.obox([px, y + 0.42, pz], [t[0] * 0.65, 0, t[1] * 0.65], [0, 0.5, 0], [f[0] * 0.25, 0, f[1] * 0.25], stone);
      // slanted bronze face (textured), tilted back toward the lawn side
      const a = [px - t[0] * 0.6 + f[0] * 0.3, y + 0.82, pz - t[1] * 0.6 + f[1] * 0.3], b = [px + t[0] * 0.6 + f[0] * 0.3, y + 0.82, pz + t[1] * 0.6 + f[1] * 0.3];
      const c2 = [px + t[0] * 0.6 - f[0] * 0.05, y + 1.12, pz + t[1] * 0.6 - f[1] * 0.05], d = [px - t[0] * 0.6 - f[0] * 0.05, y + 1.12, pz - t[1] * 0.6 - f[1] * 0.05];
      X.quad(b, a, d, c2, [1, 1, 1], [f[0], 0.7, f[1]], [[1, 0], [0, 0], [0, 1], [1, 1]]);
      S.quad(a, b, [b[0] - f[0] * 0.35, b[1] - 0.05, b[2] - f[1] * 0.35], [a[0] - f[0] * 0.35, a[1] - 0.05, a[2] - f[1] * 0.35], stone, [0, -1, 0]);
    }
    // ring of tall conifers around the lawn bowl (gaps where the two paths enter)
    const L0 = [254, 357], ax = [0.64, 0.77], bx = [-0.77, 0.64];
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const needle = [c(0x24452d), c(0x2f5436), c(0x3a6340), c(0x2a4c33)];
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * Math.PI * 2 + (rnd() - 0.5) * 0.2;
      if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0) continue; // keep the column end open
      const R = 1.25 + rnd() * 0.2;
      const x = L0[0] + ax[0] * Math.cos(a) * 34 * R + bx[0] * Math.sin(a) * 24 * R, z = L0[1] + ax[1] * Math.cos(a) * 34 * R + bx[1] * Math.sin(a) * 24 * R;
      if (spatial && spatial.buildingAt && spatial.buildingAt(x, z) >= 0) continue;
      const y = ground(x, z) - 0.3, H = 22 + rnd() * 12, tone = (rnd() * 4) | 0;
      S.cyl(x, y, z, 0.55, 0.35, H * 0.35, 6, c(0x4a3426), false);
      const tiers = 5;
      for (let k = 0; k < tiers; k++) {
        const y0 = y + H * (0.22 + k * 0.15), r = (1 - k / tiers) * (H * 0.13) + 0.6;
        S.cyl(x, y0, z, r, 0, H * 0.26, 8, needle[(tone + k) % 4], false, rnd());
        S.cyl(x, y0, z, r, r * 0.9, 0.01, 8, needle[(tone + k + 1) % 4], true);
      }
      if (spatial && spatial.addCircle) spatial.addCircle(x, z, 0.7);
    }
    // hint for the tree scatter: keep the lawn bowl open (consumed only if the core honours world.treeExclude)
    world.treeExclude = world.treeExclude || [];
    world.treeExclude.push({ x: L0[0], z: L0[1], r: 26, name: 'Sylvan Grove lawn' });
    const m1 = new THREE.Mesh(S.geo(), makeLit({ vcol: true }));
    const plaqueTex = tex.signTexture(['SYLVAN GROVE  ·  1861', 'LOYALTY · INDUSTRY · FAITH · EFFICIENCY'], { bg: '#3d3324', fg: '#e9d9a6', border: '#9a8656', w: 512, h: 128, font: 'bold 28px serif' });
    const m2 = new THREE.Mesh(X.geo(), makeLit({ vcol: true, map: plaqueTex }));
    for (const m of [m1, m2]) { m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); }
    return { tris: S.tris() + X.tris(), calls: 2 };
  },
};
