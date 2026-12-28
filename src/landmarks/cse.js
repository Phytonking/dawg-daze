// Paul G. Allen School of Computer Science & Engineering: the Paul G. Allen Center (2003, OSM w222825541) and the
// Bill & Melinda Gates Center (2019, OSM outline w1491155067 + building:parts w1491155068..73) on East Stevens Way.
//
// Allen Center. Photos used (labs/ref/allencenter): Commons "UW Allen Bldg 03.jpg" (the long Stevens Way front from the
// east: 13 bays of windows between proud brick piers, a light sill band and a light metal sun shelf on every window,
// ground floor + 4 floors of brick to a railing, a set-back grey standing-seam metal top floor with a row of windows,
// the higher grey metal atrium roof behind, a brick corner tower with a single column of slit windows at the south
// end), "Allen Center.jpg" (the south corner: the brick tower with slit windows, the SW front behind it with deep
// aluminium sun-shade blades on outriggers, two per floor, the Stevens Way front with its shelves), "Seattle -
// September 2, 2023 - 15.jpg" (NE corner on Stevens Way: shelves on the east front, a brick corner strip with narrow
// windows, a three-column glass curtain bay on the north face, grey stone base, steps and concrete planter wall),
// "Seattle - September 2, 2023 - 13.jpg" / "- 14.jpg" (the plaza north of the NE wing: the Allen north face at left
// with its curtain bay and the metal top floor, the gabled ECE Building it adjoins in the middle), "UW Allen Bldg 01.jpg",
// "UW Allen Bldg 02.jpg", "UW Allen Bldg 01 + 02.jpg" (the atrium: six storeys under a glass roof on white trusses).
// Tapestry brick colour from "The Paul G. Allen Center for Computer Science & Engineering.jpg" and photos 13-15.
// Lidar (labs/review/cse/lidar, 2021 King County): brick fronts + top floor to ~27.5 m above the pad, the central
// atrium bar (OSM roof level w222825541:l0) to ~32 m. The gabled building in photos 13/14 is the ECE Building, not this
// one; the Allen Center's north side is a party wall with ECE.
// Inferred: the west and NW faces (no photos; dressed like the Stevens Way front), the atrium roof as a glass skylight
// with grey metal clerestory walls (interior photos show the glass roof, photo 03 the grey walls), the lower-level
// windows where the ground falls away on the SW, door positions other than under the north curtain bay, the small
// barrel-roofed rooftop element in photo 03 (left out).
//
// Gates Center. Photos used (labs/ref/gatescenter): Commons "University of Washington - Bill and Melinda Gates Center
// for CSE 01.jpg" (from the SW on Stevens Way: the low SW wing, the taller NW block with a big dark glass wall, the long
// curved south front: storey-high ribbed orange terracotta panels in piers, black metal panels and windows in a
// staggered pattern, a recessed glazed ground floor under a black soffit), "... CSE 02.jpg" (the entrance: glass doors
// and storefront under the soffit, a black fascia sign), "Seattle - September 2, 2023 - 10.jpg" / "- 11.jpg" (the NW
// "3800" corner: the convex curved north front, a terracotta-clad corner column, the Microsoft Cafe door, a mirrored
// curtain wall with two black louvre shelves on the west face), "Seattle - September 2, 2023 - 09.jpg" (curtain wall and
// louvres close up, ribbed terracotta panels, black panels), "University of Washington Husky pep band in front of Bill
// and Melinda Gates Center for CSE.jpg" (NW corner from the plaza, ground + 4 storeys, lower wing to the south), "...
// CSE and More Hall 01.jpg" and "James J. Hill statue outside More Hall, ... in background.jpg" (west side from Stevens
// Way: lower front, taller block behind with a louvre band at the top).
// Lidar: main roof ~y 2.5 (13.5 m over Stevens Way), the NW block (OSM part w1491155072) to ~y 8, four skylight slots
// over the atrium (no returns), ground falling from -11.5 at Stevens Way to -20 at the east end. No sky bridge: the
// lidar shows nothing over Stevens Way between the two buildings and none appears in the photos, so none is modelled.
// Inferred: the east end and the lower floors exposed on the slope (no photos), the main entrance on the west face,
// column spacing under the soffit, the skylights' form (glass strips where the lidar has holes).
import { Kit, capRing } from './suzzallo.js';
import { GlassKit, edgeFrame, wallQ, edgeGround, bays, tapestryTex, pip } from './hub.js';

const ALLEN = 'w222825541', ALLEN_L0 = 'w222825541:l0';
const GATES = 'w1491155067', GATES_TALL = 'w1491155072';

