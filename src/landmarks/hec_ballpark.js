// Hec Edmundson Pavilion / Alaska Airlines Arena (1927): tan-orange brick shell, long low-pitched gable
// roof running WNW-ESE over the arena hall, five tall arched windows in each gable end, a two-storey
// entry wing with a six-arch arcade on the south front, lettering above.
// Husky Ballpark / Chaffey Field: turf diamond with purple foul territory, curved roofed grandstand
// behind home plate, bleachers, dark green outfield wall, yellow foul poles, light towers, scoreboard.
// Refs viewed: Commons "Hec Edmundson Pavilion, January 2026" (south front), "University of Washington -
// Alaska Airlines Arena seen from Bill and Melinda Gates Center for CSE" (west gable + roof),
// "U of Wash - Chaffey Field pano 01" and "U of Wash - Chaffey Field 01" (field, purple foul turf, green wall).

const HEC = 'w160544279';
const STANDS = ['w160065661', 'w160065663', 'w222718533'];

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



function signTex(THREE) {
  const W = 512, H = 192, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle';
  // row 0: cast-stone lettering on brick
  x.fillStyle = '#b8744f'; x.fillRect(0, 0, W, 64); x.fillStyle = '#d8c6a4'; x.fillRect(0, 12, W, 40);
  x.fillStyle = '#4a3a30'; x.font = 'bold 22px serif'; x.fillText('CLARENCE S. "HEC" EDMUNDSON PAVILION', W / 2, 33);
  // row 1: entry board
  x.fillStyle = '#2a2230'; x.fillRect(0, 64, W, 64); x.fillStyle = '#ffffff'; x.font = 'bold 21px sans-serif';
  x.fillText('WELCOME TO', W / 2, 80); x.font = 'bold 26px sans-serif'; x.fillText('ALASKA AIRLINES ARENA', W / 2, 108);
  // row 2: ballpark
  x.fillStyle = '#4b2e83'; x.fillRect(0, 128, W, 64); x.strokeStyle = '#b7a57a'; x.lineWidth = 4; x.strokeRect(3, 131, W - 6, 58);
  x.fillStyle = '#ffffff'; x.font = 'bold italic 34px sans-serif'; x.fillText('HUSKY BALLPARK', W / 2, 161);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

function pip(x, z, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
  }
  return c;
}
function resample(pl, n) {
  const L = [0]; for (let i = 1; i < pl.length; i++) L.push(L[i - 1] + Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]));
  const out = [], T = L[L.length - 1];
  for (let k = 0; k < n; k++) {
    const s = T * k / (n - 1); let i = 1; while (i < L.length - 1 && L[i] < s) i++;
    const t = (s - L[i - 1]) / ((L[i] - L[i - 1]) || 1);
    out.push([pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * t, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * t]);
  }
  return out;
}

