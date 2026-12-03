// Montlake Bridge (1925) over the Montlake Cut: double-leaf bascule with green steel arched leaves and an
// open lattice spandrel, an overhead gantry frame, ornate railings, concrete piers with arched walkway
// openings at the water, and two octagonal cast-stone control towers with glazed tops and verdigris copper
// caps (NW and SE corners, from OSM ways w1042661239 / w696555500). Plus the Cut's concrete retaining walls
// and waterside promenades.
// Refs viewed: Commons "Seattle - Montlake Bridge 01" (side elevation from the south bank path),
// "Seattle - Montlake Bridge from the east - 2025-07-09" (underside lattice, gantry), "Seattle - Montlake
// Bridge northwest tower" (tower detail), "Montlake Cut 01A" (banks, walls, rip-rap, tower on pier).

const TOWERS = ['w1042661239', 'w696555500'];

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
  name: 'Montlake Bridge + Cut',
  replaces: TOWERS,
  build(ctx) {
    const { THREE, group, makeLit, ground, world, spatial } = ctx;
    const S = kit(THREE), c = S.cc;
    const conc = c(0xc8c2b5), concD = c(0x9e988b), steel = c(0x56785e), steelD = c(0x3f5c48), asph = c(0x4c4c50), walk = c(0xb4afa5),
      stoneT = c(0xdcd5c6), brick = c(0x9a4b3c), glass = c(0x2f3a44), copper = c(0x5f9c88), copperD = c(0x4a7f6d), dark = c(0x2a2a2c), lampC = c(0xf6eed6);
    const X0 = 368, X1 = 386, XM = (X0 + X1) / 2;
    const zN0 = 924.5, zN1 = 946, zS0 = 991, zS1 = 1011.5, zM = (zN1 + zS0) / 2;
    const yN = Math.max(-25, ground(XM, 921) - 0.1), yS = Math.max(-25, ground(XM, 1015) - 0.1);
    const deckY = (z) => yN + (yS - yN) * Math.min(1, Math.max(0, (z - zN0) / (zS1 - zN0)));
    const water = world.height && world.height.water != null ? world.height.water : -41.1;
    // ---- piers ----
    for (const [z0, z1, tz] of [[zN0, zN1, 941], [zS0, zS1, 996]]) {
      const top = deckY((z0 + z1) / 2) - 1.0;
      S.box(361.5, water - 3, z0, 391.5, top, z1, conc);
      S.box(361.2, top - 0.6, z0 - 0.3, 391.8, top, z1 + 0.3, concD); // cornice
      // arched walkway openings through the pier at the waterline (dark recess look)
      for (const [x, d] of [[361.5 - 0.06, -1], [391.5 + 0.06, 1]]) {
        const pts = [[tz - 2.2, water + 0.6], [tz + 2.2, water + 0.6], [tz + 2.2, water + 3.6]];
        for (let j = 1; j < 8; j++) { const a = j / 8 * Math.PI; pts.push([tz + Math.cos(a) * 2.2, water + 3.6 + Math.sin(a) * 2.2]); }
        pts.push([tz - 2.2, water + 3.6]);
        S.poly(pts, (p) => [x, p[1], p[0]], dark, [d, 0, 0]);
      }
      // fender band on the face toward the channel
      const zf = z0 === zN0 ? z1 + 0.05 : z0 - 0.05;
      S.quad([361.5, water - 0.5, zf], [391.5, water - 0.5, zf], [391.5, water + 1.2, zf], [361.5, water + 1.2, zf], c(0x3b3a36), [0, 0, z0 === zN0 ? 1 : -1]);
    }
    // ---- deck: roadway + raised sidewalks ----
    const dz = 4;
    for (let z = zN0; z < zS1 - 0.01; z += dz) {
      const za = z, zb = Math.min(zS1, z + dz), ya = deckY(za), yb = deckY(zb);
      S.quad([370.6, ya, za], [383.4, ya, za], [383.4, yb, zb], [370.6, yb, zb], asph, [0, 1, 0]);
      for (const [xa, xb] of [[X0, 370.6], [383.4, X1]]) {
        S.quad([xa, ya + 0.2, za], [xb, ya + 0.2, za], [xb, yb + 0.2, zb], [xa, yb + 0.2, zb], walk, [0, 1, 0]);
        const xe = xa === X0 ? xb : xa;
        S.quad([xe, ya, za], [xe, ya + 0.2, za], [xe, yb + 0.2, zb], [xe, yb, zb], walk, [xa === X0 ? 1 : -1, 0, 0]);
      }
      // deck edge fascia + steel underside over the span
      const span = za >= zN1 - 0.1 && zb <= zS0 + 0.1;
      for (const [x, d] of [[X0, -1], [X1, 1]]) S.quad([x, ya - 1.0, za], [x, ya + 0.2, za], [x, yb + 0.2, zb], [x, yb - 1.0, zb], span ? steel : concD, [d, 0, 0]);
      if (span) S.quad([X0, ya - 1.0, za], [X1, ya - 1.0, za], [X1, yb - 1.0, zb], [X0, yb - 1.0, zb], steelD, [0, -1, 0]);
      // railing: top rail + posts + dark lattice infill
      for (const x of [X0 + 0.1, X1 - 0.1]) {
        S.beam([x, ya + 1.25, za], [x, yb + 1.25, zb], 0.12, 0.12, steelD);
        S.quad([x, ya + 0.35, za], [x, ya + 1.2, za], [x, yb + 1.2, zb], [x, yb + 0.35, zb], c(0x34493a), [x < XM ? -1 : 1, 0, 0]);
        S.box(x - 0.1, ya + 0.2, za - 0.1, x + 0.1, ya + 1.35, za + 0.1, steelD);
      }
    }
    // ---- arched steel leaves ----
    const ribX = [369.2, 374.4, 379.6, 384.8];
    const half = (zS0 - zN1) / 2, rise = 5.2;
    const archY = (z) => { const d = (z - zM) / half; return deckY(z) - 1.6 - rise * d * d; };
    for (const x of ribX) {
      const n = 14; let prev = null;
      for (let k = 0; k <= n; k++) {
        const z = zN1 + (zS0 - zN1) * k / n, p = [x, archY(z), z];
        if (prev) S.beam(prev, p, 0.55, 1.0, steel);
        prev = p;
        // spandrel posts + diagonals (open lattice look)
        if (k > 0 && k < n) {
          S.beam(p, [x, deckY(z) - 1.0, z], 0.3, 0.3, steelD);
          const z2 = zN1 + (zS0 - zN1) * (k + (k < n / 2 ? -1 : 1)) / n;
          S.beam(p, [x, deckY(z2) - 1.0, z2], 0.22, 0.22, steel);
        }
      }
      if (x === ribX[0] || x === ribX[ribX.length - 1]) {
        // outer face: deep plate girder skin over the arch haunches
        for (let k = 0; k < 6; k++) for (const [za, zb] of [[zN1 + k * 2, zN1 + (k + 1) * 2], [zS0 - (k + 1) * 2, zS0 - k * 2]]) {
          const xo = x + (x < XM ? -0.32 : 0.32);
          S.quad([xo, archY(za), za], [xo, archY(zb), zb], [xo, deckY(zb) - 1.0, zb], [xo, deckY(za) - 1.0, za], steel, [x < XM ? -1 : 1, 0, 0]);
        }
      }
    }
    // cross bracing between ribs at the crown and haunches
    for (const z of [zN1 + 6, zM - 8, zM + 8, zS0 - 6]) S.beam([ribX[0], archY(z) + 0.2, z], [ribX[ribX.length - 1], archY(z) + 0.2, z], 0.3, 0.4, steelD);
    // ---- overhead gantry (two lattice side frames + portal cross beams) ----
    const gz = [zN1 + 1, zM - 2, zM + 2, zS0 - 1];
    for (const x of [X0 + 0.35, X1 - 0.35]) {
      for (const z of gz) S.beam([x, deckY(z) + 0.2, z], [x, deckY(z) + 7.4, z], 0.45, 0.45, steel);
      S.beam([x, deckY(gz[0]) + 7.4, gz[0]], [x, deckY(gz[3]) + 7.4, gz[3]], 0.4, 0.6, steel);
      S.beam([x, deckY(gz[0]) + 6.1, gz[0]], [x, deckY(gz[3]) + 6.1, gz[3]], 0.3, 0.35, steelD);
      S.beam([x, deckY(gz[1]) + 1.2, gz[1] - 4], [x, deckY(gz[1]) + 7.4, gz[1]], 0.3, 0.3, steel);
      S.beam([x, deckY(gz[2]) + 1.2, gz[2] + 4], [x, deckY(gz[2]) + 7.4, gz[2]], 0.3, 0.3, steel);
      S.beam([x, deckY(gz[0]) + 7.4, gz[0]], [x, deckY(zN0) + 1.4, gz[0] - 8], 0.3, 0.3, steel);
      S.beam([x, deckY(gz[3]) + 7.4, gz[3]], [x, deckY(zS1) + 1.4, gz[3] + 8], 0.3, 0.3, steel);
    }
    for (const z of [gz[0], gz[1], gz[2], gz[3]]) S.beam([X0 + 0.35, deckY(z) + 7.4, z], [X1 - 0.35, deckY(z) + 7.4, z], 0.35, 0.5, steelD);
    // lamp standards at the four pier corners
    for (const [x, z] of [[X0 + 0.3, zN0 + 3], [X1 - 0.3, zN0 + 3], [X0 + 0.3, zS1 - 3], [X1 - 0.3, zS1 - 3]]) {
      const y = deckY(z) + 0.2; S.cyl(x, y, z, 0.12, 0.09, 5, 6, steelD, false); S.box(x - 0.25, y + 5, z - 0.25, x + 0.25, y + 5.6, z + 0.25, lampC);
    }
    // ---- control towers ----
    const towerAt = (id, fallback) => { const b = world.buildings.find((q) => q.id === id); if (!b) return fallback; let x = 0, z = 0; const n = b.r.length / 2; for (let i = 0; i < b.r.length; i += 2) { x += b.r[i] / 10; z += b.r[i + 1] / 10; } return [x / n, z / n]; };
    for (const [id, fb] of [[TOWERS[0], [365.7, 941]], [TOWERS[1], [388.5, 996]]]) {
      const [tx, tz] = towerAt(id, fb), dy = deckY(tz), r = 2.5, a0 = Math.PI / 8;
      S.cyl(tx, water - 2, tz, r + 0.5, r + 0.5, dy - 1.2 - water + 2, 8, conc, false, a0); // base block down to the water
      S.cyl(tx, dy - 1.2, tz, r + 0.6, r + 0.6, 0.6, 8, concD, true, a0);
      S.cyl(tx, dy - 0.6, tz, r, r * 0.97, 5.1, 8, stoneT, false, a0);
      // faces: small windows + red brick spandrel panels
      for (let i = 0; i < 8; i++) {
        const a = a0 + (i + 0.5) / 8 * Math.PI * 2, nx = Math.cos(a), nz = Math.sin(a), tx2 = -nz, tz2 = nx, ap = r * Math.cos(Math.PI / 8) + 0.04;
        const P = (s, y) => [tx + nx * ap + tx2 * s, y, tz + nz * ap + tz2 * s];
        S.quad(P(-0.45, dy + 1.0), P(0.45, dy + 1.0), P(0.45, dy + 2.4), P(-0.45, dy + 2.4), glass, [nx, 0, nz]);
        S.quad(P(-0.45, dy + 2.6), P(0.45, dy + 2.6), P(0.45, dy + 3.1), P(-0.45, dy + 3.1), brick, [nx, 0, nz]);
        // lantern room: big windows
        S.quad(P(-0.75, dy + 5.4), P(0.75, dy + 5.4), P(0.75, dy + 7.6), P(-0.75, dy + 7.6), glass, [nx, 0, nz]);
      }
      S.cyl(tx, dy + 4.5, tz, r + 0.3, r + 0.3, 0.5, 8, stoneT, true, a0);
      S.cyl(tx, dy + 5.0, tz, r * 0.95, r * 0.95, 2.9, 8, stoneT, false, a0);
      S.cyl(tx, dy + 7.9, tz, r + 0.35, r + 0.35, 0.45, 8, stoneT, true, a0);
      // pinnacles at the corners
      for (let i = 0; i < 8; i += 2) { const a = a0 + i / 8 * Math.PI * 2; S.cyl(tx + Math.cos(a) * (r + 0.2), dy + 8.3, tz + Math.sin(a) * (r + 0.2), 0.22, 0, 0.9, 4, stoneT, false); }
      S.cyl(tx, dy + 8.35, tz, r + 0.3, 1.1, 1.9, 8, copper, false, a0);
      S.cyl(tx, dy + 10.25, tz, 0.85, 0.85, 1.0, 8, c(0xe6e1d4), true, a0);
      S.cyl(tx, dy + 11.25, tz, 1.05, 0.0, 1.1, 8, copperD, false, a0);
      S.cyl(tx, dy + 12.3, tz, 0.08, 0.02, 1.0, 4, copperD, false);
      if (spatial && spatial.addCircle) spatial.addCircle(tx, tz, r + 0.4);
    }
    // ---- the Cut: concrete retaining walls with promenades on both banks ----
    const cut = world.named.find((n) => n.n === 'Montlake Cut' && n.k === 'water');
    let north = [[210.9, 944.6], [480, 945.6], [482, 943.2], [669.4, 944.3]], south = [[208.8, 992], [482.3, 992.6], [485.6, 997], [659.3, 1000.8]];
    if (cut && cut.r.length >= 40) {
      const r = []; for (let i = 0; i < cut.r.length; i += 2) r.push([cut.r[i] / 10, cut.r[i + 1] / 10]);
      const nn = r.filter((p) => p[0] > 200 && p[0] < 675 && p[1] < 950), ss = r.filter((p) => p[0] > 200 && p[0] < 665 && p[1] > 985);
      if (nn.length >= 2) north = nn.sort((a, b) => a[0] - b[0]);
      if (ss.length >= 2) south = ss.sort((a, b) => a[0] - b[0]);
    }
    const segs = [];
    for (const [line, side] of [[north, -1], [south, 1]]) {
      // densify every 8 m
      const pts = [];
      for (let i = 0; i + 1 < line.length; i++) { const p = line[i], q = line[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 8)); for (let k = 0; k < n; k++) pts.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }
      pts.push(line[line.length - 1]);
      const wallTop = water + 1.6;
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = pts[i], q = pts[i + 1];
        if ((p[0] > 359 && p[0] < 394) || (q[0] > 359 && q[0] < 394)) continue; // bridge piers
        const ya = Math.max(wallTop, ground(p[0], p[1] + side * 3) + 0.05), yb = Math.max(wallTop, ground(q[0], q[1] + side * 3) + 0.05);
        // face rises to meet the bank where the DEM is higher than the standard wall (north bank)
        const ta = Math.max(wallTop, Math.min(ya, ground(p[0], p[1]) + 0.3)), tb = Math.max(wallTop, Math.min(yb, ground(q[0], q[1]) + 0.3));
        S.quad([p[0], water - 1.5, p[1]], [q[0], water - 1.5, q[1]], [q[0], tb, q[1]], [p[0], ta, p[1]], conc, [0, 0, -side]);
        S.quad([p[0], ta, p[1]], [q[0], tb, q[1]], [q[0], tb, q[1] + side * 0.5], [p[0], ta, p[1] + side * 0.5], concD, [0, 1, 0]);
        S.quad([p[0], ta, p[1] + side * 0.5], [q[0], tb, q[1] + side * 0.5], [q[0], Math.max(yb, tb), q[1] + side * 3.5], [p[0], Math.max(ya, ta), p[1] + side * 3.5], walk, [0, 1, 0]);
        // pipe railing
        S.beam([p[0], ta + 1.0, p[1] + side * 0.25], [q[0], tb + 1.0, q[1] + side * 0.25], 0.07, 0.07, c(0xdedede));
        if (i % 2 === 0) S.box(p[0] - 0.05, ta, p[1] + side * 0.25 - 0.05, p[0] + 0.05, ta + 1.05, p[1] + side * 0.25 + 0.05, c(0xdedede));
      }
      for (let i = 0; i + 1 < line.length; i++) { const p = line[i], q = line[i + 1]; if (Math.max(p[0], q[0]) > 359 && Math.min(p[0], q[0]) < 394) { if (p[0] < 359) segs.push(p[0], p[1] + side * 0.3, 359, p[1] + side * 0.3); if (q[0] > 394) segs.push(394, q[1] + side * 0.3, q[0], q[1] + side * 0.3); continue; } segs.push(p[0], p[1] + side * 0.3, q[0], q[1] + side * 0.3); }
    }
    if (spatial && spatial.addSegments) spatial.addSegments(segs, water + 3);
    // walkable-deck hint for the engine (not consumed by the core yet)
    world.surfaces = world.surfaces || [];
    world.surfaces.push({ name: 'Montlake Bridge deck', x0: X0, x1: X1, z0: zN0, z1: zS1, y0: yN, y1: yS, axis: 'z' });
    // approach ramps: the DEM falls away before the abutments, so bridge the last few metres from the road onto the deck
    { let zn = zN0; while (zn > zN0 - 14 && ground(XM, zn) < yN - 0.15) zn -= 0.5; let zs = zS1; while (zs < zS1 + 14 && ground(XM, zs) < yS - 0.15) zs += 0.5;
      world.surfaces.push({ name: 'Montlake Bridge north approach', x0: X0, x1: X1, z0: zn, z1: zN0 + 0.2, y0: ground(XM, zn), y1: yN, axis: 'z' });
      world.surfaces.push({ name: 'Montlake Bridge south approach', x0: X0, x1: X1, z0: zS1 - 0.2, z1: zs, y0: yS, y1: ground(XM, zs), axis: 'z' }); }
    const m = new THREE.Mesh(S.geo(), makeLit({ vcol: true, gradient: { bottom: 0xbdbdbd, top: 0xffffff, y: [water, water + 25] } }));
    m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m);
    return { tris: S.tris(), calls: 1 };
  },
};