// ------------------------------------------------------------------ geometry helpers
// miter offset of a ring by d metres (d > 0 = inward)
function offsetRing(ring, d) {
  const n = ring.length, N = [];
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L;
    let nx = -tz, nz = tx; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (!pip(mx + nx * 0.2, mz + nz * 0.2, ring)) { nx = -nx; nz = -nz; }
    N.push([nx, nz]);
  }
  return ring.map((v, i) => {
    const a = N[(i + n - 1) % n], b = N[i], s = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
    return [v[0] + d * (a[0] + b[0]) / s, v[1] + d * (a[1] + b[1]) / s];
  });
}
// horizontal quad (world frame) facing up or down
function hquad(k, a, b, c, d, up) {
  k.frame(0, 0, 0, 1, 0);
  const cr = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); // y of (b-a)x(c-a) is -cr
  if ((-cr > 0) === up) k.quad(a, b, c, d, [[0, 0], [0, 0], [0, 0], [0, 0]]); else k.quad(d, c, b, a, [[0, 0], [0, 0], [0, 0], [0, 0]]);
}
// u range on frame ef covered by the world segment A-B (if it runs along the edge)
function zoneOn(ef, A, B, tol = 1.2) {
  const on = (P) => { const u = ef.uOf(P[0], P[1]), w = ef.at(u); return Math.hypot(w[0] - P[0], w[1] - P[1]) < tol ? u : null; };
  const ua = on(A), ub = on(B); if (ua === null || ub === null) return null;
  const u0 = Math.max(0, Math.min(ua, ub)), u1 = Math.min(ef.L, Math.max(ua, ub));
  return u1 - u0 > 0.5 ? [u0, u1] : null;
}
const hit = (zs, a, b) => zs.some(([z0, z1]) => b > z0 && a < z1);
function segDist(m, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((m[0] - a[0]) * dx + (m[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - m[0], a[1] + dz * t - m[1]); }
function nearestEdge(ring, x, z) { let best = null, bd = 1e9; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], d = segDist([x, z], a, b); if (d < bd) { bd = d; best = [a, b]; } } return best; }

