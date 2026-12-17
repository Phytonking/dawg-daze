// Suzzallo Library (Bebb & Gould, 1926), the Collegiate Gothic "cathedral of books" on Red Square.
// Photos used: Commons "Suzzallo Library Across Red Square", "MK03214 ... Suzzallo Library",
// "Suzzallo Library late on a sunny November afternoon", "Entrance of Suzzallo Library".
// West (Red Square) facade: 11 bays between stone buttresses, a cast-stone ground arcade with three gabled
// entrance porches in the middle, tall pointed stained-glass windows in brick above, an openwork parapet with
// pinnacles, slender corner towers and a steep green-grey slate hip roof with copper cresting.
//
// This file also exports the tiny modelling kit + canvas textures shared by agent A's landmark files.

// ---------------------------------------------------------------- kit
export function Kit(THREE) {
  const P = [], N = [], C = [], UV = [];
  const F = { ox: 0, oy: 0, oz: 0, tx: 1, tz: 0 };
  let col = [1, 1, 1];
  const k = {
    uvs: 1, // metres -> uv multiplier for metre-mapped faces
    frame(ox, oy, oz, tx = 1, tz = 0) { const l = Math.hypot(tx, tz) || 1; F.ox = ox; F.oy = oy; F.oz = oz; F.tx = tx / l; F.tz = tz / l; return k; },
    color(c) { col = [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; return k; },
    W(u, v, w) { return [F.ox + F.tx * u - F.tz * w, F.oy + v, F.oz + F.tz * u + F.tx * w]; },
    Wn(a, b, c) { return [F.tx * a - F.tz * c, b, F.tz * a + F.tx * c]; },
    // raw triangle in local coords, optional per-vertex local normals
    tri(p0, p1, p2, t0 = [0, 0], t1 = [0, 0], t2 = [0, 0], n) {
      const a = k.W(...p0), b = k.W(...p1), c = k.W(...p2);
      let nn;
      if (n) nn = n.map((q) => k.Wn(...q));
      else {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l; nn = [[nx, ny, nz], [nx, ny, nz], [nx, ny, nz]];
      }
      P.push(...a, ...b, ...c); N.push(...nn[0], ...nn[1], ...nn[2]); C.push(...col, ...col, ...col); UV.push(...t0, ...t1, ...t2);
    },
    quad(a, b, c, d, uv) {
      if (!uv) { // metre mapping on the dominant local plane
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [Math.abs(e1[1] * e2[2] - e1[2] * e2[1]), Math.abs(e1[2] * e2[0] - e1[0] * e2[2]), Math.abs(e1[0] * e2[1] - e1[1] * e2[0])];
        const s = k.uvs;
        const m = n[2] >= n[0] && n[2] >= n[1] ? (p) => [p[0] * s, p[1] * s] : n[0] >= n[1] ? (p) => [p[2] * s, p[1] * s] : (p) => [p[0] * s, p[2] * s];
        uv = [m(a), m(b), m(c), m(d)];
      }
      k.tri(a, b, c, uv[0], uv[1], uv[2]); k.tri(a, c, d, uv[0], uv[2], uv[3]);
    },
    box(u0, u1, v0, v1, w0, w1, opt = {}) {
      const s = opt.skip || '';
      if (!s.includes('f')) k.quad([u0, v0, w1], [u1, v0, w1], [u1, v1, w1], [u0, v1, w1]);
      if (!s.includes('k')) k.quad([u1, v0, w0], [u0, v0, w0], [u0, v1, w0], [u1, v1, w0]);
      if (!s.includes('r')) k.quad([u1, v0, w1], [u1, v0, w0], [u1, v1, w0], [u1, v1, w1]);
      if (!s.includes('l')) k.quad([u0, v0, w0], [u0, v0, w1], [u0, v1, w1], [u0, v1, w0]);
      if (!s.includes('t')) k.quad([u0, v1, w1], [u1, v1, w1], [u1, v1, w0], [u0, v1, w0]);
      if (s.includes('B')) k.quad([u0, v0, w0], [u1, v0, w0], [u1, v0, w1], [u0, v0, w1]);
    },
    // frustum / pyramid around a vertical axis with rectangular section
    frustum(cu, cw, hu0, hw0, hu1, hw1, v0, v1, cap = true) {
      const b = [[cu - hu0, v0, cw + hw0], [cu + hu0, v0, cw + hw0], [cu + hu0, v0, cw - hw0], [cu - hu0, v0, cw - hw0]];
      const t = [[cu - hu1, v1, cw + hw1], [cu + hu1, v1, cw + hw1], [cu + hu1, v1, cw - hw1], [cu - hu1, v1, cw - hw1]];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (hu1 < 1e-4 && hw1 < 1e-4) k.tri(b[i], b[j], t[i], [0, 0], [1, 0], [0.5, 1]); else k.quad(b[i], b[j], t[j], t[i]); }
      if (cap && (hu1 > 1e-4 || hw1 > 1e-4)) k.quad(t[0], t[1], t[2], t[3]);
    },
    // cylinder / cone with smooth normals
    cyl(cu, cw, r0, r1, v0, v1, seg = 10, cap = true, a0 = 0, a1 = Math.PI * 2) {
      const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
      const sl = (r1 - r0) / (v1 - v0 || 1);
      for (let i = 0; i < seg; i++) {
        const A = a0 + (a1 - a0) * i / seg, B = a0 + (a1 - a0) * (i + 1) / seg;
        const ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B);
        // angle measured so that +w is "front": point = (cu + sin*r, v, cw + cos*r)
        const p0 = [cu + sa * r0, v0, cw + ca * r0], p1 = [cu + sb * r0, v0, cw + cb * r0], p2 = [cu + sb * r1, v1, cw + cb * r1], p3 = [cu + sa * r1, v1, cw + ca * r1];
        const ny = -sl, l = (q) => Math.hypot(q[0], q[1], q[2]);
        const na = [sa, ny, ca], nb = [sb, ny, cb]; const la = l(na), lb = l(nb);
        const nA = na.map((x) => x / la), nB = nb.map((x) => x / lb);
        const u0 = i / seg * 6, u1 = (i + 1) / seg * 6;
        k.tri(p0, p1, p2, [u0, v0], [u1, v0], [u1, v1], [nA, nB, nB]);
        if (r1 > 1e-4) k.tri(p0, p2, p3, [u0, v0], [u1, v1], [u0, v1], [nA, nB, nA]);
        if (cap && r1 > 1e-4 && full) k.tri([cu, v1, cw], p3, p2, [0, 0], [0, 0], [0, 0]);
      }
    },
    // hip roof over the rectangle u0..u1 x w0..w1, eaves at v0, rise h (ridge along the long side)
    hip(u0, u1, w0, w1, v0, h) {
      const du = u1 - u0, dw = w1 - w0, t = v0 + h;
      if (du >= dw) {
        const r = dw / 2, wm = (w0 + w1) / 2;
        k.quad([u0, v0, w1], [u1, v0, w1], [u1 - r, t, wm], [u0 + r, t, wm]);
        k.quad([u1, v0, w0], [u0, v0, w0], [u0 + r, t, wm], [u1 - r, t, wm]);
        k.tri([u0, v0, w0], [u0, v0, w1], [u0 + r, t, wm]); k.tri([u1, v0, w1], [u1, v0, w0], [u1 - r, t, wm]);
      } else {
        const r = du / 2, um = (u0 + u1) / 2;
        k.quad([u1, v0, w1], [u1, v0, w0], [um, t, w0 + r], [um, t, w1 - r]);
        k.quad([u0, v0, w0], [u0, v0, w1], [um, t, w1 - r], [um, t, w0 + r]);
        k.tri([u0, v0, w1], [u1, v0, w1], [um, t, w1 - r]); k.tri([u1, v0, w0], [u0, v0, w0], [um, t, w0 + r]);
      }
    },
    // gable roof, ridge along u; slopes only (end triangles via gableEnd)
    gable(u0, u1, w0, w1, v0, h, over = 0) {
      const wm = (w0 + w1) / 2, t = v0 + h;
      k.quad([u0, v0, w1 + over], [u1, v0, w1 + over], [u1, t, wm], [u0, t, wm]);
      k.quad([u1, v0, w0 - over], [u0, v0, w0 - over], [u0, t, wm], [u1, t, wm]);
    },
    gableEnds(u0, u1, w0, w1, v0, h) {
      const wm = (w0 + w1) / 2, t = v0 + h;
      k.tri([u1, v0, w1], [u1, v0, w0], [u1, t, wm]); k.tri([u0, v0, w0], [u0, v0, w1], [u0, t, wm]);
    },
    // a flat textured card in the u/v plane at depth w facing +w (uv = atlas rect [u0,v0,u1,v1])
    card(u0, u1, v0, v1, w, r) { k.quad([u0, v0, w], [u1, v0, w], [u1, v1, w], [u0, v1, w], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]); },
    // card facing +u (on a plane u = const), spanning w0..w1 (w1 on the right when looking from +u)
    cardU(u, w0, w1, v0, v1, r) { k.quad([u, v0, w1], [u, v0, w0], [u, v1, w0], [u, v1, w1], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]); },
    cardNU(u, w0, w1, v0, v1, r) { k.quad([u, v0, w0], [u, v0, w1], [u, v1, w1], [u, v1, w0], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]); },
    count() { return P.length / 9; },
    geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.computeBoundingSphere();
      return g;
    },
  };
  return k;
}