function buildHec(ctx, S, X) {
  const { world, THREE } = ctx;
  const rec = world.buildings.find((b) => b.id === HEC); if (!rec) return;
  const c = S.cc;
  const brick = c(0xb9744e), brickD = c(0x9d5f40), stone = c(0xd9c8a6), roof = c(0xa47b5a), roofD = c(0x7d5a42), glass = c(0x2d343e), dark = c(0x3a2b25), copper = c(0x5f9c88);
  const ring = []; for (let i = 0; i < rec.r.length; i += 2) ring.push([rec.r[i] / 10, rec.r[i + 1] / 10]);
  const pad = rec.y, base = Math.min(rec.y0, pad) - 1.5, wingH = pad + 9.6;
  // 1) whole footprint as the 2-storey brick wings with a flat roof and window rows
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); if (L < 0.2) continue;
    let nx = dz / L, nz = -dx / L; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (pip(mx + nx * 0.3, mz + nz * 0.3, ring)) { nx = -nx; nz = -nz; }
    const n = [nx, 0, nz];
    S.quad([p[0], base, p[1]], [q[0], base, q[1]], [q[0], pad + 9, q[1]], [p[0], pad + 9, p[1]], brick, n);
    S.quad([p[0], pad + 9, p[1]], [q[0], pad + 9, q[1]], [q[0], wingH, q[1]], [p[0], wingH, p[1]], stone, n);
    // windows (two rows), skipping the south arcade front which gets its own treatment
    const nw = Math.floor((L - 2) / 4.4);
    for (let k = 0; k < nw; k++) {
      const t0 = (L - nw * 4.4) / 2 + k * 4.4 + 1.4, t1 = t0 + 1.6, ox = nx * 0.06, oz = nz * 0.06;
      const P0 = [p[0] + dx / L * t0 + ox, p[1] + dz / L * t0 + oz], P1 = [p[0] + dx / L * t1 + ox, p[1] + dz / L * t1 + oz];
      for (const [y0, y1] of [[pad + 1.4, pad + 3.6], [pad + 5.4, pad + 7.8]]) S.quad([P0[0], y0, P0[1]], [P1[0], y0, P1[1]], [P1[0], y1, P1[1]], [P0[0], y1, P0[1]], glass, n);
    }
  }
  S.poly(ring, (p) => [p[0], wingH, p[1]], c(0x8d8a84), [0, 1, 0]);
  // 2) arena hall in a 14 deg frame
  const A = 14 * Math.PI / 180, U0 = Math.cos(A), U1 = Math.sin(A), cx = 560, cz = 430;
  const Wp = (u, y, v) => [cx + u * U0 - v * U1, y, cz + u * U1 + v * U0], Wd = (u, y, v) => [u * U0 - v * U1, y, u * U1 + v * U0];
  const u0 = -40, u1 = 36, v0 = -27, v1 = 42, eave = pad + 17.5, ridge = pad + 25.5, vm = (v0 + v1) / 2;
  S.quad(Wp(u0, pad, v0), Wp(u1, pad, v0), Wp(u1, eave, v0), Wp(u0, eave, v0), brick, Wd(0, 0, -1));
  S.quad(Wp(u0, pad, v1), Wp(u1, pad, v1), Wp(u1, eave, v1), Wp(u0, eave, v1), brick, Wd(0, 0, 1));
  for (const [u, d] of [[u0, -1], [u1, 1]]) {
    S.poly([[v0, pad], [v1, pad], [v1, eave], [vm, ridge], [v0, eave]], (p) => Wp(u, p[1], p[0]), brick, Wd(d, 0, 0));
    S.quad(Wp(u + d * 0.05, eave - 0.4, v0 - 0.3), Wp(u + d * 0.05, eave - 0.4, v1 + 0.3), Wp(u + d * 0.05, eave + 0.2, v1 + 0.3), Wp(u + d * 0.05, eave + 0.2, v0 - 0.3), stone, Wd(d, 0, 0));
    // five tall arched windows
    for (let k = -2; k <= 2; k++) {
      const vc = vm + k * 5.2, w = 1.5, y0 = pad + 11, y1 = pad + 18.2, pts = [[vc - w, y0], [vc + w, y0], [vc + w, y1]];
      for (let j = 1; j < 8; j++) { const a = j / 8 * Math.PI; pts.push([vc + Math.cos(a) * w, y1 + Math.sin(a) * w]); }
      pts.push([vc - w, y1]);
      S.poly(pts, (p) => Wp(u + d * 0.08, p[1], p[0]), glass, Wd(d, 0, 0));
      S.quad(Wp(u + d * 0.1, y0 - 0.5, vc - w - 0.3), Wp(u + d * 0.1, y0 - 0.5, vc + w + 0.3), Wp(u + d * 0.1, y0, vc + w + 0.3), Wp(u + d * 0.1, y0, vc - w - 0.3), stone, Wd(d, 0, 0));
    }
  }
  // stone band + lettering zone on the south wall of the hall
  S.quad(Wp(u0, eave - 0.6, v1 + 0.05), Wp(u1, eave - 0.6, v1 + 0.05), Wp(u1, eave, v1 + 0.05), Wp(u0, eave, v1 + 0.05), stone, Wd(0, 0, 1));
  for (let k = 0; k < 3; k++) { const uc = -14 + k * 7; S.quad(Wp(uc - 1.2, pad + 11, v1 + 0.06), Wp(uc + 1.2, pad + 11, v1 + 0.06), Wp(uc + 1.2, pad + 13.2, v1 + 0.06), Wp(uc - 1.2, pad + 13.2, v1 + 0.06), glass, Wd(0, 0, 1)); }
  X.quad(Wp(-22, pad + 13.8, v1 + 0.08), Wp(22, pad + 13.8, v1 + 0.08), Wp(22, pad + 16.4, v1 + 0.08), Wp(-22, pad + 16.4, v1 + 0.08), [1, 1, 1], Wd(0, 0, 1), [[0, 2 / 3], [1, 2 / 3], [1, 1], [0, 1]]);
  // gable roof (overhanging), dark eave edge
  const o = 0.9;
  for (const [vs, ve] of [[v0 - o, vm], [v1 + o, vm]]) {
    const ys = eave - o * (ridge - eave) / (vm - v0);
    S.quad(Wp(u0 - o, ys, vs), Wp(u1 + o, ys, vs), Wp(u1 + o, ridge, ve), Wp(u0 - o, ridge, ve), roof, [0, 1, 0]);
    S.quad(Wp(u0 - o, ys - 0.35, vs), Wp(u1 + o, ys - 0.35, vs), Wp(u1 + o, ys, vs), Wp(u0 - o, ys, vs), roofD, Wd(0, 0, Math.sign(vs - vm)));
  }
  for (const [u, d] of [[u0 - o, -1], [u1 + o, 1]]) S.poly([[v0 - o, eave - o * (ridge - eave) / (vm - v0)], [vm, ridge], [v1 + o, eave - o * (ridge - eave) / (vm - v0)], [v1 + o, eave - o * (ridge - eave) / (vm - v0) - 0.35], [vm, ridge - 0.35], [v0 - o, eave - o * (ridge - eave) / (vm - v0) - 0.35]], (p) => Wp(u, p[1], p[0]), roofD, Wd(d, 0, 0));
  // roof vents along the ridge
  for (let u = u0 + 8; u < u1 - 4; u += 12) S.obox(Wp(u, ridge + 0.5, vm), Wd(1.2, 0, 0), [0, 0.6, 0], Wd(0, 0, 1.4), roofD);
  // 3) south entry arcade: six arches in a stone-trimmed bay on the outer south wall
  const vS = 56.75;
  const fr = (u, y) => Wp(u, y, vS + 0.07), n = Wd(0, 0, 1);
  S.quad(fr(-19, pad), fr(13, pad), fr(13, pad + 6.2), fr(-19, pad + 6.2), brickD, n);
  for (let k = 0; k < 6; k++) {
    const uc = -16 + k * 5.2, w = 1.9, y1 = pad + 3.2, pts = [[uc - w, pad], [uc + w, pad], [uc + w, y1]];
    for (let j = 1; j < 8; j++) { const a = j / 8 * Math.PI; pts.push([uc + Math.cos(a) * w, y1 + Math.sin(a) * w]); }
    pts.push([uc - w, y1]);
    S.poly(pts, (p) => Wp(p[0], p[1], vS + 0.1), dark, n);
    S.quad(Wp(uc - 2.2, y1 + w, vS + 0.09), Wp(uc + 2.2, y1 + w, vS + 0.09), Wp(uc + 2.2, y1 + w + 0.4, vS + 0.09), Wp(uc - 2.2, y1 + w + 0.4, vS + 0.09), stone, n);
  }
  X.quad(Wp(-13.5, pad + 5.7, vS + 0.12), Wp(10.5, pad + 5.7, vS + 0.12), Wp(10.5, pad + 7.7, vS + 0.12), Wp(-13.5, pad + 7.7, vS + 0.12), [1, 1, 1], n, [[0, 1 / 3], [1, 1 / 3], [1, 2 / 3], [0, 2 / 3]]);
  // teal-roofed east annex strip (seen from the Gates Center photo)
  S.obox(Wp(48, wingH + 0.6, 6), Wd(12, 0, 0), [0, 0.6, 0], Wd(0, 0, 30), copper);
}

