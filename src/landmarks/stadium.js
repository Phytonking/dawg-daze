// Husky Stadium (1920, renovated 2013). Field runs WNW-ESE with the open east end facing Union Bay.
// Sunken bowl (lower tier dug into grade), two tall north/south upper decks with huge cantilevered
// steel roofs (dark truss underside, pale top), purple sideline sections, aluminium benches,
// east-end video board on legs. Collision: bowl front wall + outer outline, open corridor at the east end.
// Refs viewed: Commons "Husky Stadium - March 19, 2016" (inside, looking east), "Husky Stadium from
// Foster Island 01" (two roofs from the bay), "Husky Stadium Lake Washington" (pre-2011 profile),
// "Husky Stadium from Montlake Boulevard (WA-513)" (pre-2011 west side).

const ID = 'r3389103';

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

function fieldTexture(THREE) {
  const W = 512, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  // --- field: u in [-61,61] -> 0..512, v in [-35,35] -> 0..256
  const sx = W / 122, sy = 256 / 70, U = (u) => (u + 61) * sx, V = (v) => (v + 35) * sy;
  x.fillStyle = '#3f7a34'; x.fillRect(0, 0, W, 256);
  for (let k = -10; k < 10; k++) { x.fillStyle = k % 2 ? '#478a3a' : '#3d7633'; x.fillRect(U(k * 4.572), V(-24.4), 4.572 * sx, 48.8 * sy); }
  // end zones (purple, gold lettering)
  x.fillStyle = '#4b2e83'; x.fillRect(U(-54.86), V(-24.4), 9.14 * sx, 48.8 * sy); x.fillRect(U(45.72), V(-24.4), 9.14 * sx, 48.8 * sy);
  x.fillStyle = '#e8d3a2'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [u, r] of [[-50.3, -Math.PI / 2], [50.3, Math.PI / 2]]) { x.save(); x.translate(U(u), V(0)); x.rotate(r); x.fillText('HUSKIES', 0, 0); x.restore(); }
  // lines
  x.fillStyle = '#f4f4ee';
  for (let k = -10; k <= 10; k++) x.fillRect(U(k * 4.572) - 0.8, V(-24.4), 1.6, 48.8 * sy);
  x.fillRect(U(-54.86), V(-24.4) - 1, 109.7 * sx, 2); x.fillRect(U(-54.86), V(24.4) - 1, 109.7 * sx, 2);
  x.fillRect(U(-54.86) - 1, V(-24.4), 2, 48.8 * sy); x.fillRect(U(54.86) - 1, V(-24.4), 2, 48.8 * sy);
  for (let k = -49; k <= 49; k++) { const u = k * 0.9144; if (Math.abs(u) > 45.7) continue; x.fillRect(U(u), V(-3.1), 1, 3); x.fillRect(U(u), V(3.1) - 3, 1, 3); }
  x.font = 'bold 14px sans-serif';
  for (let k = 1; k <= 9; k++) { const yd = k <= 5 ? k * 10 : (10 - k) * 10, u = -45.72 + k * 9.144; x.fillText(String(yd), U(u), V(-17)); x.fillText(String(yd), U(u), V(17)); }
  // midfield W
  x.fillStyle = '#4b2e83'; x.font = 'bold 54px serif'; x.fillText('W', U(0), V(0) + 3);
  x.strokeStyle = '#e8d3a2'; x.lineWidth = 2; x.strokeText('W', U(0), V(0) + 3);
  // sideline team area tint
  x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(U(-27), V(-30), 54 * sx, 3 * sy); x.fillRect(U(-27), V(27), 54 * sx, 3 * sy);
  // --- scoreboard face: rows 256..416
  const g = x.createLinearGradient(0, 256, 0, 416); g.addColorStop(0, '#1b1530'); g.addColorStop(1, '#0d0b18');
  x.fillStyle = g; x.fillRect(0, 256, W, 160);
  x.fillStyle = '#4b2e83'; x.fillRect(8, 264, W - 16, 22);
  x.fillStyle = '#e8d3a2'; x.font = 'bold italic 18px sans-serif'; x.fillText('HUSKY STADIUM', W / 2, 276);
  x.fillStyle = '#2a7bd0'; x.fillRect(150, 294, 212, 112);
  x.fillStyle = '#7fd34a'; x.fillRect(158, 300, 196, 100);
  x.fillStyle = '#4b2e83'; x.font = 'bold 80px serif'; x.fillText('W', 256, 352);
  x.fillStyle = '#ffd860'; x.font = 'bold 28px monospace';
  x.fillText('HOME 42', 76, 330); x.fillText('VIS 7', 436, 330);
  x.fillStyle = '#c33'; x.font = 'bold 18px monospace'; x.fillText('4TH 0:58', 76, 370); x.fillText('3RD & 2', 436, 370);
  // --- scoreboard back: rows 416..512
  x.fillStyle = '#e9e6df'; x.fillRect(0, 416, W, 96);
  x.fillStyle = '#4b2e83'; x.font = 'bold 76px serif'; x.fillText('W', 256, 466);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}