// ------------------------------------------------------------------ textures
const cache = {};
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mk(THREE, c, repeat = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; else t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// ribbed terracotta (near-white, tinted per panel by vertex colour): vertical baguette ribs of two widths
function terraTex(THREE) {
  if (cache.terra) return cache.terra;
  const T = 128, c = cv(T, T), x = c.getContext('2d'), r = prng(9);
  x.fillStyle = '#e9e2da'; x.fillRect(0, 0, T, T);
  for (let i = 0; i < T;) {
    const w = r() < 0.6 ? 4 : 7, k = 0.86 + r() * 0.16;
    x.fillStyle = `rgb(${255 * k | 0},${246 * k | 0},${236 * k | 0})`; x.fillRect(i, 0, w - 1, T);
    x.fillStyle = 'rgba(60,30,20,0.35)'; x.fillRect(i + w - 1, 0, 1, T); // groove
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(i, 0, 1, T);
    i += w;
  }
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.05})`; x.fillRect(r() * T | 0, r() * T | 0, 1, 3); }
  return (cache.terra = mk(THREE, c));
}
// grey standing-seam metal (tinted by vertex colour)
function seamTex(THREE) {
  if (cache.seam) return cache.seam;
  const T = 64, c = cv(T, T), x = c.getContext('2d');
  x.fillStyle = '#d8dadb'; x.fillRect(0, 0, T, T);
  for (let i = 0; i < T; i += 16) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(i, 0, 1, T); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(i + 1, 0, 1, T); }
  x.fillStyle = 'rgba(0,0,0,0.06)'; x.fillRect(0, 0, T, 2);
  return (cache.seam = mk(THREE, c));
}
// window / curtain-wall atlas (512 x 256). Rects [u0, v0, u1, v1], v0 at the bottom.
const ap = (x0, y0, x1, y1) => [x0 / 512, 1 - y1 / 256, x1 / 512, 1 - y0 / 256];
const AR = {
  aw: ap(0, 0, 128, 128),      // Allen window: 2 lights + transom, grey aluminium frame
  ac: ap(128, 0, 256, 128),    // Allen curtain bay: light grey mullion grid
  as: ap(258, 0, 286, 128),    // slit window
  at: ap(288, 0, 352, 64),     // top-floor window
  gw: ap(352, 0, 416, 128),    // Gates window: dark reflective glass, black frame, top vent
  gc: ap(416, 0, 512, 128),    // Gates mirrored curtain wall
  gk: ap(0, 128, 96, 256),     // dark glass wall
  gs: ap(96, 128, 224, 256),   // storefront glazing (ground floor)
  gd: ap(224, 128, 288, 256),  // Gates glass doors
  sk: ap(288, 128, 352, 192),  // skylight glazing (seen from above)
  lv: ap(352, 128, 416, 192),  // dark louvre
  ad: ap(416, 128, 480, 256),  // Allen glazed double door
  ap2: ap(288, 66, 352, 126),  // Allen atrium clerestory glass
};
function cseAtlas(THREE) {
  if (cache.atlas) return cache.atlas;
  const c = cv(512, 256), x = c.getContext('2d'), r = prng(31);
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const grad = (X, Y, W, H, stops) => { const g = x.createLinearGradient(X, Y, X + W * 0.6, Y + H); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(X, Y, W, H); };
  const blinds = (X, Y, W, H, n) => { for (let i = 0; i < n; i++) if (r() < 0.45) R(`rgba(210,205,190,${0.25 + r() * 0.3})`, X + r() * W * 0.7, Y, W * (0.2 + r() * 0.3), H * (0.2 + r() * 0.5)); };
  // Allen window
  R('#27333c', 0, 0, 128, 128); grad(0, 0, 128, 128, [[0, 'rgba(170,190,205,0.45)'], [0.5, 'rgba(40,55,65,0.05)'], [1, 'rgba(120,140,150,0.3)']]); blinds(4, 30, 120, 90, 3);
  x.fillStyle = '#9aa0a2'; R('#9aa0a2', 0, 0, 128, 6); R('#9aa0a2', 0, 122, 128, 6); R('#9aa0a2', 0, 0, 6, 128); R('#9aa0a2', 122, 0, 6, 128); R('#9aa0a2', 61, 0, 6, 128); R('#9aa0a2', 0, 34, 128, 5);
  // Allen curtain bay
  R('#34444e', 128, 0, 128, 128); grad(128, 0, 128, 128, [[0, 'rgba(200,215,225,0.5)'], [0.45, 'rgba(50,65,75,0.05)'], [0.8, 'rgba(160,180,190,0.3)'], [1, 'rgba(40,50,55,0.1)']]); blinds(132, 10, 120, 110, 4);
  for (let i = 0; i <= 3; i++) R('#c4c8c8', 128 + i * 42 - 2, 0, 4, 128); for (let j = 0; j <= 4; j++) R('#c4c8c8', 128, j * 32 - 2, 128, 3);
  // slit
  R('#26323a', 258, 0, 28, 128); grad(258, 0, 28, 128, [[0, 'rgba(170,190,200,0.4)'], [1, 'rgba(30,40,45,0.1)']]);
  R('#9aa0a2', 258, 0, 28, 3); R('#9aa0a2', 258, 125, 28, 3); R('#9aa0a2', 258, 0, 3, 128); R('#9aa0a2', 283, 0, 3, 128); R('#9aa0a2', 258, 62, 28, 3);
  // top-floor window
  R('#2a363e', 288, 0, 64, 64); grad(288, 0, 64, 64, [[0, 'rgba(180,200,210,0.5)'], [1, 'rgba(30,40,45,0.0)']]); R('#6d7376', 288, 0, 64, 4); R('#6d7376', 288, 60, 64, 4); R('#6d7376', 288, 0, 4, 64); R('#6d7376', 348, 0, 4, 64); R('#6d7376', 318, 0, 3, 64);
  // Allen atrium clerestory
  R('#3a4a54', 288, 66, 64, 60); grad(288, 66, 64, 60, [[0, 'rgba(210,225,235,0.6)'], [1, 'rgba(60,70,80,0.1)']]); for (let i = 0; i <= 4; i++) R('#c8cccc', 288 + i * 16 - 1, 66, 2, 60); R('#c8cccc', 288, 66, 64, 3); R('#c8cccc', 288, 123, 64, 3);
  // Gates window
  R('#2a3a4c', 352, 0, 64, 128); grad(352, 0, 64, 128, [[0, 'rgba(175,200,230,0.7)'], [0.5, 'rgba(70,95,120,0.2)'], [1, 'rgba(110,130,140,0.35)']]); blinds(356, 34, 56, 90, 2);
  R('#0e0f10', 352, 0, 64, 4); R('#0e0f10', 352, 124, 64, 4); R('#0e0f10', 352, 0, 4, 128); R('#0e0f10', 412, 0, 4, 128); R('#0e0f10', 352, 30, 64, 4); R('#0e0f10', 383, 0, 2, 30);
  // Gates mirrored curtain wall: sky + tree reflections, black mullions
  grad(416, 0, 96, 128, [[0, '#a9c2dc'], [0.45, '#6d8fb4'], [0.75, '#3c5068'], [1, '#26332a']]);
  for (let i = 0; i < 16; i++) R(`rgba(255,255,255,${r() * 0.18})`, 416 + r() * 90, r() * 60, 20 + r() * 20, 4 + r() * 6);
  for (let i = 0; i < 12; i++) R(`rgba(30,50,35,${0.25 + r() * 0.3})`, 416 + r() * 90, 70 + r() * 40, 6 + r() * 10, 20 + r() * 30);
  for (let i = 0; i <= 2; i++) R('#121314', 416 + i * 48 - 2, 0, 4, 128); for (let j = 0; j <= 2; j++) R('#121314', 416, j * 64 - 2, 96, 4);
  // dark glass wall
  R('#11161b', 0, 128, 96, 128); grad(0, 128, 96, 128, [[0, 'rgba(120,140,165,0.35)'], [0.5, 'rgba(20,25,30,0.0)'], [1, 'rgba(70,85,95,0.2)']]);
  for (let i = 0; i <= 3; i++) R('#050607', i * 32 - 1, 128, 3, 128); for (let j = 0; j <= 4; j++) R('#050607', 0, 128 + j * 32 - 1, 96, 3);
  // storefront
  R('#2c363e', 96, 128, 128, 128); grad(96, 128, 128, 128, [[0, 'rgba(170,190,205,0.5)'], [0.6, 'rgba(60,70,75,0.1)'], [1, 'rgba(90,85,70,0.35)']]);
  for (let i = 0; i < 10; i++) R(`rgba(235,200,140,${0.15 + r() * 0.2})`, 100 + r() * 115, 150 + r() * 40, 8, 3); // interior lights
  for (let i = 0; i < 8; i++) R(`rgba(60,55,50,${0.3 + r() * 0.3})`, 100 + r() * 115, 215 + r() * 20, 6 + r() * 8, 20); // furniture/people
  for (let i = 0; i <= 4; i++) R('#0b0c0d', 96 + i * 32 - 2, 128, 4, 128); R('#0b0c0d', 96, 128, 128, 4); R('#0b0c0d', 96, 252, 128, 4); R('#0b0c0d', 96, 150, 128, 3);
  // Gates doors
  R('#0b0c0d', 224, 128, 64, 128); R('#26313a', 229, 140, 26, 116); R('#26313a', 257, 140, 26, 116);
  grad(229, 140, 54, 116, [[0, 'rgba(170,190,205,0.35)'], [1, 'rgba(0,0,0,0)']]); R('#b8bcbe', 252, 180, 2, 40); R('#b8bcbe', 258, 180, 2, 40);
  // skylight from above
  R('#33414b', 288, 128, 64, 64); grad(288, 128, 64, 64, [[0, 'rgba(200,215,230,0.45)'], [1, 'rgba(40,50,60,0.1)']]); for (let i = 0; i <= 4; i++) R('#c9cccd', 288 + i * 16 - 1, 128, 2, 64); for (let j = 0; j <= 2; j++) R('#c9cccd', 288, 128 + j * 32 - 1, 64, 2);
  // louvre
  R('#141516', 352, 128, 64, 64); for (let j = 0; j < 16; j++) { R('#2e3032', 352, 129 + j * 4, 64, 2); R('#3d4042', 352, 129 + j * 4, 64, 1); }
  // Allen door
  R('#9aa0a2', 416, 128, 64, 128); R('#2b3a44', 421, 138, 26, 118); R('#2b3a44', 449, 138, 26, 118);
  grad(421, 138, 54, 118, [[0, 'rgba(190,210,220,0.4)'], [1, 'rgba(0,0,0,0)']]); R('#d8dcde', 444, 185, 2, 30); R('#d8dcde', 450, 185, 2, 30); R('#9aa0a2', 416, 160, 64, 3);
  return (cache.atlas = mk(THREE, c, false));
}

// ------------------------------------------------------------------ colours
const BRICK = 0xc48a62, BRICK2 = 0xba7f59, STONE = 0xb9b6ae, SHELF = 0xc9cccb, ALU = 0xc0c4c6, METAL = 0x868c90, METAL2 = 0x9aa0a3, ROOFC = 0x8e908f;
const BLACK = 0x232527, SOFFIT = 0x1c1d1f, TERRA = [0xeb8c55, 0xe48150, 0xf09a64, 0xdc7a4c, 0xec9373, 0xf4a06c];

export default {
  name: 'Paul G. Allen School (Allen Center + Gates Center)',
  replaces: [ALLEN, GATES],
  // Gates: the ground floor is recessed under the soffit, so the collision outline is the glass line, 1.5 m inside the
  // OSM roof outline (which is kept for the upper floors). Tiny jogs are dropped first so the inset stays simple.
  prep(world) {
    const b = world.buildings.find((q) => q.id === GATES); if (!b || b.cseOuter) return;
    const ring = []; for (let i = 0; i < b.r.length; i += 2) ring.push([b.r[i] / 10, b.r[i + 1] / 10]);
    const simp = ring.filter(([x, z]) => !((Math.abs(x - 341.8) < 0.3 && Math.abs(z - 331.1) < 0.3) || (Math.abs(x - 434.7) < 0.3 && Math.abs(z - 368.9) < 0.3)));
    b.cseOuter = simp;
    const inner = offsetRing(simp, 1.5); const r = []; for (const [x, z] of inner) r.push(Math.round(x * 10), Math.round(z * 10));
    b.r = r; delete b.ring;
  },
  build(ctx) {
    const { THREE, group, makeLit, building, ground } = ctx;
    const brick = Kit(THREE), metal = Kit(THREE), terra = Kit(THREE), plain = Kit(THREE), roof = Kit(THREE), glass = GlassKit(THREE);
    brick.uvs = 1 / 2.4; metal.uvs = 1 / 1.6; terra.uvs = 1 / 1.3;
    const rnd = prng(424242);
    const lit = (p = 0.55) => (rnd() < p ? 0.12 + rnd() * 0.28 : 0.02);
    const frames = (ring, p, q) => { const ef = edgeFrame(brick, ring, p, q, 0); for (const k of [metal, terra, plain, roof, glass]) edgeFrame(k, ring, p, q, 0); return ef; };
    const band = (k, L, v0, v1, d, e = 0) => k.box(-e, L + e, v0, v1, -0.02, d, { skip: 'k' });
    let trisA = 0;

    // ================================================================ Paul G. Allen Center
    {
      const b = building(ALLEN); if (!b) throw new Error('Allen Center footprint missing');
      const P = b.y, TB = P + 22.8, TT = P + b.h, TA = P + 31.9; // brick top (railing), top floor roof, atrium roof
      const ring = b.ring.map((p) => [p[0], p[1]]);
      const GF = 5.0, FH = 4.2; // ground floor height, typical floor (photo 03: ground + 4 floors of brick)
      const floors = [P + GF, P + GF + FH, P + GF + 2 * FH, P + GF + 3 * FH]; // floor bases 2..5
      // edge zones by midpoint (nearest wins); photo-matched except 'w' (inferred)
      const ZT = [[313.5, 291.2, 'n'], [317.6, 302.2, 'e'], [309, 322.1, 'e'], [301.6, 333.5, 't'], [299, 335.7, 't'], [297, 338.3, 't'], [296.3, 338.6, 't'],
        [271.9, 326, 'sw'], [249.8, 309.4, 'w'], [250.6, 305.1, 'w'], [253.5, 297.6, 'w'], [259.5, 291.7, 'w'], [264.5, 287.8, 'party'], [282.6, 288.2, 'party'],
        [298.2, 292.3, 'party'], [301.3, 292, 'slit'], [305.4, 290.6, 'slit']];
      const zoneOf = (m) => { let best = null, bd = 1e9; for (const [x, z, k] of ZT) { const d = Math.hypot(x - m[0], z - m[1]); if (d < bd) { bd = d; best = k; } } return best; };
      const NE = [320, 294.1], SC = [302.7, 334], SCW = [296.1, 339];
      // a column of slit windows (corner towers)
      const slits = (u, gl) => { for (const f of [P, ...floors]) { const s0 = f + (f === P ? 1.2 : 0.9); if (s0 < gl + 0.6) continue; glass.lit(lit(), () => glass.card(u - 0.32, u + 0.32, s0, f + (f === P ? GF : FH) - 0.9, 0.03, AR.as)); } };
      // a bay of punched windows (u = centre, half width hw) with sill band and optional shelf/blades
      const bayWin = (u, hw, g, kind) => {
        for (const f of [P, ...floors]) {
          const top = f + (f === P ? GF : FH), w0 = f === P ? Math.max(P + 0.9, g + 0.8) : f + 0.95, w1 = top - 0.75;
          if (w0 < g + 0.5 || w1 - w0 < 1.2) continue;
          plain.color(STONE); plain.box(u - hw, u + hw, w0 - 0.7, w0, 0, 0.06, { skip: 'k' }); // light sill / spandrel band
          glass.lit(lit(), () => glass.card(u - hw + 0.05, u + hw - 0.05, w0, w1, 0.03, AR.aw));
          if (kind === 'e') { roof.color(SHELF); roof.box(u - hw - 0.1, u + hw + 0.1, w1 + 0.05, w1 + 0.18, 0, 0.85); }
          if (kind === 'sw') { roof.color(ALU); for (const vb of [w1 + 0.1, (w0 + w1) / 2 + 0.2]) roof.box(u - hw - 0.15, u + hw + 0.15, vb, vb + 0.1, 0.35, 1.55); }
        }
        // lower level where the ground falls away (SW side)
        if (g < P - 2.2) { const s0 = Math.max(g + 0.7, P - 3.4); glass.lit(lit(), () => glass.card(u - hw + 0.05, u + hw - 0.05, s0, P - 0.6, 0.03, AR.aw)); }
      };
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3) continue;
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], zone = zoneOf(m);
        const gmin = edgeGround(ground, p, q), y0 = gmin - 0.6;
        const ef = frames(ring, p, q), L = ef.L, g = (u) => { const w = ef.at(u); return ground(w[0], w[1]); };
        brick.color(i % 2 ? BRICK : BRICK2); wallQ(brick, 0, L, y0, TB, 0, i * 5.3);
        // stone base and brick coping
        plain.color(STONE); band(plain, L, y0, Math.max(gmin + 0.9, Math.min(P + 0.9, gmin + 2.4)), 0.05);
        plain.color(0xa9a7a0); band(plain, L, TB - 0.25, TB + 0.05, 0.12, 0.12);
        if (zone === 'party') continue;
        if (zone === 'e' || zone === 'w' || zone === 'sw') {
          // corner-tower parts (slit windows) at the south corner and the NE corner
          const tz = [];
          for (const [A, B] of [[SC, [SC[0] + 1.9, SC[1] - 3.6]], [SCW, [SCW[0] - 5.3, SCW[1] - 2.85]], [NE, [NE[0] - 0.8, NE[1] + 2.9]]]) { const z = zoneOn(ef, A, B, 0.8); if (z) tz.push(z); }
          for (const [z0, z1] of tz) slits((z0 + z1) / 2, Math.min(g(z0), g(z1)));
          const u0 = tz.reduce((a, z) => (z[0] < 1 ? Math.max(a, z[1]) : a), 0), u1 = tz.reduce((a, z) => (z[1] > L - 1 ? Math.min(a, z[0]) : a), L);
          const span = u1 - u0, n = Math.max(1, Math.round(span / 3.4)), pitch = span / n;
          // proud brick piers between the bays (and at both ends)
          brick.color(BRICK);
          for (let j = 0; j <= n; j++) { const uc = u0 + j * pitch; brick.box(uc - 0.45, uc + 0.45, y0, TB - 0.25, 0, 0.32, { skip: 'k' }); }
          for (let j = 0; j < n; j++) { const uc = u0 + (j + 0.5) * pitch; bayWin(uc, pitch / 2 - 0.45, g(uc), zone); }
          // SW: vertical outriggers carrying the blades
          if (zone === 'sw') { plain.color(ALU); for (let j = 0; j <= n; j++) { const uc = u0 + j * pitch; plain.box(uc - 0.05, uc + 0.05, P + GF, TB - 0.6, 0.32, 1.6); } }
        } else if (zone === 't' || zone === 'slit') {
          if (L > 1.5) slits(L / 2, Math.min(g(0), g(L)));
        } else if (zone === 'n') {
          // north face of the NE wing: slit strip at the corner, three-column curtain bay, brick with slits (photo 15/13)
          const uE = ef.uOf(...NE), dir = uE > L / 2 ? -1 : 1, at = (d) => uE + dir * d;
          slits(at(1.6), g(at(1.6)));
          const c0 = Math.min(at(3.4), at(10.0)), c1 = Math.max(at(3.4), at(10.0)), gc = Math.min(g(c0), g(c1));
          plain.color(0xa9adae); plain.box(c0 - 0.2, c1 + 0.2, gc - 0.3, TB - 0.3, 0, 0.12, { skip: 'k' });
          for (let v = P + 3.4; v < TB - 1; v += FH) glass.lit(lit(0.7), () => glass.card(c0, c1, v, Math.min(v + FH, TB - 0.5), 0.15, AR.ac));
          const um = (c0 + c1) / 2; glass.lit(0.35, () => glass.card(um - 1.7, um + 1.7, gc, gc + 2.7, 0.16, AR.ad));
          glass.lit(0.3, () => { glass.card(c0, um - 1.7, gc + 0.4, P + 3.4, 0.15, AR.ac); glass.card(um + 1.7, c1, gc + 0.4, P + 3.4, 0.15, AR.ac); });
          plain.color(0x2a2b2c); plain.box(c0, c1, gc + 2.9, gc + 3.3, 0.15, 0.25); // sign band (photo 13)
          slits(at(12.2), g(at(12.2)));
        }
      }
      // ---------------- the set-back metal top floor with a railing at the brick top (photo 03)
      const topR = offsetRing([[307, 288.2], [320, 294.1], [315.3, 310.2], [302.7, 334], [300.5, 333], [296.1, 339], [247.6, 313], [251.9, 305.7], [249.4, 304.6],
        [257.5, 290.5], [261.4, 292.9], [267.5, 282.7], [297.7, 293.7], [298.8, 290.9], [303.7, 293.1]], 1.1);
      capRing(THREE, roof.color(ROOFC), ring, TB + 0.05);
      for (let i = 0; i < ring.length; i++) { // railing top rail
        const p = ring[i], q = ring[(i + 1) % ring.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3) continue;
        const ef = frames(ring, p, q); plain.color(0x9fa3a5); plain.box(0, ef.L, TB + 1.0, TB + 1.08, -0.3, -0.22);
        for (let u = 0.6; u < ef.L; u += 2.4) plain.box(u - 0.03, u + 0.03, TB + 0.05, TB + 1.0, -0.29, -0.23, { skip: 't' });
      }
      for (let i = 0; i < topR.length; i++) {
        const p = topR[i], q = topR[(i + 1) % topR.length]; const ef = frames(topR, p, q); if (ef.L < 0.3) continue;
        metal.color(METAL); wallQ(metal, 0, ef.L, TB, TT, 0, i * 3.1);
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (zoneOf(m) === 'party') continue;
        for (const u of bays(ef.L, 2.6, 0.8)) glass.lit(lit(), () => glass.card(u - 0.8, u + 0.8, TB + 0.7, TT - 1.4, 0.03, AR.at));
        plain.color(METAL2); band(plain, ef.L, TT - 0.3, TT + 0.15, 0.25, 0.25);
      }
      capRing(THREE, roof.color(ROOFC), topR, TT + 0.05);
      // ---------------- the atrium: grey metal clerestory walls and a glass roof (interior photos 01/02, photo 03)
      const l0 = building(ALLEN_L0);
      if (l0) {
        const ar = l0.ring.map((p) => [p[0], p[1]]);
        for (let i = 0; i < ar.length; i++) {
          const p = ar[i], q = ar[(i + 1) % ar.length]; const ef = frames(ar, p, q); if (ef.L < 0.3) continue;
          metal.color(METAL2); wallQ(metal, 0, ef.L, TT, TA, 0, i * 2.3);
          if (ef.L > 6) for (const u of bays(ef.L, 4, 1.2)) glass.lit(0.2, () => glass.card(u - 1.7, u + 1.7, TT + 0.9, TA - 0.8, 0.03, AR.ap2));
          plain.color(METAL2); band(plain, ef.L, TA - 0.25, TA + 0.1, 0.2, 0.2);
        }
        capRing(THREE, roof.color(0x8a8f92), ar, TA + 0.02);
        // glass roof panels in the bar's own frame (long axis from its west corner to its north-east corner)
        const A = [263.6, 297.7], B = [291.5, 311.4], C = [257.3, 310.7];
        const ux = B[0] - A[0], uz = B[1] - A[1], Lu = Math.hypot(ux, uz), tx = ux / Lu, tz = uz / Lu, Lw = Math.abs((C[0] - A[0]) * -tz + (C[1] - A[1]) * tx);
        glass.frame(A[0], 0, A[1], tx, tz);
        const sgn = ((C[0] - A[0]) * -tz + (C[1] - A[1]) * tx) > 0 ? 1 : -1;
        for (let s = 0; s < 6; s++) {
          const u = 1.5 + s * 6.85;
          const w0 = sgn * 1.6, w1 = sgn * (Lw - 1.6), wa = Math.min(w0, w1), wb = Math.max(w0, w1);
          glass.lit(0.15, () => glass.quad([u, TA + 0.18, wb], [u + 6.55, TA + 0.18, wb], [u + 6.55, TA + 0.18, wa], [u, TA + 0.18, wa], [[AR.sk[0], AR.sk[1]], [AR.sk[2], AR.sk[1]], [AR.sk[2], AR.sk[3]], [AR.sk[0], AR.sk[3]]]));
        }
      }
      if (ctx.ao) ctx.ao.addRing(ring, { w: 1.2, s: 0.75 });
      trisA = brick.count() + metal.count() + terra.count() + plain.count() + roof.count() + glass.count();
    }

    // ================================================================ Bill & Melinda Gates Center
    {
      const b = building(GATES); if (!b) throw new Error('Gates Center footprint missing');
      const outer = (b.cseOuter || b.ring).map((p) => [p[0], p[1]]);
      const inner = offsetRing(outer, 1.5);
      // the NW block: OSM part w1491155072 with the vertices that lie 1.5-3 m inside the facade snapped onto it (photos
      // 10/11 show the corner facade running straight up to the top)
      const tall = building(GATES_TALL) ? [[342.7, 319.1], [365.9, 321.2], [374.9, 323.5], [384.2, 327], [387.0, 328.6], [376.4, 352.5], [361, 346.4], [343.7, 336.5], [340.7, 335.35], [342.8, 331.2]] : null;
      const tallOn = tall ? [[[342.7, 319.1], [387.0, 328.6]], [[342.8, 331.2], [342.7, 319.1]], [[342.8, 331.2], [340.7, 335.35]]] : [];
      const L1 = -11.6, S = -7.4, FH = 3.4, T = 2.8, TT = 8.0; // ground floor, soffit, floor height, main roof, NW block roof
      // facade pattern on an upper face (frame set; u 0..L; y0..y1); holes = u ranges left for curtain walls
      const pattern = (ef, y0, y1, holes = [], seed = 0, uA = 0, uB = ef.L) => {
        plain.color(BLACK); wallQ(plain, uA, uB, y0, y1, 0);
        const nb = Math.max(1, Math.round((uB - uA) / 2.6)), bw = (uB - uA) / nb;
        for (let j = 0; j < nb; j++) {
          const u0 = uA + j * bw, pw = bw * 0.5; if (hit(holes, u0, u0 + bw)) continue;
          // pier: storey-high panels, joints offset half a storey in alternate bays (photos 10/11)
          const br = [y0]; for (let v = y0 + (j % 2 ? FH / 2 : FH); v < y1 - 0.6; v += FH) br.push(v); br.push(y1);
          for (let k = 0; k < br.length - 1; k++) {
            const h = ((j * 7 + k * 13 + seed) % 11) / 11;
            terra.color(TERRA[(j * 3 + k * 5 + seed) % TERRA.length]); terra.box(u0, u0 + pw, br[k] + 0.03, br[k + 1] - 0.03, 0, 0.26 + h * 0.16, { skip: 'k' });
          }
          for (let r0 = y0, k = 0; r0 < y1 - 1; r0 += FH, k++) {
            const r1 = Math.min(r0 + FH, y1);
            const wv0 = r0 + ((j + k) % 2 ? 0.3 : 0.95), wv1 = Math.min(r1 - 0.1, wv0 + 2.3);
            if (wv1 - wv0 > 1) glass.lit(lit(), () => glass.card(u0 + pw + 0.08, u0 + bw - 0.08, wv0, wv1, 0.04, AR.gw));
          }
        }
        plain.color(0x151617); plain.box(uA, uB, y1 - 0.05, y1 + 0.12, -0.05, 0.45); // coping
      };
      const curtain = (ef, u0, u1, y0, y1, rect, shelves) => {
        glass.lit(0.05, () => glass.card(u0, u1, y0 + 0.05, y1 - 0.05, 0.05, rect));
        plain.color(0x121314); for (const u of [u0, u1]) plain.box(u - 0.08, u + 0.08, y0, y1, 0, 0.12);
        if (shelves) for (const v of shelves) { plain.color(0x1a1b1c); plain.box(u0 + 0.3, u1 - 0.3, v, v + 0.22, 0.05, 1.5); }
      };
      // curtain zones (world segments): mirrored wall with louvre shelves on the west face by the NW corner (photos
      // 09-11, pep band); dark glass on the angled SW face (photo 01, More Hall 01)
      const NW = [342.7, 319.1];
      const ZC = [{ A: NW, B: [342.25, 325.1], rect: AR.gc, shelves: [S + FH - 0.25, S + 2 * FH - 0.25] }, { A: [342.8, 331.2], B: [338.6, 339.5], rect: AR.gk }];
      for (let i = 0; i < outer.length; i++) {
        const p = outer[i], q = outer[(i + 1) % outer.length], pi = inner[i], qi = inner[(i + 1) % inner.length];
        // ---- base (recessed ground floor / lower levels) on the inset line
        const gmin = edgeGround(ground, pi, qi), y0 = gmin - 0.6;
        const ei = frames(inner, pi, qi), g = (u) => { const w = ei.at(u); return ground(w[0], w[1]); };
        plain.color(0x202224); wallQ(plain, 0, ei.L, y0, S, 0);
        for (let u = 0; u < ei.L - 0.5; u += 3.2) {
          const u1 = Math.min(ei.L, u + 3.2), gu = Math.min(g(u), g(u1));
          if (gu > L1 - 1.2) glass.lit(rnd() < 0.7 ? 0.12 + rnd() * 0.1 : 0.03, () => glass.card(u, u1, gu, S - 0.2, 0.03, AR.gs));
          else {
            glass.lit(rnd() < 0.6 ? 0.1 + rnd() * 0.1 : 0.03, () => glass.card(u, u1, L1, S - 0.2, 0.03, AR.gs));
            for (let r0 = L1 - FH; r0 > gu - 2; r0 -= FH) { const s0 = Math.max(r0 + 0.8, gu + 0.6); if (r0 + FH - 0.5 - s0 > 1) glass.lit(lit(), () => glass.card(u + 0.3, u1 - 0.3, s0, r0 + FH - 0.5, 0.03, AR.gw)); }
          }
        }
        // ---- upper floors on the OSM line, the soffit between
        const ef = frames(outer, p, q);
        const holes = [];
        for (const z of ZC) { const r = zoneOn(ef, z.A, z.B, 1.0); if (r) { holes.push(r); curtain(ef, r[0], r[1], S, T, z.rect, z.shelves); } }
        pattern(ef, S, T, holes, i * 5);
        // where the NW block stands on the facade line, the facade carries on up one more floor
        for (const [A, B] of tallOn) {
          // the run of this edge inside the segment A-B (A-B may span several edges: clip each end to the edge)
          let r = null; const u0 = Math.max(0, Math.min(ef.uOf(...A), ef.uOf(...B))), u1 = Math.min(ef.L, Math.max(ef.uOf(...A), ef.uOf(...B)));
          if (u1 - u0 > 0.5 && tall.some((t, k) => { const t2 = tall[(k + 1) % tall.length]; const m = ef.at((u0 + u1) / 2); return segDist(m, t, t2) < 0.3; })) r = [u0, u1];
          if (r) pattern(ef, T, TT, [], i * 5 + 2, r[0], r[1]);
        }
        // terracotta-clad columns at the corners (photo 10: the "3800" column) and every ~12 m under the soffit
        const turn = (() => { const o = outer[(i + 2) % outer.length], ax = q[0] - p[0], az = q[1] - p[1], bx = o[0] - q[0], bz = o[1] - q[1]; return Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)); })();
        const gq = ground(q[0], q[1]) - 0.4, uq = ef.uOf(q[0], q[1]), [c0, c1] = uq > ef.L / 2 ? [uq - 1.9, uq - 0.05] : [uq + 0.05, uq + 1.9];
        if (turn > 0.35) { terra.color(TERRA[i % TERRA.length]); terra.box(c0, c1, gq, S, -1.6, -0.05); }
        for (const u of bays(ef.L, 12, 3)) { const gu = ground(...ef.at(u)) - 0.4; plain.color(0x2b2d2f); plain.box(u - 0.3, u + 0.3, gu, S, -1.2, -0.6); }
        plain.color(SOFFIT); hquad(plain, [p[0], S, p[1]], [q[0], S, q[1]], [qi[0], S, qi[1]], [pi[0], S, pi[1]], false);
      }
      // ---- doors: main entrance on the west face under the mirrored wall (inferred position, photo 02 for the look);
      // Microsoft Cafe door on the north face by the NW corner (photo 10)
      for (const [x, z, w] of [[341.0, 323.0, 2.6], [345.6, 320.8, 1.1]]) {
        let bi = 0, bd = 1e9;
        for (let i = 0; i < inner.length; i++) { const p = inner[i], q = inner[(i + 1) % inner.length], dx = q[0] - p[0], dz = q[1] - p[1]; const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))); const d = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (d < bd) { bd = d; bi = i; } }
        const ei = frames(inner, inner[bi], inner[(bi + 1) % inner.length]), u = ei.uOf(x, z), gd = ground(x, z);
        glass.lit(0.3, () => glass.card(u - w, u + w, gd, gd + 2.8, 0.06, AR.gd));
        if (w > 2) { plain.color(0x161718); plain.box(u - w - 0.6, u + w + 0.6, S - 1.0, S - 0.2, 0.06, 0.2); } // sign fascia
      }
      capRing(THREE, roof.color(ROOFC), outer, T + 0.05);
      // ---- the NW block (lidar ~y 8), inner faces: one more floor of the pattern (dark glass where it faces west/SW,
      // photo 01) and a louvred mechanical band (More Hall 01)
      if (tall) {
        for (let i = 0; i < tall.length; i++) {
          const p = tall[i], q = tall[(i + 1) % tall.length]; const ef = frames(tall, p, q); if (ef.L < 0.4) continue;
          const onFacade = segDist([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ...nearestEdge(outer, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) < 0.3;
          if (onFacade) continue; // the facade pass carried the pattern up to the top here
          if (ef.nx < -0.4) { plain.color(BLACK); wallQ(plain, 0, ef.L, T, T + FH, 0); curtain(ef, 0.2, ef.L - 0.2, T, T + FH, AR.gk); }
          else pattern(ef, T, T + FH, [], 3 + i * 7);
          plain.color(0x18191a); wallQ(plain, 0, ef.L, T + FH, TT, 0);
          for (const u of bays(ef.L, 3.0, 0.4)) glass.lit(0, () => glass.card(u - 1.35, u + 1.35, T + FH + 0.15, TT - 0.25, 0.05, AR.lv));
          plain.color(0x151617); plain.box(0, ef.L, TT - 0.1, TT + 0.1, -0.05, 0.3);
        }
        capRing(THREE, roof.color(ROOFC), tall, TT + 0.05);
      }
      // ---- four skylight slots over the atrium (lidar holes), across the building's long axis
      {
        const ax = 433 - 344, az = 374 - 333, La = Math.hypot(ax, az), tx = ax / La, tz = az / La, cx = 391.5, cz = 349.5;
        for (let s = 0; s < 4; s++) {
          const ou = (s - 1.5) * 5.2, ox = cx + tx * ou, oz = cz + tz * ou;
          plain.frame(ox, 0, oz, tx, tz); glass.frame(ox, 0, oz, tx, tz);
          plain.color(0x6f7375); plain.box(-1.5, 1.5, T, T + 0.9, -5, 5);
          glass.lit(0.3, () => glass.quad([-1.35, T + 0.93, 4.85], [1.35, T + 0.93, 4.85], [1.35, T + 0.93, -4.85], [-1.35, T + 0.93, -4.85], [[AR.sk[0], AR.sk[1]], [AR.sk[2], AR.sk[1]], [AR.sk[2], AR.sk[3]], [AR.sk[0], AR.sk[3]]]));
        }
      }
      if (ctx.ao) ctx.ao.addRing(inner, { w: 1.2, s: 0.75 });
      if (ctx.lightPool) ctx.lightPool(339, 323, 7, 0.6);
    }

    const atlas = cseAtlas(THREE);
    const parts = [
      [brick, makeLit({ map: tapestryTex(THREE), vcol: true, gradient: { bottom: 0xe2dad0, top: 0xffffff, y: [-14, 0] } })],
      [metal, makeLit({ map: seamTex(THREE), vcol: true })],
      [terra, makeLit({ map: terraTex(THREE), vcol: true })],
      [plain, makeLit({ vcol: true })],
      // roofs, sun shelves and blades: lit as up-facing without the ground-level lamp/window-spill light map (it would light the roofs at night)
      [roof, makeLit({ vcol: true, flat: true })],
      [glass, makeLit({ map: atlas, vcol: true, emit: true })],
    ];
    let tris = 0;
    for (const [k, mat] of parts) {
      if (!k.count()) continue;
      const m = new THREE.Mesh(k.geo(), mat); m.matrixAutoUpdate = false; m.updateMatrix();
      if (k === glass) m.userData.noCollide = true;
      group.add(m); tris += k.count();
    }
    if (location.search.includes('debug')) console.log('cse tris', tris, 'allen', trisA);
    return { tris, calls: parts.length };
  },
};