function buildBallpark(ctx, S, X) {
  const { world, ground } = ctx;
  const c = S.cc;
  const H = [791, 121], L1 = [-0.046, 0.999], L2 = [0.999, 0.046];
  const bis = (() => { const x = L1[0] + L2[0], z = L1[1] + L2[1], l = Math.hypot(x, z); return [x / l, z / l]; })();
  const G = ground(H[0], H[1]);
  const purple = c(0x5b3f8f), green = c(0x3f8a3a), greenL = c(0x4d9a45), dirt = c(0xb8865a), white = c(0xf2f2ee), wall = c(0x1f4a34), yellow = c(0xe4cc3a),
    seat = c(0x4f7d5e), seatL = c(0x6a9877), conc = c(0xbdb7ab), steel = c(0x2f4a3a), dark = c(0x22262b), lamp = c(0xfff6d8), pole = c(0x8d939a);
  const gy = (x, z, o) => [x, ground(x, z) + o, z];
  // purple base over the whole Chaffey Field outline, gridded so it hugs the terrain
  const fld = world.named.find((n) => n.n === 'Chaffey Field');
  const ring = fld ? (() => { const r = []; for (let i = 0; i < fld.r.length; i += 2) r.push([fld.r[i] / 10, fld.r[i + 1] / 10]); return r; })()
    : [[788.5, 116.5], [892.7, 124.8], [896.5, 160], [884.2, 194.1], [860.9, 222.7], [832.3, 225.2], [788.6, 218]];
  const fence = [[786.5, 218.5], [810, 223.6], [832.3, 225.2], [860.9, 222.7], [884.2, 194.1], [896.5, 160], [893.2, 125.4]];
  const fencePoly = [[H[0] - bis[0] * 14, H[1] - bis[1] * 14], [776, 214], ...fence, [896, 112]];
  {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of fencePoly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const st = 3;
    for (let x = x0; x < x1; x += st) for (let z = z0; z < z1; z += st) {
      if (!pip(x + st / 2, z + st / 2, fencePoly) && !pip(x + st / 2, z + st / 2, ring)) continue;
      S.quad(gy(x, z, 0.05), gy(x + st, z, 0.05), gy(x + st, z + st, 0.05), gy(x, z + st, 0.05), purple, [0, 1, 0]);
    }
  }
  // polar helper around an apex, between two directions, radius function r(dir)
  const polar = (apex, a0, a1, rf, col, off, na = 24, nr = 6) => {
    for (let i = 0; i < na; i++) for (let j = 0; j < nr; j++) {
      const pa = (k, t) => { const a = a0 + (a1 - a0) * k / na, d = [Math.cos(a), Math.sin(a)], R = rf(d) * t; return gy(apex[0] + d[0] * R, apex[1] + d[1] * R, off); };
      S.quad(pa(i, j / nr), pa(i + 1, j / nr), pa(i + 1, (j + 1) / nr), pa(i, (j + 1) / nr), col, [0, 1, 0]);
    }
  };
  const ang = (d) => Math.atan2(d[1], d[0]);
  const aL2 = ang(L2), aL1 = ang(L1); // L2 (~2.6deg) .. L1 (~92.6deg)
  // distance from apex along d to the fence polyline
  const rayFence = (o, d) => {
    let best = 140;
    for (let i = 0; i + 1 < fence.length; i++) {
      const p = fence[i], q = fence[i + 1], ex = q[0] - p[0], ez = q[1] - p[1], den = d[0] * ez - d[1] * ex; if (Math.abs(den) < 1e-6) continue;
      const t = ((p[0] - o[0]) * ez - (p[1] - o[1]) * ex) / den, s = ((p[0] - o[0]) * d[1] - (p[1] - o[1]) * d[0]) / den;
      if (t > 0 && s >= -0.05 && s <= 1.05) best = Math.min(best, t);
    }
    return best;
  };
  // fair territory grass (slightly wider than the lines, like the real cut), mowing stripes
  const apexG = [H[0] - bis[0] * 5, H[1] - bis[1] * 5];
  for (let i = 0; i < 12; i++) polar(apexG, aL2 + (aL1 - aL2) * i / 12, aL2 + (aL1 - aL2) * (i + 1) / 12, (d) => rayFence(apexG, d) - 3.2, i % 2 ? green : greenL, 0.2, 2, 12);
  // warning-track strip in front of the wall (purple turf like the foul ground)
  // infield dirt arc around the mound, radius 29 m, clipped to fair ground
  const M = [H[0] + bis[0] * 18.44, H[1] + bis[1] * 18.44];
  polar(H, aL2 - 0.02, aL1 + 0.02, (d) => {
    // distance from H along d to the circle (M, 29)
    const fx = H[0] - M[0], fz = H[1] - M[1], b = fx * d[0] + fz * d[1], cc2 = fx * fx + fz * fz - 29 * 29; return -b + Math.sqrt(Math.max(0, b * b - cc2));
  }, dirt, 0.3, 24, 4);
  // infield grass diamond
  const P = (a, b2) => [H[0] + L2[0] * a + L1[0] * b2, H[1] + L2[1] * a + L1[1] * b2];
  const dq = [P(1.8, 1.8), P(25.6, 1.8), P(25.6, 25.6), P(1.8, 25.6)].map((p) => gy(p[0], p[1], 0.38));
  S.quad(dq[0], dq[1], dq[2], dq[3], green, [0, 1, 0]);
  // mound + home circle + bases + lines
  S.cyl(M[0], ground(M[0], M[1]) + 0.3, M[1], 2.74, 2.0, 0.4, 12, dirt);
  S.cyl(H[0], ground(H[0], H[1]) + 0.3, H[1], 4, 4, 0.12, 14, dirt);
  for (const p of [P(27.43, 0), P(27.43, 27.43), P(0, 27.43)]) S.box(p[0] - 0.22, ground(p[0], p[1]) + 0.3, p[1] - 0.22, p[0] + 0.22, ground(p[0], p[1]) + 0.48, p[1] + 0.22, white);
  S.box(H[0] - 0.25, G + 0.4, H[1] - 0.25, H[0] + 0.25, G + 0.46, H[1] + 0.25, white);
  for (const d of [L1, L2]) {
    const len = rayFence(H, d), nx = -d[1] * 0.07, nz = d[0] * 0.07;
    for (let k = 0; k < 8; k++) {
      const a = len * k / 8, b2 = len * (k + 1) / 8;
      S.quad(gy(H[0] + d[0] * a + nx, H[1] + d[1] * a + nz, 0.44), gy(H[0] + d[0] * b2 + nx, H[1] + d[1] * b2 + nz, 0.44), gy(H[0] + d[0] * b2 - nx, H[1] + d[1] * b2 - nz, 0.44), gy(H[0] + d[0] * a - nx, H[1] + d[1] * a - nz, 0.44), white, [0, 1, 0]);
    }
    // foul pole
    const fp = [H[0] + d[0] * (len + 0.6), H[1] + d[1] * (len + 0.6)];
    S.box(fp[0] - 0.2, ground(fp[0], fp[1]), fp[1] - 0.2, fp[0] + 0.2, ground(fp[0], fp[1]) + 20, fp[1] + 0.2, yellow);
  }
  // outfield wall (smoothed), padded dark green with a yellow top line
  const fs = [];
  for (let i = 0; i + 1 < fence.length; i++) {
    const p0 = fence[Math.max(0, i - 1)], p1 = fence[i], p2 = fence[i + 1], p3 = fence[Math.min(fence.length - 1, i + 2)];
    for (let k = 0; k < 4; k++) {
      const t = k / 4, t2 = t * t, t3 = t2 * t;
      fs.push([0, 1].map((j) => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  fs.push(fence[fence.length - 1]);
  const segs = [];
  for (let i = 0; i + 1 < fs.length; i++) {
    const p = fs[i], q = fs[i + 1], ya = ground(p[0], p[1]), yb = ground(q[0], q[1]);
    const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.25, nz = dx / L * 0.25;
    S.obox([(p[0] + q[0]) / 2, (ya + yb) / 2 + 1.1, (p[1] + q[1]) / 2], [dx / 2, (yb - ya) / 2, dz / 2], [0, 1.5, 0], [nx, 0, nz], wall);
    S.quad([p[0], ya + 2.6, p[1]], [q[0], yb + 2.6, q[1]], [q[0], yb + 2.75, q[1]], [p[0], ya + 2.75, p[1]], yellow, [H[0] - p[0], 0, H[1] - p[1]]);
    segs.push(p[0], p[1], q[0], q[1]);
  }
  if (ctx.spatial && ctx.spatial.addSegments) ctx.spatial.addSegments(segs, G + 2.4);
  // batter's eye in centre field
  { const p = [H[0] + bis[0] * 128, H[1] + bis[1] * 128], t = [-bis[1], bis[0]], y = ground(p[0], p[1]);
    S.obox([p[0], y + 6, p[1]], [t[0] * 9, 0, t[1] * 9], [0, 6, 0], [bis[0] * 0.4, 0, bis[1] * 0.4], dark); }
  // scoreboard beyond left-centre
  { const p = [812, 236], toH = [H[0] - p[0], H[1] - p[1]], l = Math.hypot(...toH), f = [toH[0] / l, toH[1] / l], t = [-f[1], f[0]], y = ground(p[0], p[1]);
    for (const s of [-4, 4]) S.box(p[0] + t[0] * s - 0.3, y, p[1] + t[1] * s - 0.3, p[0] + t[0] * s + 0.3, y + 7, p[1] + t[1] * s + 0.3, pole);
    S.obox([p[0], y + 9.5, p[1]], [t[0] * 6.5, 0, t[1] * 6.5], [0, 3, 0], [f[0] * 0.5, 0, f[1] * 0.5], dark);
    X.quad([p[0] + f[0] * 0.55 - t[0] * 6, y + 10.2, p[1] + f[1] * 0.55 - t[1] * 6], [p[0] + f[0] * 0.55 + t[0] * 6, y + 10.2, p[1] + f[1] * 0.55 + t[1] * 6],
      [p[0] + f[0] * 0.55 + t[0] * 6, y + 12.2, p[1] + f[1] * 0.55 + t[1] * 6], [p[0] + f[0] * 0.55 - t[0] * 6, y + 12.2, p[1] + f[1] * 0.55 - t[1] * 6], [1, 1, 1], [f[0], 0, f[1]], [[1, 0], [0, 0], [0, 1 / 3], [1, 1 / 3]]);
    for (let k = -4; k <= 4; k++) { const q = [p[0] + f[0] * 0.56 + t[0] * k * 1.3, p[1] + f[1] * 0.56 + t[1] * k * 1.3];
      S.quad([q[0] - t[0] * 0.5, y + 7.4, q[1] - t[1] * 0.5], [q[0] + t[0] * 0.5, y + 7.4, q[1] + t[1] * 0.5], [q[0] + t[0] * 0.5, y + 9.4, q[1] + t[1] * 0.5], [q[0] - t[0] * 0.5, y + 9.4, q[1] - t[1] * 0.5], k % 3 ? c(0xcfa94a) : c(0x9fd86a), [f[0], 0, f[1]]); } }
  // light towers
  for (const p of [[768, 96], [846, 88], [910, 136], [903, 205], [822, 240], [760, 206]]) {
    const y = ground(p[0], p[1]), f = [H[0] + bis[0] * 50 - p[0], H[1] + bis[1] * 50 - p[1]], l = Math.hypot(...f), d = [f[0] / l, f[1] / l], t = [-d[1], d[0]];
    S.cyl(p[0], y, p[1], 0.45, 0.3, 30, 6, pole, false);
    S.obox([p[0] + d[0] * 0.6, y + 30.5, p[1] + d[1] * 0.6], [t[0] * 2.6, 0, t[1] * 2.6], [0, 1.5, 0], [d[0] * 0.3, 0, d[1] * 0.3], pole);
    for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) S.box(p[0] + d[0] * 0.95 + t[0] * i * 1.0 - 0.3, y + 29.3 + j * 1.0, p[1] + d[1] * 0.95 + t[1] * i * 1.0 - 0.3, p[0] + d[0] * 0.95 + t[0] * i * 1.0 + 0.3, y + 29.9 + j * 1.0, p[1] + d[1] * 0.95 + t[1] * i * 1.0 + 0.3, lamp);
  }
  // dugouts
  for (const [d, side] of [[L1, 1], [L2, -1]]) {
    const n = [-d[1] * side, d[0] * side];
    const a = [H[0] + d[0] * 9 + n[0] * 9, H[1] + d[1] * 9 + n[1] * 9], b2 = [H[0] + d[0] * 22 + n[0] * 9, H[1] + d[1] * 22 + n[1] * 9];
    const y = ground(a[0], a[1]) - 0.8;
    S.obox([(a[0] + b2[0]) / 2, y + 0.6, (a[1] + b2[1]) / 2], [(b2[0] - a[0]) / 2, 0, (b2[1] - a[1]) / 2], [0, 1.2, 0], [n[0] * 1.6, 0, n[1] * 1.6], c(0x2c3a33));
    S.obox([(a[0] + b2[0]) / 2 - n[0] * 0.3, y + 1.9, (a[1] + b2[1]) / 2 - n[1] * 0.3], [(b2[0] - a[0]) / 2 * 1.05, 0, (b2[1] - a[1]) / 2 * 1.05], [0, 0.12, 0], [n[0] * 2.1, 0, n[1] * 2.1], purple);
  }
  // ---- grandstands from the OSM footprints ----
  const stand = (inner, outer, rows, h0, h1, roofY, col1) => {
    const N = inner.length;
    for (let i = 0; i + 1 < N; i++) {
      const A0 = inner[i], B0 = inner[i + 1], A1 = outer[i], B1 = outer[i + 1];
      const yA = ground(A0[0], A0[1]), yB = ground(B0[0], B0[1]);
      const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const tow = [(A0[0] + B0[0]) / 2 - (A1[0] + B1[0]) / 2, 0, (A0[1] + B0[1]) / 2 - (A1[1] + B1[1]) / 2];
      S.quad([A0[0], yA - 0.5, A0[1]], [B0[0], yB - 0.5, B0[1]], [B0[0], G + h0, B0[1]], [A0[0], G + h0, A0[1]], c(0x2c3a33), tow);
      for (let k = 0; k < rows; k++) {
        const t0 = k / rows, t1 = (k + 1) / rows, y0 = G + h0 + (h1 - h0) * t0, y1 = G + h0 + (h1 - h0) * t1;
        const a0 = lerp(A0, A1, t0), b0 = lerp(B0, B1, t0), a1 = lerp(A0, A1, t1), b1 = lerp(B0, B1, t1);
        S.quad([a0[0], y1, a0[1]], [b0[0], y1, b0[1]], [b0[0], y0, b0[1]], [a0[0], y0, a0[1]], conc, tow);
        S.quad([a0[0], y1, a0[1]], [b0[0], y1, b0[1]], [b1[0], y1, b1[1]], [a1[0], y1, a1[1]], k % 2 ? col1 : seatL, [0, 1, 0]);
      }
      const yo = G + h1;
      S.quad([A1[0], ground(A1[0], A1[1]) - 0.5, A1[1]], [B1[0], ground(B1[0], B1[1]) - 0.5, B1[1]], [B1[0], yo + 1.2, B1[1]], [A1[0], yo + 1.2, A1[1]], conc, [-tow[0], 0, -tow[2]]);
      if (roofY) {
        const ri = lerp(A1, A0, 1.08), rj = lerp(B1, B0, 1.08);
        S.quad([A1[0], G + roofY, A1[1]], [B1[0], G + roofY, B1[1]], [rj[0], G + roofY + 0.8, rj[1]], [ri[0], G + roofY + 0.8, ri[1]], steel, [0, 1, 0]);
        S.quad([A1[0], G + roofY - 0.2, A1[1]], [B1[0], G + roofY - 0.2, B1[1]], [rj[0], G + roofY + 0.6, rj[1]], [ri[0], G + roofY + 0.6, ri[1]], c(0x56625a), [0, -1, 0]);
        S.quad([ri[0], G + roofY - 0.6, ri[1]], [rj[0], G + roofY - 0.6, rj[1]], [rj[0], G + roofY + 0.8, rj[1]], [ri[0], G + roofY + 0.8, ri[1]], steel, tow);
        S.quad([A1[0], yo + 1.2, A1[1]], [B1[0], yo + 1.2, B1[1]], [B1[0], G + roofY, B1[1]], [A1[0], G + roofY, A1[1]], c(0x3a4a40), [-tow[0], 0, -tow[2]]);
        if (i % 3 === 0) { const m = lerp(A0, A1, 0.97); S.box(m[0] - 0.25, G + h1, m[1] - 0.25, m[0] + 0.25, G + roofY, m[1] + 0.25, steel); }
      }
    }
    // end caps
    for (const [i, s] of [[0, 1], [N - 1, -1]]) {
      const a = inner[i], o = outer[i], d = [o[0] - a[0], o[1] - a[1]], L = Math.hypot(...d), u = [d[0] / L, d[1] / L], nb = i ? inner[i - 1] : inner[i + 1];
      const hint = [a[0] - nb[0], 0, a[1] - nb[1]];
      const top = roofY ? roofY : h1 + 1.2;
      S.poly([[0, -0.5], [L, -0.5], [L, top], [0, h0]], (p) => [a[0] + u[0] * p[0], G + p[1], a[1] + u[1] * p[0]], c(0x3a4a40), hint);
    }
  };
  const fp = (id) => { const b = world.buildings.find((q) => q.id === id); if (!b) return null; const r = []; for (let i = 0; i < b.r.length; i += 2) r.push([b.r[i] / 10, b.r[i + 1] / 10]); return r; };
  const main = fp(STANDS[0]);
  if (main && main.length === 26) {
    const outer = resample([main[24], main[25], ...main.slice(0, 12)], 26);
    const inner = resample([main[23], ...main.slice(12, 23).reverse()], 26);
    stand(inner, outer, 12, 1.3, 9.5, 14.5, seat);
  }
  const b2 = fp(STANDS[1]);
  if (b2 && b2.length === 8) stand([b2[0], b2[7]], [b2[1], b2[6]], 6, 1.0, 5.5, 0, seat);
  const b3 = fp(STANDS[2]);
  if (b3 && b3.length === 4) stand([b3[2], b3[3]], [b3[1], b3[0]], 7, 1.0, 6.5, 0, seat);
}

export default {
  name: 'Hec Edmundson Pavilion + Husky Ballpark',
  replaces: [HEC, ...STANDS],
  build(ctx) {
    const { THREE, group, makeLit } = ctx;
    const S1 = kit(THREE), S2 = kit(THREE), X = kit(THREE);
    buildHec(ctx, S1, X);
    buildBallpark(ctx, S2, X);
    const mat = makeLit({ vcol: true, gradient: { bottom: 0xc4c4c4, top: 0xffffff, y: [-40, -15] } });
    const mats = [new THREE.Mesh(S1.geo(), mat), new THREE.Mesh(S2.geo(), mat), new THREE.Mesh(X.geo(), makeLit({ vcol: true, map: signTex(THREE) }))];
    for (const m of mats) { m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); }
    return { tris: S1.tris() + S2.tris() + X.tris(), calls: 3 };
  },
};