function seatTexture(THREE) {
  // one bench row: pale aluminium tread, darker riser with a shadow line; an aisle strip on the left edge
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 16; const x = cv.getContext('2d');
  x.fillStyle = '#e9ebee'; x.fillRect(0, 0, 64, 16);
  x.fillStyle = '#f7f8fa'; x.fillRect(0, 1, 64, 3);
  x.fillStyle = '#9a9ca3'; x.fillRect(0, 9, 64, 7);
  x.fillStyle = '#6d6f76'; x.fillRect(0, 9, 64, 2);
  x.fillStyle = '#c9c4b8'; x.fillRect(0, 0, 4, 16);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
  return t;
}

export default {
  name: 'Husky Stadium',
  replaces: [ID],
  dropCollision: true,
  build(ctx) {
    const { THREE, group, makeLit, world, spatial, ground } = ctx;
    // Field frame from the stadium's inner hole: centre and an 18 deg rotation (field axis WNW-ESE).
    let cx = 604.36, cz = 635.17;
    const rec = world.buildings.find((b) => b.id === ID);
    if (rec && rec.hl && rec.hl[0]) { const h = rec.hl[0]; let sx = 0, sz = 0; for (let i = 0; i < h.length; i += 2) { sx += h[i] / 10; sz += h[i + 1] / 10; } cx = sx / (h.length / 2); cz = sz / (h.length / 2); }
    const A = 18 * Math.PI / 180, U0 = Math.cos(A), U1 = Math.sin(A), V0 = -Math.sin(A), V1 = Math.cos(A);
    const F = Math.max(ground(cx, cz), ground(cx + 40 * U0, cz + 40 * U1), ground(cx - 40 * U0, cz - 40 * U1)) + 0.05;
    const W = (u, y, v) => [cx + u * U0 + v * V0, y, cz + u * U1 + v * V1];
    const Wd = (u, y, v) => [u * U0 + v * V0, y, u * U1 + v * V1];
    const S = kit(THREE), K = kit(THREE), X = kit(THREE); // structure (vcol), seats (vcol x rows tex), textured field/board
    const c = S.cc;
    const COL = {
      conc: c(0xc4beb2), concD: c(0x9e988c), wallP: c(0x3b2866), purple: c(0x5a3c98), seat: c(0xd8dade), seatW: c(0xc8ccd2),
      steel: c(0x4a4f57), steelD: c(0x33373d), roofTop: c(0xd3d6da), roofBot: c(0x767c85), glass: c(0x2a3442), glassL: c(0x5d6f80),
      gold: c(0xe2c84a), ribbon: c(0x4b2e83), light: c(0xfffbe8), black: c(0x1c1d22), track: c(0x3d6e33),
    };

    // ---------- lower bowl: open rounded-rect path around the field, gap at the east end ----------
    const a = 61, b = 35.5, r = 16, gap = 12;
    const path = [];
    const pushSide = (u0, v0, u1, v1, nu, nv) => { const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.round(L / 8)); for (let i = 0; i < n; i++) { const t = i / n; path.push({ u: u0 + (u1 - u0) * t, v: v0 + (v1 - v0) * t, nu, nv }); } };
    const pushArc = (cu, cv, t0, t1) => { const n = 6; for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * i / n; path.push({ u: cu + Math.cos(t) * r, v: cv + Math.sin(t) * r, nu: Math.cos(t), nv: Math.sin(t) }); } };
    pushSide(a, gap, a, b - r, 1, 0);
    pushArc(a - r, b - r, 0, Math.PI / 2);
    pushSide(a - r, b, -a + r, b, 0, 1);
    pushArc(-a + r, b - r, Math.PI / 2, Math.PI);
    pushSide(-a, b - r, -a, -b + r, -1, 0);
    pushArc(-a + r, -b + r, Math.PI, Math.PI * 1.5);
    pushSide(-a + r, -b, a - r, -b, 0, -1);
    pushArc(a - r, -b + r, Math.PI * 1.5, Math.PI * 2);
    path.push({ u: a, v: -b + r, nu: 1, nv: 0 });
    pushSide(a, -b + r, a, -gap, 1, 0); path.push({ u: a, v: -gap, nu: 1, nv: 0 });
    const tread = 0.85, rise = 0.42, wallH = 1.6;
    let s = 0;
    path.forEach((p, i) => {
      if (i) s += Math.hypot(p.u - path[i - 1].u, p.v - path[i - 1].v);
      p.s = s;
      const w = Math.max(0, -p.nu), e = Math.max(0, p.nu);
      p.K = Math.round(26 + 15 * w * w - 13 * e * e);
      p.D = 0.6 + p.K * tread; p.top = F + wallH + p.K * rise;
    });
    const Q = (p, d, y) => W(p.u + p.nu * d, y, p.v + p.nv * d);
    for (let i = 0; i + 1 < path.length; i++) {
      const A0 = path[i], B0 = path[i + 1], nu = (A0.nu + B0.nu) / 2, nv = (A0.nv + B0.nv) / 2, out = Wd(nu, 0, nv), inn = Wd(-nu, 0, -nv);
      const mu = (A0.u + B0.u) / 2, mv = (A0.v + B0.v) / 2;
      S.quad(Q(A0, 0, F - 0.3), Q(B0, 0, F - 0.3), Q(B0, 0, F + wallH), Q(A0, 0, F + wallH), COL.wallP, inn);
      S.quad(Q(A0, 0, F + wallH), Q(B0, 0, F + wallH), Q(B0, 0.6, F + wallH), Q(A0, 0.6, F + wallH), COL.conc, [0, 1, 0]);
      // rake in three row bands; purple chairbacks in the sideline middle band
      const side = Math.abs(nv) > 0.7 && Math.abs(mu) < 42;
      const bands = [[0, 4], [4, 19], [19, 99]];
      for (const [r0, r1] of bands) {
        const ka0 = Math.min(r0, A0.K), ka1 = Math.min(r1, A0.K), kb0 = Math.min(r0, B0.K), kb1 = Math.min(r1, B0.K);
        if (ka1 <= ka0 && kb1 <= kb0) continue;
        const col = side && r0 === 4 ? COL.purple : (r0 === 19 ? COL.seatW : COL.seat);
        K.quad(Q(A0, 0.6 + ka0 * tread, F + wallH + ka0 * rise), Q(B0, 0.6 + kb0 * tread, F + wallH + kb0 * rise),
          Q(B0, 0.6 + kb1 * tread, F + wallH + kb1 * rise), Q(A0, 0.6 + ka1 * tread, F + wallH + ka1 * rise), col, [0, 1, 0],
          [[A0.s / 12, ka0], [B0.s / 12, kb0], [B0.s / 12, kb1], [A0.s / 12, ka1]]);
      }
      S.quad(Q(A0, A0.D, A0.top), Q(B0, B0.D, B0.top), Q(B0, B0.D + 3, B0.top), Q(A0, A0.D + 3, A0.top), COL.conc, [0, 1, 0]);
      S.quad(Q(A0, A0.D + 3, A0.top + 1.1), Q(B0, B0.D + 3, B0.top + 1.1), Q(B0, B0.D + 3, F - 2), Q(A0, A0.D + 3, F - 2), COL.concD, out);
      S.quad(Q(A0, A0.D + 2.7, A0.top + 1.1), Q(B0, B0.D + 2.7, B0.top + 1.1), Q(B0, B0.D + 3, B0.top + 1.1), Q(A0, A0.D + 3, A0.top + 1.1), COL.conc, [0, 1, 0]);
      S.quad(Q(A0, A0.D + 2.7, A0.top), Q(B0, B0.D + 2.7, B0.top), Q(B0, B0.D + 2.7, B0.top + 1.1), Q(A0, A0.D + 2.7, A0.top + 1.1), COL.conc, inn);
    }
    // end caps at the east gap
    for (const [p, dir] of [[path[0], -1], [path[path.length - 1], 1]]) {
      const pts = [[0, F - 0.3], [0, F + wallH], [0.6, F + wallH], [p.D, p.top], [p.D + 3, p.top], [p.D + 3, p.top + 1.1], [p.D + 3, F - 0.3]];
      S.poly(pts, (q) => Q(p, q[0], q[1]), COL.concD, Wd(0, 0, dir));
    }

    // ---------- upper decks with cantilever roofs (north is the bigger one) ----------
    function stand(sg, u0, u1, vFront, yFront, vBack, yBack, roofY, roofFront) {
      const V = (v) => sg * v, hint = (x) => Wd(0, 0, sg * x);
      const vb = vBack + 2;
      // suite level glass band under the upper deck front
      for (const [y0, y1, col] of [[F + 12.2, F + 13, COL.conc], [F + 13, yFront - 2.4, COL.glass]]) {
        S.quad(W(u0, y0, V(vFront - 5)), W(u1, y0, V(vFront - 5)), W(u1, y1, V(vFront - 5)), W(u0, y1, V(vFront - 5)), col, hint(-1));
      }
      // ribbon board fascia + seats
      S.obox(W((u0 + u1) / 2, yFront - 1.2, V(vFront + 0.5)), Wd((u1 - u0) / 2, 0, 0), [0, 1.25, 0], Wd(0, 0, 0.5), COL.ribbon);
      const us = [u0, -38, 38, u1], fr = [0, 0.3, 0.62, 1];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const ua = us[i], ub = us[i + 1], f0 = fr[j], f1 = fr[j + 1];
        const va = vFront + (vBack - vFront) * f0, vb2 = vFront + (vBack - vFront) * f1, ya = yFront + (yBack - yFront) * f0, yb = yFront + (yBack - yFront) * f1;
        const rows = Math.hypot(vBack - vFront, yBack - yFront) / 0.95;
        const col = j === 2 ? COL.seatW : COL.seat;
        K.quad(W(ua, ya, V(va)), W(ub, ya, V(va)), W(ub, yb, V(vb2)), W(ua, yb, V(vb2)), col, [0, 1, 0],
          [[ua / 12, rows * f0], [ub / 12, rows * f0], [ub / 12, rows * f1], [ua / 12, rows * f1]]);
      }
      // soffit under the rake
      S.quad(W(u0, yFront - 2.4, V(vFront)), W(u1, yFront - 2.4, V(vFront)), W(u1, yBack - 2.4, V(vBack)), W(u0, yBack - 2.4, V(vBack)), COL.concD, [0, -1, 0]);
      // back wall: concourse, glass band, then steel frame with beam bands
      const bands = [[F - 1.5, F + 12.2, COL.conc], [F + 12.2, F + 16, COL.glass], [F + 16, yBack - 8, COL.steel], [yBack - 8, yBack - 6.5, COL.conc], [yBack - 6.5, roofY, COL.steel]];
      for (const [y0, y1, col] of bands) S.quad(W(u0, y0, V(vb)), W(u1, y0, V(vb)), W(u1, y1, V(vb)), W(u0, y1, V(vb)), col, hint(1));
      S.quad(W(u0, yBack, V(vBack)), W(u1, yBack, V(vBack)), W(u1, yBack, V(vb)), W(u0, yBack, V(vb)), COL.conc, [0, 1, 0]);
      S.quad(W(u0, yBack, V(vBack)), W(u1, yBack, V(vBack)), W(u1, roofY, V(vBack)), W(u0, roofY, V(vBack)), COL.steelD, hint(-1));
      // diagonal bracing on the back
      for (let u = u0; u + 20 <= u1 + 0.1; u += 20) {
        S.beam(W(u, F + 16, V(vb + 0.4)), W(u + 20, yBack - 8, V(vb + 0.4)), 0.6, 0.6, COL.steelD);
        S.beam(W(u + 20, F + 16, V(vb + 0.4)), W(u, yBack - 8, V(vb + 0.4)), 0.6, 0.6, COL.steelD);
      }
      for (let u = u0; u <= u1 + 0.1; u += 10) S.beam(W(u, F - 1, V(vb + 0.5)), W(u, roofY, V(vb + 0.5)), 0.9, 0.9, COL.steelD);
      // end walls (side profile of the stand)
      for (const [u, dir] of [[u0, -1], [u1, 1]]) {
        const pts = [[vFront - 5, F - 1.5], [vFront - 5, F + 12.2], [vFront, yFront - 2.4], [vFront + 8, yFront - 2.4 + 8 * (yBack - yFront) / (vBack - vFront)], [vFront + 8, F + 12.2], [vb, F + 12.2], [vb, F - 1.5]];
        S.poly(pts, (q) => W(u, q[1], V(q[0])), COL.concD, Wd(dir, 0, 0));
        // open raker frame under the upper deck: columns + diagonals, rake edge beam
        S.beam(W(u, yFront, V(vFront)), W(u, yBack, V(vBack)), 0.9, 1.4, COL.steelD);
        for (let k = 1; k <= 4; k++) {
          const v = vFront + 8 + (vb - vFront - 8) * k / 4, yr = yFront - 2.4 + (Math.min(v, vBack) - vFront) * (yBack - yFront) / (vBack - vFront);
          S.beam(W(u, F + 12.2, V(v)), W(u, yr, V(v)), 0.8, 0.8, COL.steelD);
          const v0 = vFront + 8 + (vb - vFront - 8) * (k - 1) / 4;
          S.beam(W(u, F + 12.2, V(v0)), W(u, yr, V(v)), 0.5, 0.5, COL.steel);
        }
      }
      // roof slab: pale top, dark underside, steel edges
      const ru0 = u0 - 4, ru1 = u1 + 4, t = 1.2;
      const rp = (u, v, y) => W(u, y, V(v));
      S.quad(rp(ru0, vb, roofY + t), rp(ru1, vb, roofY + t), rp(ru1 - 6, roofFront, roofY + t + 0.8), rp(ru0 + 6, roofFront, roofY + t + 0.8), COL.roofTop, [0, 1, 0]);
      S.quad(rp(ru0, vb, roofY), rp(ru1, vb, roofY), rp(ru1 - 6, roofFront, roofY + 0.8), rp(ru0 + 6, roofFront, roofY + 0.8), COL.roofBot, [0, -1, 0]);
      S.quad(rp(ru0, vb, roofY), rp(ru1, vb, roofY), rp(ru1, vb, roofY + t), rp(ru0, vb, roofY + t), COL.steel, hint(1));
      for (const [ua, ub, dir] of [[ru0, ru0 + 6, -1], [ru1, ru1 - 6, 1]]) S.quad(rp(ua, vb, roofY), rp(ub, roofFront, roofY + 0.8), rp(ub, roofFront, roofY + t + 0.8), rp(ua, vb, roofY + t), COL.steel, Wd(dir, 0, 0));
      // deep front truss fascia with light fixtures
      const fu0 = ru0 + 6, fu1 = ru1 - 6;
      S.quad(rp(fu0, roofFront, roofY - 2.6), rp(fu1, roofFront, roofY - 2.6), rp(fu1, roofFront, roofY + t + 0.8), rp(fu0, roofFront, roofY + t + 0.8), COL.steelD, hint(-1));
      S.quad(rp(fu0, roofFront + 2, roofY - 2.6), rp(fu1, roofFront + 2, roofY - 2.6), rp(fu1, roofFront, roofY - 2.6), rp(fu0, roofFront, roofY - 2.6), COL.steel, [0, -1, 0]);
      for (let u = fu0 + 3; u < fu1; u += 7) S.box(...rp(u - 0.7, roofFront - 0.2, roofY - 3.2), ...rp(u + 0.7, roofFront + 0.6, roofY - 2.6), COL.light);
      // underside trusses: ribs from the back column line to the front fascia, with diagonals
      for (let u = u0; u <= u1 + 0.1; u += 12) {
        S.beam(rp(u, vb - 0.5, yBack - 1), rp(u, roofFront + 1, roofY - 2.4), 0.7, 0.9, COL.steelD);
        const n = 6;
        for (let k = 0; k < n; k++) {
          const f0 = k / n, f1 = (k + 1) / n, vA = vb + (roofFront - vb) * f0, vB = vb + (roofFront - vb) * f1;
          const yA = yBack - 1 + (roofY - 2.4 - yBack + 1) * f0, yB = yBack - 1 + (roofY - 2.4 - yBack + 1) * f1;
          S.beam(rp(u, vA, k % 2 ? roofY : yA), rp(u, vB, k % 2 ? yB : roofY), 0.35, 0.35, COL.steel);
        }
      }
      // cross-girders under the roof
      for (const f of [0.35, 0.7]) { const v = vb + (roofFront - vb) * f; S.beam(rp(u0, v, roofY - 0.6), rp(u1, v, roofY - 0.6), 0.5, 1.1, COL.steelD); }
    }
    stand(-1, -62, 60, 57, F + 19, 108, F + 50, F + 55, 49);
    stand(1, -58, 56, 57, F + 17, 99, F + 43, F + 48, 50);

    // ---------- east-end video board on legs ----------
    const sbU = 79, sbY0 = F + 12, sbY1 = F + 24, sbW = 14;
    for (const v of [-sbW - 0.9, sbW + 0.9]) S.obox(W(sbU + 0.6, (F - 0.5 + sbY1) / 2, v), Wd(0.9, 0, 0), [0, (sbY1 - F + 0.5) / 2, 0], Wd(0, 0, 0.9), COL.steelD);
    S.obox(W(sbU + 0.6, (sbY0 + sbY1) / 2, 0), Wd(1.1, 0, 0), [0, (sbY1 - sbY0) / 2, 0], Wd(0, 0, sbW), COL.black);
    S.obox(W(sbU + 0.6, sbY1 + 0.4, 0), Wd(1.4, 0, 0), [0, 0.4, 0], Wd(0, 0, sbW + 1.8), COL.ribbon);
    // textured faces (front toward the field, back toward the lake)
    const f0 = 256 / 512, f1 = 416 / 512, b0 = 416 / 512;
    X.quad(W(sbU - 0.52, sbY0 + 0.5, sbW - 0.5), W(sbU - 0.52, sbY0 + 0.5, -sbW + 0.5), W(sbU - 0.52, sbY1 - 0.4, -sbW + 0.5), W(sbU - 0.52, sbY1 - 0.4, sbW - 0.5), [1, 1, 1], Wd(-1, 0, 0),
      [[1, 1 - f1], [0, 1 - f1], [0, 1 - f0], [1, 1 - f0]]);
    X.quad(W(sbU + 1.72, sbY0 + 0.5, -sbW + 0.5), W(sbU + 1.72, sbY0 + 0.5, sbW - 0.5), W(sbU + 1.72, sbY1 - 0.4, sbW - 0.5), W(sbU + 1.72, sbY1 - 0.4, -sbW + 0.5), [1, 1, 1], Wd(1, 0, 0),
      [[1, 0], [0, 0], [0, 1 - b0], [1, 1 - b0]]);
    // ---------- the field (one textured quad, canvas painted) ----------
    X.quad(W(-61, F + 0.03, -35), W(61, F + 0.03, -35), W(61, F + 0.03, 35), W(-61, F + 0.03, 35), [1, 1, 1], [0, 1, 0],
      [[0, 1], [1, 1], [1, 1 - 256 / 512], [0, 1 - 256 / 512]]);
    // goal posts (gold) at both end lines
    for (const u of [-54.86 - 0.3, 54.86 + 0.3]) {
      const sg = Math.sign(u);
      S.beam(W(u + sg * 1.8, F, 0), W(u + sg * 1.8, F + 3.05, 0), 0.25, 0.25, COL.gold);
      S.beam(W(u + sg * 1.8, F + 3.05, 0), W(u, F + 3.05, 0), 0.22, 0.22, COL.gold);
      S.beam(W(u, F + 3.05, -2.8), W(u, F + 3.05, 2.8), 0.2, 0.2, COL.gold);
      for (const v of [-2.8, 2.8]) S.beam(W(u, F + 3.05, v), W(u, F + 10.5, v), 0.16, 0.16, COL.gold);
    }

    // ---------- meshes ----------
    const grad = { bottom: 0xbdbdbd, top: 0xffffff, y: [F, F + 30] };
    // night: the structure keeps a faint cool lift so the bowl doesn't read as a black hole against the sky
    const mS = new THREE.Mesh(S.geo(), makeLit({ vcol: true, gradient: grad, emissive: 0x101218 }));
    // night: a soft floodlit wash over the field and lower seats
    if (ctx.lightPool) for (const u of [-45, -15, 15, 45]) for (const v of [-22, 0, 22]) { const p = W(u, 0, v); ctx.lightPool(p[0], p[2], 30, 0.16); }
    const mK = new THREE.Mesh(K.geo(), makeLit({ vcol: true, map: seatTexture(THREE) }));
    const mX = new THREE.Mesh(X.geo(), makeLit({ vcol: true, map: fieldTexture(THREE) }));
    for (const m of [mS, mK, mX]) { m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); }

    // ---------- collision ----------
    if (spatial) {
      const segs = [];
      const L = (p, q) => { const A1 = W(p[0], 0, p[1]), B1 = W(q[0], 0, q[1]); segs.push(A1[0], A1[2], B1[0], B1[2]); };
      // bowl front wall (the field side): low top so the field itself stays walkable
      for (let i = 0; i + 1 < path.length; i++) L([path[i].u, path[i].v], [path[i + 1].u, path[i + 1].v]);
      if (spatial.addSegments) spatial.addSegments(segs.splice(0), F + wallH);
      // corridor walls at the open east end
      const pS = path[0], pN = path[path.length - 1];
      L([pS.u, pS.v], [pS.u + pS.D + 3, pS.v]); L([pN.u, pN.v], [pN.u + pN.D + 3, pN.v]);
      // outer outline from the building ring (minus the east entry), joined to the corridor walls
      if (rec) {
        const ring = []; for (let i = 0; i < rec.r.length; i += 2) { const x = rec.r[i] / 10 - cx, z = rec.r[i + 1] / 10 - cz; ring.push([x * U0 + z * U1, x * V0 + z * V1]); }
        for (let i = 0; i < ring.length; i++) {
          const p = ring[i], q = ring[(i + 1) % ring.length];
          if (p[0] > 70 && q[0] > 70 && Math.abs(p[1]) < 26 && Math.abs(q[1]) < 26) continue; // east entry
          L(p, q);
        }
        let eS = null, eN = null;
        for (const p of ring) { if (p[0] > 70 && p[1] > 0 && p[1] < 26 && (!eS || p[1] < eS[1])) eS = p; if (p[0] > 70 && p[1] < 0 && p[1] > -26 && (!eN || p[1] > eN[1])) eN = p; }
        if (eS) L([pS.u + pS.D + 3, pS.v], eS);
        if (eN) L([pN.u + pN.D + 3, pN.v], eN);
      }
      if (spatial.addSegments) spatial.addSegments(segs, F + 200);
      // video board legs
      if (spatial.addCircle) for (const v of [-sbW - 0.9, sbW + 0.9]) { const p = W(sbU + 0.6, 0, v); spatial.addCircle(p[0], p[2], 1.3, F + 200); }
    }
    return { tris: S.tris() + K.tris() + X.tris(), calls: 3 };
  },
};