// Extrude a footprint ring (metres) as walls between y0 and y1 into kit k (world frame), skipping edges in `skip`.
export function extrudeRing(k, ring, y0, y1, skip = new Set()) {
  k.frame(0, 0, 0, 1, 0);
  // orientation: we want outward normals; compute signed area (x right, z down)
  let A = 0; for (let i = 0; i < ring.length; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length]; A += x0 * z1 - x1 * z0; }
  let along = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (skip.has(i)) { along += L; continue; }
    const [p, q] = A > 0 ? [b, a] : [a, b];
    // wall quad from p to q (CCW seen from outside)
    const s = k.uvs;
    k.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [[along * s, y0 * s], [(along + L) * s, y0 * s], [(along + L) * s, y1 * s], [along * s, y1 * s]]);
    along += L;
  }
}
// Flat cap of a ring at height y (simple ear clipping through THREE.ShapeUtils)
export function capRing(THREE, k, ring, y) {
  k.frame(0, 0, 0, 1, 0);
  const pts = ring.map(([x, z]) => new THREE.Vector2(x, z));
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  for (const [a, b, c] of tris) {
    const A = [ring[a][0], y, ring[a][1]], B = [ring[b][0], y, ring[b][1]], Cc = [ring[c][0], y, ring[c][1]];
    // make it face up
    const cross = (B[0] - A[0]) * (Cc[2] - A[2]) - (B[2] - A[2]) * (Cc[0] - A[0]);
    const s = k.uvs;
    if (cross < 0) k.tri(A, B, Cc, [A[0] * s, A[2] * s], [B[0] * s, B[2] * s], [Cc[0] * s, Cc[2] * s]);
    else k.tri(A, Cc, B, [A[0] * s, A[2] * s], [Cc[0] * s, Cc[2] * s], [B[0] * s, B[2] * s]);
  }
}

// ---------------------------------------------------------------- textures (chunky, near-white, tinted by vertex colour)
const cache = {};
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mk(THREE, c, repeat = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function brickTex(THREE) {
  if (cache.brick) return cache.brick;
  const T = 128, c = cv(T, T), x = c.getContext('2d'), r = prng(99);
  x.fillStyle = '#c9c4bc'; x.fillRect(0, 0, T, T);
  for (let row = 0; row < 16; row++) for (let i = -1; i < 5; i++) {
    const k = 0.84 + r() * 0.24, rr = 255 * k, gg = 250 * k * (0.96 + r() * 0.06), bb = 246 * k * (0.94 + r() * 0.08);
    x.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`; x.fillRect(i * 32 + (row % 2) * 16 + 1, row * 8 + 1, 30, 6);
  }
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.08})`; x.fillRect(r() * T | 0, r() * T | 0, 2, 1); }
  return (cache.brick = mk(THREE, c));
}
export function ashlarTex(THREE) {
  if (cache.ashlar) return cache.ashlar;
  const T = 128, c = cv(T, T), x = c.getContext('2d'), r = prng(5);
  x.fillStyle = '#d0d0d0'; x.fillRect(0, 0, T, T);
  for (let row = 0; row < 4; row++) { let u = (row % 2) * 24 - 24; while (u < T) { const w = 40 + (r() * 3 | 0) * 12; const k = 0.93 + r() * 0.08; const v = 248 * k | 0; x.fillStyle = `rgb(${v},${v - 2},${v - 6})`; x.fillRect(u + 1, row * 32 + 1, w - 2, 30); u += w; } }
  for (let i = 0; i < 900; i++) { const v = r() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${r() * 0.07})`; x.fillRect(r() * T | 0, r() * T | 0, 1 + (r() * 2 | 0), 1); }
  return (cache.ashlar = mk(THREE, c));
}
export function slateTex(THREE) {
  if (cache.slate) return cache.slate;
  const T = 64, c = cv(T, T), x = c.getContext('2d'), r = prng(17);
  x.fillStyle = '#b8b8b8'; x.fillRect(0, 0, T, T);
  for (let row = 0; row < 8; row++) for (let i = -1; i < 5; i++) { const v = 215 + r() * 40 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 16 + (row % 2) * 8 + 1, row * 8, 14, 7); }
  return (cache.slate = mk(THREE, c));
}
// Atlas regions in uv space [u0, v0, u1, v1] (v0 bottom). Canvas 256 x 256.
const px = (x0, y0, x1, y1) => [x0 / 256, 1 - y1 / 256, x1 / 256, 1 - y0 / 256];
export const R = {
  gwin: px(1, 1, 63, 127), arch: px(65, 1, 127, 127), rwin: px(129, 1, 191, 63), rarch: px(193, 1, 255, 127),
  banner: px(129, 65, 159, 127), clock: px(161, 65, 191, 95), balus: px(0, 129, 128, 159), spray: px(129, 129, 255, 255),
  dark: px(164, 100, 188, 124), stone: px(4, 164, 60, 252), door: px(65, 161, 127, 255),
};
export function atlasTex(THREE) {
  if (cache.atlas) return cache.atlas;
  const c = cv(256, 256), x = c.getContext('2d'), r = prng(31);
  x.clearRect(0, 0, 256, 256);
  const stone = '#ddd5c2', glassD = '#26303c';
  // pointed-arch helper: path of a lancet with the springing at ys, apex at ya
  const lancet = (x0, x1, ys, ya, y1) => { const w = x1 - x0, cx = (x0 + x1) / 2; x.beginPath(); x.moveTo(x0, y1); x.lineTo(x0, ys); x.quadraticCurveTo(x0, ya + (ys - ya) * 0.25, cx, ya); x.quadraticCurveTo(x1, ya + (ys - ya) * 0.25, x1, ys); x.lineTo(x1, y1); x.closePath(); };
  // --- gothic stained-glass window (0..64, 0..128)
  lancet(1, 63, 30, 1, 127); x.fillStyle = stone; x.fill();
  lancet(6, 58, 32, 7, 124); x.fillStyle = glassD; x.fill();
  // leaded panes with coloured specks
  x.save(); lancet(6, 58, 32, 7, 124); x.clip();
  for (let yy = 6; yy < 126; yy += 6) for (let xx = 6; xx < 58; xx += 5) { const p = r(); x.fillStyle = p < 0.12 ? '#b08a3a' : p < 0.2 ? '#6a4f8a' : p < 0.28 ? '#3e6a7a' : p < 0.5 ? '#3a4656' : '#2c3644'; x.fillRect(xx, yy, 4, 5); }
  x.fillStyle = 'rgba(200,215,230,0.18)'; x.fillRect(6, 7, 26, 120);
  x.restore();
  x.fillStyle = stone; x.fillRect(30, 30, 4, 96); x.fillRect(17, 30, 2, 96); x.fillRect(45, 30, 2, 96);
  for (let yy = 50; yy < 124; yy += 24) x.fillRect(6, yy, 52, 3);
  x.strokeStyle = stone; x.lineWidth = 3; x.beginPath(); x.arc(32, 20, 8, 0, 7); x.stroke();
  // --- pointed arch doorway / deep opening (64..128)
  const doorway = (X0, Y0, H) => { // pointed doorway, dark void with lit doors
    lancet(X0, X0 + 62, Y0 + H * 0.34, Y0, Y0 + H); x.fillStyle = stone; x.fill();
    lancet(X0 + 7, X0 + 55, Y0 + H * 0.37, Y0 + 7, Y0 + H); x.save(); x.clip();
    const gd = x.createLinearGradient(0, Y0, 0, Y0 + H); gd.addColorStop(0, '#101014'); gd.addColorStop(1, '#2e2a28'); x.fillStyle = gd; x.fillRect(X0, Y0, 62, H);
    x.fillStyle = '#4a3a2c'; x.fillRect(X0 + 17, Y0 + H * 0.62, 28, H * 0.38); x.fillStyle = '#8f8a70'; x.fillRect(X0 + 19, Y0 + H * 0.65, 11, H * 0.15); x.fillRect(X0 + 32, Y0 + H * 0.65, 11, H * 0.15); x.restore();
  };
  // glazed arcade arch (64..128, 0..128): tracery window set deep in a pointed arch
  lancet(65, 127, 44, 1, 127); x.fillStyle = stone; x.fill();
  lancet(71, 121, 47, 8, 127); x.fillStyle = '#3b4350'; x.fill();
  x.save(); lancet(71, 121, 47, 8, 127); x.clip();
  for (let yy = 8; yy < 127; yy += 7) for (let xx = 71; xx < 121; xx += 6) { const p = r(); x.fillStyle = p < 0.15 ? '#4a5868' : p < 0.25 ? '#5d5a66' : '#36404c'; x.fillRect(xx, yy, 5, 6); }
  x.fillStyle = 'rgba(210,220,230,0.16)'; x.fillRect(71, 8, 22, 119); x.restore();
  x.fillStyle = '#cfc6b2'; x.fillRect(94, 40, 4, 87); x.fillRect(82, 46, 2, 81); x.fillRect(108, 46, 2, 81); x.fillRect(71, 84, 50, 3);
  x.strokeStyle = '#cfc6b2'; x.lineWidth = 2; x.beginPath(); x.arc(96, 28, 9, 0, 7); x.stroke();
  // dark doorway (64..128, 160..256)
  doorway(65, 161, 94);
  // --- rectangular multi-pane window (128..192, 0..64)
  x.fillStyle = stone; x.fillRect(129, 1, 62, 62);
  x.fillStyle = glassD; x.fillRect(134, 6, 52, 52);
  { const g = x.createLinearGradient(0, 6, 0, 58); g.addColorStop(0, 'rgba(170,190,210,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(134, 6, 52, 52); }
  x.fillStyle = '#e8e2d2'; for (let i = 1; i < 4; i++) x.fillRect(134 + i * 13 - 1, 6, 2, 52); for (let i = 1; i < 4; i++) x.fillRect(134, 6 + i * 13 - 1, 52, 2);
  x.fillStyle = stone; x.fillRect(158, 6, 4, 52); x.fillRect(134, 28, 52, 4);
  // --- round-arch window (192..256)
  x.beginPath(); x.moveTo(193, 127); x.lineTo(193, 32); x.arc(224, 32, 31, Math.PI, 0); x.lineTo(255, 127); x.closePath(); x.fillStyle = stone; x.fill();
  x.beginPath(); x.moveTo(199, 124); x.lineTo(199, 33); x.arc(224, 33, 25, Math.PI, 0); x.lineTo(249, 124); x.closePath(); x.fillStyle = glassD; x.fill();
  x.fillStyle = '#e8e2d2'; x.fillRect(223, 10, 2, 114); x.fillRect(199, 60, 50, 2); x.fillRect(199, 92, 50, 2); x.fillRect(211, 18, 2, 106); x.fillRect(236, 18, 2, 106);
  // --- banner (128..160, 64..128)
  x.fillStyle = '#4b2e83'; x.fillRect(129, 65, 30, 62); x.fillStyle = '#b7a57a'; x.fillRect(129, 65, 30, 4); x.fillRect(129, 123, 30, 4);
  x.font = 'bold italic 20px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#e8d9a8'; x.fillText('W', 144, 92);
  x.fillStyle = '#d8cfb0'; x.fillRect(134, 102, 20, 2); x.fillRect(136, 108, 16, 2); x.fillRect(134, 114, 20, 2);
  // --- clock face (160..192, 64..96)
  x.fillStyle = '#efe8d6'; x.beginPath(); x.arc(176, 80, 15, 0, 7); x.fill(); x.strokeStyle = '#2a2a2a'; x.lineWidth = 2; x.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillStyle = '#222'; x.fillRect(176 + Math.sin(a) * 12 - 1, 80 - Math.cos(a) * 12 - 1, 2, 2); }
  x.strokeStyle = '#111'; x.lineWidth = 2; x.beginPath(); x.moveTo(176, 80); x.lineTo(176, 70); x.moveTo(176, 80); x.lineTo(184, 82); x.stroke();
  // --- dark (160..192, 96..128)
  x.fillStyle = '#18181c'; x.fillRect(161, 97, 30, 30);
  // --- openwork balustrade (0..128, 128..160): stone with quatrefoil holes
  x.fillStyle = stone; x.fillRect(0, 129, 128, 30);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 4; i++) { const cx = 16 + i * 32, cy = 145; for (const [dx, dy] of [[0, -5], [0, 5], [-5, 0], [5, 0]]) { x.beginPath(); x.arc(cx + dx, cy + dy, 5, 0, 7); x.fill(); } }
  x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#c8bfa9'; x.fillRect(0, 129, 128, 3); x.fillRect(0, 156, 128, 3);
  // --- water spray (128..256, 128..256): soft white streaks with alpha
  for (let i = 0; i < 220; i++) {
    const cx = 192 + (r() - 0.5) * 50 * (0.3 + r()), y0 = 130 + r() * 110, len = 8 + r() * 30;
    const a = 0.25 + r() * 0.6; x.strokeStyle = `rgba(245,250,255,${a})`; x.lineWidth = 1 + r() * 2.5; x.beginPath(); x.moveTo(cx, y0); x.lineTo(cx + (cx - 192) * 0.08, y0 + len); x.stroke();
  }
  for (let i = 0; i < 300; i++) { const cx = 192 + (r() - 0.5) * 120 * r(), cy = 140 + r() * 115; x.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`; x.fillRect(cx, cy, 2, 2); }
  // --- plain stone swatch / gold swatch
  x.fillStyle = stone; x.fillRect(2, 162, 60, 92);
  const t = mk(THREE, c, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return (cache.atlas = t);
}

// ---------------------------------------------------------------- Suzzallo
const STONE = 0xddd0b2, STONE_D = 0xb9ae96, BRICK = 0xa55a40, SLATE = 0x77857c, COPPER = 0x5f9c88;

export default {
  name: 'Suzzallo Library',
  replaces: ['r2955450'],
  build(ctx) {
    const { THREE, group, makeLit, ground, building, spatial } = ctx;
    const b = building('r2955450');
    if (!b) throw new Error('Suzzallo footprint missing');
    const ring = b.ring;
    const pad = b.y;
    // West facade: ring[13] (north end) -> ring[12] (south end). Located by geometry, not index, to be safe.
    let iN = 0, best = 1e9; ring.forEach(([x, z], i) => { const d = Math.hypot(x - 77.4, z + 11.6); if (d < best) { best = d; iN = i; } });
    let iS = 0; best = 1e9; ring.forEach(([x, z], i) => { const d = Math.hypot(x - 65.9, z - 53.3); if (d < best) { best = d; iS = i; } });
    const Bn = ring[iN], As = ring[iS];
    const tx = As[0] - Bn[0], tz = As[1] - Bn[1], L = Math.hypot(tx, tz);
    const ux = tx / L, uz = tz / L, nx = -uz, nz = ux; // outward (west)
    // terrace level: Red Square in front + ~1.2 m of steps
    let gF = 0; for (let i = 0; i <= 8; i++) { const u = L * i / 8; gF += ground(Bn[0] + ux * u + nx * 9, Bn[1] + uz * u + nz * 9); } gF /= 9;
    const Ty = gF + 1.2;
    const base = Math.min(pad, gF) - 1.0;

    const stoneK = Kit(THREE), brickK = Kit(THREE), detK = Kit(THREE);
    stoneK.uvs = 1 / 2.4; brickK.uvs = 1 / 1.2;
    const H1 = 9.6, H2 = 22.6; // top of ground arcade storey / top of wall (relative to terrace)
    const D = 21; // wing depth
    const v = (h) => h; // local v measured from Ty (frame origin y = Ty)

    // ---------- rest of the footprint: brick body with stone base & cornice, flat roof
    {
      const skip = new Set([iS < iN ? iS : iN]); // edge between the two facade points
      if (Math.abs(iS - iN) !== 1) skip.clear();
      const yTop = pad + 19.5;
      stoneK.color(STONE_D); extrudeRing(stoneK, ring, base, pad + 1.6, skip);
      brickK.color(BRICK); extrudeRing(brickK, ring, pad + 1.6, yTop - 1.0, skip);
      stoneK.color(STONE); extrudeRing(stoneK, ring, yTop - 1.0, yTop, skip);
      stoneK.uvs = 1 / 3; stoneK.color(0x8a877f); capRing(THREE, stoneK, ring, yTop - 0.4); stoneK.uvs = 1 / 2.4;
      // gothic windows on long edges of the other wings
      let A2 = 0; for (let i = 0; i < ring.length; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length]; A2 += x0 * z1 - x1 * z0; }
      const ringCCW = A2 > 0;
      for (let i = 0; i < ring.length; i++) {
        if (skip.has(i)) continue;
        const a = ring[i], c = ring[(i + 1) % ring.length], el = Math.hypot(c[0] - a[0], c[1] - a[1]);
        if (el < 7) continue;
        const [p, q] = ringCCW ? [c, a] : [a, c];
        detK.frame(p[0], pad, p[1], q[0] - p[0], q[1] - p[1]);
        const n = Math.floor((el - 2) / 5.2);
        const sp = el / Math.max(n, 1);
        for (let j = 0; j < n; j++) {
          const cu = sp * (j + 0.5);
          detK.card(cu - 1.3, cu + 1.3, 3.2, 8.2, 0.04, R.gwin);
          detK.card(cu - 1.3, cu + 1.3, 10.2, 17.2, 0.04, R.gwin);
        }
      }
    }

    // ---------- the 1935 south wing: steep slate hip running east from the west wing (the 1963 east addition stays flat)
    {
      const A = [80.5, 66], E = [124, 45], yTop = pad + 19.5;
      stoneK.frame(A[0], 0, A[1], E[0] - A[0], E[1] - A[1]);
      const len = Math.hypot(E[0] - A[0], E[1] - A[1]);
      stoneK.uvs = 1 / 1.1; stoneK.color(SLATE); stoneK.hip(2, len + 1, -7.2, 7.2, yTop - 0.3, 6.4);
      stoneK.uvs = 1 / 2.4; stoneK.color(COPPER); stoneK.box(2 + 7.2, len + 1 - 7.2, yTop + 6.1, yTop + 6.6, -0.15, 0.15);
    }

    // ---------- the 1926 west wing
    const F = (k) => k.frame(Bn[0], Ty, Bn[1], ux, uz);
    F(stoneK); F(brickK); F(detK);
    // core walls (slightly larger than the footprint edge so end faces sit outside the body extrusion)
    stoneK.color(STONE_D); stoneK.box(-0.15, L + 0.15, base - Ty, 0, -D, 0.02, { skip: 'k' });
    stoneK.color(STONE); stoneK.box(-0.15, L + 0.15, 0, H1, -D, 0, { skip: 'kt' });
    brickK.color(BRICK); brickK.box(-0.15, L + 0.15, H1, H2, -D, 0, { skip: 'kt' });
    // string courses
    stoneK.color(STONE); stoneK.box(-0.3, L + 0.3, H1 - 0.2, H1 + 0.6, -D - 0.2, 0.35);
    stoneK.box(-0.3, L + 0.3, H2 - 0.5, H2, -D - 0.2, 0.3);
    // roof: steep hip in green-grey slate, copper cresting
    stoneK.uvs = 1 / 1.1; stoneK.color(SLATE);
    stoneK.hip(0.6, L - 0.6, -D + 0.6, -0.6, H2 + 0.3, 9.6);
    stoneK.uvs = 1 / 2.4; stoneK.color(COPPER);
    { const r = (D - 1.2) / 2, wm = -D / 2; stoneK.box(0.6 + r, L - 0.6 - r, H2 + 9.8, H2 + 10.5, wm - 0.18, wm + 0.18); stoneK.box(0.4, L - 0.4, H2 + 0.25, H2 + 0.55, -D + 0.4, -0.4, { skip: 't' }); }
    // flat deck under the roof edge so no gap shows between parapet and roof
    stoneK.color(0x77736b); stoneK.box(0, L, H2 - 0.05, H2 + 0.3, -D, 0, { skip: 'fklr' });

    // bays: corner towers 5 m, 11 bays between
    const TW = 5.0, nB = 11, bw = (L - 2 * TW) / nB;
    const pierW = 1.1;
    for (let i = 0; i <= nB; i++) {
      const pu = TW + i * bw;
      // buttress pier: stone, stepped, runs to above the parapet
      stoneK.color(STONE);
      stoneK.box(pu - pierW / 2, pu + pierW / 2, base - Ty, H1, 0, 1.1, { skip: 'k' });
      stoneK.box(pu - pierW / 2 + 0.1, pu + pierW / 2 - 0.1, H1, H2 + 1.6, 0, 0.75, { skip: 'k' });
      stoneK.frustum(pu, 0.75 / 2, 0.42, 0.38, 0.0, 0.0, H2 + 1.6, H2 + 4.4);
      // small crockets/finial
      stoneK.box(pu - 0.12, pu + 0.12, H2 + 4.4, H2 + 4.9, 0.25, 0.5);
    }
    for (let i = 0; i < nB; i++) {
      const cu = TW + (i + 0.5) * bw;
      const entrance = i >= 4 && i <= 6;
      // upper storey: tall pointed stained-glass window in a stone surround
      stoneK.color(STONE);
      stoneK.box(cu - 1.55, cu - 1.3, H1 + 0.6, H2 - 0.8, 0, 0.18, { skip: 'k' });
      stoneK.box(cu + 1.3, cu + 1.55, H1 + 0.6, H2 - 0.8, 0, 0.18, { skip: 'k' });
      stoneK.box(cu - 1.55, cu + 1.55, H1 + 0.6, H1 + 1.0, 0, 0.3, { skip: 'k' });
      detK.card(cu - 1.3, cu + 1.3, H1 + 1.0, H2 - 0.8, 0.05, R.gwin);
      // gablet over each window, breaking the parapet
      stoneK.frustum(cu, 0.1, 1.2, 0.12, 0.0, 0.12, H2 - 0.8, H2 + 1.2);
      // parapet: openwork balustrade
      detK.card(cu - bw / 2 + 0.5, cu + bw / 2 - 0.5, H2, H2 + 1.1, 0.12, R.balus);
      if (!entrance) {
        // ground arcade: pointed-arch opening in the stone, hood mould over it
        detK.card(cu - 1.75, cu + 1.75, 0.0, 7.4, 0.04, R.arch);
        stoneK.box(cu - 2.0, cu + 2.0, 7.4, 7.8, 0, 0.35, { skip: 'k' });
        // shield/statue niche hint between arch head and string course
        stoneK.color(STONE_D); stoneK.box(cu - 0.4, cu + 0.4, 8.0, 9.0, 0, 0.12, { skip: 'k' });
      } else {
        // entrance porch projecting into the terrace, with a steep gable and a pointed arch
        const pw = bw / 2 - 0.15, pd = 2.6;
        stoneK.color(STONE);
        stoneK.box(cu - pw, cu - pw + 0.9, 0, 10.4, 0, pd, { skip: 'k' });
        stoneK.box(cu + pw - 0.9, cu + pw, 0, 10.4, 0, pd, { skip: 'k' });
        stoneK.box(cu - pw + 0.9, cu + pw - 0.9, 7.6, 10.4, 0, pd, { skip: 'k' });
        // gable
        stoneK.tri([cu - pw, 10.4, pd], [cu + pw, 10.4, pd], [cu, 13.6, pd]);
        stoneK.color(STONE_D);
        stoneK.quad([cu - pw - 0.1, 10.35, pd + 0.1], [cu, 13.7, pd + 0.1], [cu, 13.7, 0], [cu - pw - 0.1, 10.35, 0]);
        stoneK.quad([cu, 13.7, pd + 0.1], [cu + pw + 0.1, 10.35, pd + 0.1], [cu + pw + 0.1, 10.35, 0], [cu, 13.7, 0]);
        stoneK.color(STONE); stoneK.frustum(cu, pd, 0.2, 0.2, 0, 0, 13.6, 15.0);
        // the arch opening (deep reveal: back card at the facade, front card on the porch)
        detK.card(cu - pw + 0.9, cu + pw - 0.9, 0, 7.6, pd + 0.03, R.door);
        detK.card(cu - 1.2, cu + 1.2, 0, 4.6, 0.05, R.door);
        // inner porch side walls (visible through the arch)
        stoneK.color(0x8c8576);
        stoneK.box(cu - pw + 0.9, cu - pw + 0.95, 0, 7.6, 0, pd, { skip: 'lk' });
        stoneK.box(cu + pw - 0.95, cu + pw - 0.9, 0, 7.6, 0, pd, { skip: 'rk' });
        // UW banners on the porch piers
        detK.card(cu - pw + 0.15, cu - pw + 0.75, 3.0, 5.4, pd + 0.06, R.banner);
      }
    }
    // corner towers: slender, with corner pinnacles and a spire
    for (const [u0, u1] of [[-0.6, TW + 0.2], [L - TW - 0.2, L + 0.6]]) {
      const cu = (u0 + u1) / 2;
      stoneK.color(STONE);
      stoneK.box(u0, u1, base - Ty, H2 + 2.6, -2.0, 1.4, { skip: 'k' });
      stoneK.box(u0 - 0.15, u1 + 0.15, H1 - 0.2, H1 + 0.6, -2.15, 1.55);
      for (const pu of [u0 + 0.4, u1 - 0.4]) { stoneK.box(pu - 0.4, pu + 0.4, H2 + 2.6, H2 + 4.0, 0.6, 1.4); stoneK.frustum(pu, 1.0, 0.4, 0.4, 0, 0, H2 + 4.0, H2 + 7.2); }
      stoneK.frustum(cu, -0.3, 1.5, 1.5, 0, 0, H2 + 2.6, H2 + 9.0);
      detK.card(cu - 1.0, cu + 1.0, H1 + 2.0, H2 - 2.0, 1.43, R.gwin);
      detK.card(cu - 0.9, cu + 0.9, 1.5, 6.5, 1.43, R.gwin);
    }
    // north end face of the wing (seen from Red Square at an angle): three tall windows
    for (let j = 0; j < 3; j++) {
      const cw = -4.5 - j * 5.5;
      detK.cardNU(-0.2, cw - 1.6, cw + 1.6, H1 + 1.0, H2 - 1.0, R.gwin);
      detK.cardNU(-0.2, cw - 1.3, cw + 1.3, 1.5, 7.0, R.gwin);
    }

    // ---------- terrace, balustrade and the entrance steps
    const tD = 4.6;
    stoneK.color(0xbdb39e);
    stoneK.box(-0.6, L + 0.6, base - Ty, 0, 0, tD);
    stoneK.color(STONE_D);
    const e0 = TW + 4 * bw, e1 = TW + 7 * bw;
    // balustrade (low solid wall with coping) except over the steps
    for (const [a0, a1] of [[-0.6, e0 - 0.3], [e1 + 0.3, L + 0.6]]) { stoneK.box(a0, a1, 0, 0.85, tD - 0.35, tD); stoneK.box(a0, a1, 0.85, 1.0, tD - 0.45, tD + 0.08); }
    // steps
    const nS = Math.max(3, Math.round((Ty - gF + 0.3) / 0.18));
    const rise = (Ty - (gF - 0.3)) / nS;
    stoneK.color(0xc9c0ac);
    for (let s = 0; s < nS; s++) stoneK.box(e0, e1, -(s + 1) * rise, -s * rise, tD, tD + (s + 1) * 0.36, { skip: 'k' });
    // handrails: thin posts with a sloped rail
    stoneK.color(0x3a3d40);
    for (let i = 1; i < 4; i++) {
      const hu = e0 + (e1 - e0) * i / 4;
      for (let s2 = 0; s2 <= nS; s2 += 2) { const w = tD + s2 * 0.36, y = -s2 * rise; stoneK.box(hu - 0.03, hu + 0.03, y, y + 0.95, w, w + 0.06); }
      stoneK.quad([hu - 0.04, 0.95, tD], [hu - 0.04, 0.95 - nS * rise, tD + nS * 0.36], [hu - 0.04, 1.02 - nS * rise, tD + nS * 0.36], [hu - 0.04, 1.02, tD]);
    }

    // collision: terrace front edge (the footprint keeps the wall itself)
    const P = (u, w) => [Bn[0] + ux * u + nx * w, Bn[1] + uz * u + nz * w];
    const segs = [];
    const add = (a, c) => { const p = P(...a), q = P(...c); segs.push(p[0], p[1], q[0], q[1]); };
    add([-0.6, 0], [-0.6, tD]); add([-0.6, tD], [e0, tD]); add([e0, tD], [e0, tD + nS * 0.36]); add([e0, tD + nS * 0.36], [e1, tD + nS * 0.36]);
    add([e1, tD + nS * 0.36], [e1, tD]); add([e1, tD], [L + 0.6, tD]); add([L + 0.6, tD], [L + 0.6, 0]);
    spatial.addSegments(segs, Ty + 1.5);
    // contact AO: terrace foot + steps on Red Square's brick, and along the facade on the terrace top
    if (ctx.ao) {
      const sD = tD + nS * 0.36;
      ctx.ao.addRing([P(-0.6, 0), P(-0.6, tD), P(e0, tD), P(e0, sD), P(e1, sD), P(e1, tD), P(L + 0.6, tD), P(L + 0.6, 0)], { w: 1.2, s: 0.85 });
      ctx.ao.addRing([P(-0.6, 0.02), P(L + 0.6, 0.02)], { y: Ty, open: true, toward: P(L / 2, 2), w: 1.1, s: 0.8 });
    }

    // ---------- meshes (3 draw calls)
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true, gradient: { bottom: 0xd9d4ca, top: 0xffffff, y: [pad, pad + 14] } });
    const brickMat = makeLit({ map: brickTex(THREE), vcol: true, gradient: { bottom: 0xe0d8d0, top: 0xffffff, y: [pad, pad + 20] } });
    const detMat = makeLit({ map: atlasTex(THREE), vcol: true, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x3a2a14 });
    const meshes = [new THREE.Mesh(stoneK.geo(), stoneMat), new THREE.Mesh(brickK.geo(), brickMat), new THREE.Mesh(detK.geo(), detMat)];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    const tris = stoneK.count() + brickK.count() + detK.count();
    return { tris, calls: 3 };
  },
};
