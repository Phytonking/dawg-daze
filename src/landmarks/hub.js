// Husky Union Building (HUB), OSM w222822705: the student union. 1949 Collegiate Gothic brick core (tan-brown
// tapestry brick, cast-stone trim), later wings, and the 2012 renovation that added the glazed clerestory band on the
// roof and the brown-panel south addition with big curtain walls and a glass stair tower.
// Photos used (labs/ref/hub): Commons "Husky Union Building 01.jpg" (west front down the brick path: the gabled
// entrance pavilion with a two-storey cast-stone oriel over a pair of pointed-arch doors, slate hip roof behind, the
// long three-storey brick wing to the south with tall two-storey window units and a recessed glass clerestory on top,
// rooftop units), "Husky Union Building 02.jpg" (same from the WNW plaza; the wing ends in a dark green glass tower
// with a tall green-copper flue), "Husky Union Building, northwest entrance, 2014-10-13.jpg" (pavilion close-up:
// stone belt courses, stone window surrounds, wall gable with stone coping in front of the hip roof),
// "Husky Union Building, southwest entrance, 2014-10-13.jpg" (2012 south addition: brown ribbed panels with vertical
// joints, two big curtain walls with doors at the bottom, a glass stair tower with an orange canopy at its NW end),
// "Husky Union Building & Sieg Hall.jpg" (south end of the west front).
// World data: the outline was split by lidar into roof levels (outline 3.5 m, ':l0' 11.7 m, ':l1' 15 m above the
// pad). Those generated parts have pid = this id, so SKIP.has(b.pid) hides them in main.js and nothing double-draws.
// Heights here come from those levels: brick wings to 11.7 m, clerestory roof 15 m, the low east strip and the west
// porch 3.5 m; the core's eave (14.6 m) and hip/gable rises are from the photos.
// Inferred (not visible in any photo): the extent of the slate-roofed 1949 core (taken as the north block + the
// pavilion), the north (Stevens Way) and east entrances, the east strip's facade, the low west porch as a glazed
// vestibule, the exact spot of the glass tower + flue, curtain walls on the south and SE faces, dormer position.
import { Kit, ashlarTex, slateTex } from './suzzallo.js';

export const HUB_ID = 'w222822705';

// ------------------------------------------------------------------ shared helpers (also used by marygates.js)
export const ringArea = (r) => { let A = 0; for (let i = 0; i < r.length; i++) { const [x0, z0] = r[i], [x1, z1] = r[(i + 1) % r.length]; A += x0 * z1 - x1 * z0; } return A / 2; };
export const pip = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
// Set kit k's frame on the edge p->q so that u runs along the edge (0..L) and +w points out of polygon `ring`.
export function edgeFrame(k, ring, p, q, y = 0) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L;
  const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
  const out = !pip(mx - tz * 0.15, mz + tx * 0.15, ring); // w = (-tz, tx)
  if (out) k.frame(p[0], y, p[1], tx, tz); else k.frame(q[0], y, q[1], -tx, -tz);
  const o = out ? p : q, sx = out ? tx : -tx, sz = out ? tz : -tz;
  return { L, out, nx: -sz, nz: sx, at: (u) => [o[0] + sx * u, o[1] + sz * u], uOf: (x, z) => (x - o[0]) * sx + (z - o[1]) * sz };
}
// Wall quad along the current frame from u0..u1, v0..v1 at w (metre uvs, offset by uo so courses run on)
export function wallQ(k, u0, u1, v0, v1, w = 0, uo = 0) {
  const s = k.uvs;
  k.quad([u0, v0, w], [u1, v0, w], [u1, v1, w], [u0, v1, w], [[(uo + u0) * s, v0 * s], [(uo + u1) * s, v0 * s], [(uo + u1) * s, v1 * s], [(uo + u0) * s, v1 * s]]);
}
// card facing -w (the mirror of Kit.card)
export function cardNW(k, u0, u1, v0, v1, w, r) { k.quad([u1, v0, w], [u0, v0, w], [u0, v1, w], [u1, v1, w], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]); }
// insert point m into the ring edge it lies on (so an edge can change height there)
export function splitRing(ring, m, tol = 0.6) {
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz;
    const t = ((m[0] - p[0]) * dx + (m[1] - p[1]) * dz) / L2;
    if (t > 0.02 && t < 0.98 && Math.hypot(p[0] + dx * t - m[0], p[1] + dz * t - m[1]) < tol) { ring.splice(i + 1, 0, [p[0] + dx * t, p[1] + dz * t]); return true; }
  }
  return false;
}
// lowest ground along an edge
export function edgeGround(ground, p, q, n = 6) { let g = 1e9; for (let i = 0; i <= n; i++) { const t = i / n; g = Math.min(g, ground(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)); } return g; }
// evenly spaced bay centres on 0..L with ~step spacing and end margins
export function bays(L, step, margin = 1) { const n = Math.max(0, Math.floor((L - 2 * margin) / step)); const sp = n ? (L - 2 * margin) / n : 0; const out = []; for (let i = 0; i < n; i++) out.push(margin + sp * (i + 0.5)); return out; }
// glass kit wrapper that records a per-vertex night glow value (aEmit) for each window
export function GlassKit(THREE) {
  const k = Kit(THREE), E = [];
  k.lit = (e, fn) => { const n0 = k.count(); fn(); for (let i = (k.count() - n0) * 3; i > 0; i--) E.push(e); };
  const geo0 = k.geo;
  k.geo = () => { const g = geo0(); g.setAttribute('aEmit', new THREE.Float32BufferAttribute(E, 1)); return g; };
  return k;
}

// ------------------------------------------------------------------ textures
const cache = {};
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mk(THREE, c, repeat = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// Tapestry brick (near-white, tinted by vertex colour): strongly varied units, optional diaper (diamond) pattern of
// dark headers as on Mary Gates Hall's gables. 1 tile = 16 courses x 4 bricks.
export function tapestryTex(THREE, diaper = false) {
  const key = 'tap' + diaper; if (cache[key]) return cache[key];
  const T = 256, c = cv(T, T), x = c.getContext('2d'), r = prng(diaper ? 77 : 41);
  x.fillStyle = '#cfc9c0'; x.fillRect(0, 0, T, T);
  for (let row = 0; row < 32; row++) for (let i = -1; i < 9; i++) {
    const bx = i * 32 + (row % 2) * 16, cxm = ((bx + 16) % T + T) % T;
    let k = 0.78 + r() * 0.3;
    // diaper: diamonds of darker bricks on a 64 x 64 lattice
    if (diaper) { const dx = Math.abs(((cxm + 32) % 64) - 32), dy = Math.abs(((row * 8 + 4 + 32) % 64) - 32); if (Math.abs(dx - dy) < 6) k *= 0.62; }
    const rr = 255 * k, gg = 246 * k * (0.93 + r() * 0.08), bb = 238 * k * (0.88 + r() * 0.12);
    x.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`; x.fillRect(bx + 1, row * 8 + 1, 30, 6);
  }
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.07})`; x.fillRect(r() * T | 0, r() * T | 0, 2, 1); }
  return (cache[key] = mk(THREE, c));
}
// Window / door atlas (512 x 512). Rects [u0, v0, u1, v1] with v0 at the bottom.
const ap = (x0, y0, x1, y1) => [x0 / 512, 1 - y1 / 512, x1 / 512, 1 - y0 / 512];
export const WR = {
  stone: ap(2, 2, 62, 62),          // plain cast-stone surround
  lead: ap(66, 2, 126, 126),        // leaded casement glass, 2 lights x 4 rows of panes, stone mullion + transom
  lead3: ap(130, 2, 254, 126),      // three-light leaded window
  modern: ap(258, 2, 382, 126),     // modern 2 x 2 glazing
  curtain: ap(386, 2, 510, 254),    // curtain wall: tall grid, green glass
  clere: ap(258, 130, 382, 190),    // clerestory band
  panes: ap(258, 194, 382, 254),    // spandrel-free steel window (wing units)
  gdoor: ap(2, 130, 126, 254),      // pointed-arch double door in a cast-stone surround (alpha outside the arch)
  rarch: ap(130, 130, 254, 254),    // round/tudor arch opening, dark (arcade)
  spandrel: ap(2, 258, 126, 290),   // cast-stone spandrel panel with blind tracery
  mdoor: ap(130, 258, 194, 382),    // glazed double door, aluminium frame
  louvre: ap(198, 258, 254, 314),   // dark louvre
  trace: ap(258, 258, 510, 290),    // band of blind gothic tracery (stone)
  vent: ap(2, 294, 62, 354),        // stone panel with vertical slits
};
export function hubAtlas(THREE) {
  if (cache.atlas) return cache.atlas;
  const c = cv(512, 512), x = c.getContext('2d'), r = prng(23);
  x.clearRect(0, 0, 512, 512);
  const stone = '#e6dccb', glass = '#2b3440';
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  // stone
  R(stone, 0, 0, 64, 64); R('rgba(0,0,0,0.08)', 0, 58, 64, 6); R('rgba(255,255,255,0.15)', 0, 0, 64, 3);
  // leaded glass (2 lights)
  const leaded = (X, Y, W, H, lights) => {
    R(glass, X, Y, W, H);
    const g = x.createLinearGradient(X, Y, X + W, Y + H); g.addColorStop(0, 'rgba(160,180,200,0.35)'); g.addColorStop(0.5, 'rgba(60,70,80,0.0)'); g.addColorStop(1, 'rgba(120,140,160,0.25)'); x.fillStyle = g; x.fillRect(X, Y, W, H);
    for (let i = 0; i < 60; i++) R(`rgba(${r() < 0.5 ? '200,210,220' : '20,25,30'},${r() * 0.15})`, X + r() * W, Y + r() * H, 6, 5);
    x.fillStyle = 'rgba(210,210,200,0.55)';
    const lw = W / lights;
    for (let l = 0; l < lights; l++) { for (let k = 1; k < 3; k++) x.fillRect(X + l * lw + k * lw / 3 - 0.5, Y, 1, H); for (let yy = Y + 8; yy < Y + H; yy += 10) x.fillRect(X + l * lw, yy, lw, 1); }
    x.fillStyle = stone; for (let l = 1; l < lights; l++) x.fillRect(X + l * lw - 3, Y, 6, H); x.fillRect(X, Y + H * 0.36, W, 5);
    x.strokeStyle = stone; x.lineWidth = 4; x.strokeRect(X + 2, Y + 2, W - 4, H - 4);
  };
  leaded(64, 0, 64, 128, 2); leaded(128, 0, 128, 128, 3);
  // modern 2x2
  R('#36505c', 256, 0, 128, 128);
  { const g = x.createLinearGradient(256, 0, 384, 128); g.addColorStop(0, 'rgba(190,215,225,0.5)'); g.addColorStop(0.6, 'rgba(40,60,70,0.1)'); g.addColorStop(1, 'rgba(150,180,190,0.3)'); x.fillStyle = g; x.fillRect(256, 0, 128, 128); }
  R('#5a5e60', 256, 0, 128, 4); R('#5a5e60', 256, 124, 128, 4); R('#5a5e60', 256, 0, 4, 128); R('#5a5e60', 380, 0, 4, 128); R('#5a5e60', 318, 0, 4, 128); R('#5a5e60', 256, 62, 128, 4);
  // curtain wall: green-tinted with reflections, 4 columns x 8 rows
  R('#3f6266', 384, 0, 128, 256);
  { const g = x.createLinearGradient(384, 0, 512, 256); g.addColorStop(0, 'rgba(200,230,230,0.45)'); g.addColorStop(0.45, 'rgba(60,90,90,0.05)'); g.addColorStop(0.7, 'rgba(170,200,205,0.35)'); g.addColorStop(1, 'rgba(40,60,60,0.1)'); x.fillStyle = g; x.fillRect(384, 0, 128, 256); }
  for (let i = 0; i < 14; i++) R(`rgba(230,190,60,${0.15 + r() * 0.2})`, 390 + r() * 110, 60 + r() * 180, 6, 30); // yellow interior columns / lights seen through
  x.fillStyle = '#7d8486'; for (let i = 0; i <= 4; i++) x.fillRect(384 + i * 32 - 2, 0, 4, 256); for (let j = 0; j <= 8; j++) x.fillRect(384, j * 32 - 2, 128, 3);
  // clerestory band
  R('#506a78', 256, 128, 128, 64);
  { const g = x.createLinearGradient(0, 128, 0, 192); g.addColorStop(0, 'rgba(225,235,245,0.75)'); g.addColorStop(1, 'rgba(70,90,100,0.2)'); x.fillStyle = g; x.fillRect(256, 128, 128, 64); }
  x.fillStyle = '#8a9094'; for (let i = 0; i <= 8; i++) x.fillRect(256 + i * 16 - 1, 128, 3, 64); R('#8a9094', 256, 128, 128, 4); R('#8a9094', 256, 186, 128, 6); R('#8a9094', 256, 158, 128, 2);
  // steel window (wing units): 3 x 4 panes, light frame
  R('#303a44', 256, 192, 128, 64);
  { const g = x.createLinearGradient(256, 192, 384, 256); g.addColorStop(0, 'rgba(180,200,215,0.4)'); g.addColorStop(1, 'rgba(30,40,50,0.0)'); x.fillStyle = g; x.fillRect(256, 192, 128, 64); }
  x.fillStyle = '#ddd6c8'; for (let i = 0; i <= 3; i++) x.fillRect(256 + i * 42 - 2, 192, 4, 64); for (let j = 0; j <= 4; j++) x.fillRect(256, 192 + j * 16 - 1, 128, 3);
  // pointed-arch double door in a stone surround (alpha outside the arch)
  const lancet = (x0, x1, ys, ya, y1) => { const cx = (x0 + x1) / 2; x.beginPath(); x.moveTo(x0, y1); x.lineTo(x0, ys); x.quadraticCurveTo(x0, ya + (ys - ya) * 0.3, cx, ya); x.quadraticCurveTo(x1, ya + (ys - ya) * 0.3, x1, ys); x.lineTo(x1, y1); x.closePath(); };
  lancet(0, 128, 190, 128, 256); x.fillStyle = stone; x.fill();
  lancet(14, 114, 196, 144, 256); x.fillStyle = '#1c1a1a'; x.fill();
  x.save(); lancet(14, 114, 196, 144, 256); x.clip();
  R('#3d4b56', 20, 150, 88, 46); for (let i = 1; i < 6; i++) R('rgba(200,200,190,0.5)', 20 + i * 14.6, 150, 1, 46); // transom glass
  R('#5a3d24', 22, 198, 40, 58); R('#5a3d24', 66, 198, 40, 58); R('#2e3a44', 28, 204, 28, 34); R('#2e3a44', 72, 204, 28, 34); R('#c8b070', 58, 226, 3, 8); R('#c8b070', 67, 226, 3, 8);
  x.restore();
  // round / tudor arch opening (arcade)
  x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 186); x.arc(192, 186, 64, Math.PI, 0); x.lineTo(256, 256); x.closePath(); x.fillStyle = stone; x.fill();
  x.beginPath(); x.moveTo(142, 256); x.lineTo(142, 190); x.arc(192, 190, 50, Math.PI, 0); x.lineTo(242, 256); x.closePath();
  { const g = x.createLinearGradient(0, 140, 0, 256); g.addColorStop(0, '#121214'); g.addColorStop(1, '#3a3430'); x.fillStyle = g; x.fill(); }
  // spandrel panel
  R(stone, 0, 256, 128, 36); R('rgba(0,0,0,0.12)', 8, 262, 112, 22); x.strokeStyle = 'rgba(80,70,60,0.5)'; x.lineWidth = 2;
  for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(22 + i * 28, 273, 7, 0, 7); x.stroke(); }
  // glazed double door
  R('#6a6e70', 128, 256, 64, 128); R('#34505a', 134, 262, 25, 118); R('#34505a', 162, 262, 25, 118);
  { const g = x.createLinearGradient(128, 256, 192, 384); g.addColorStop(0, 'rgba(200,220,230,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(134, 262, 53, 118); }
  R('#c0c4c6', 155, 310, 2, 14); R('#c0c4c6', 164, 310, 2, 14);
  // louvre
  R('#2a2c2e', 196, 256, 60, 60); for (let j = 0; j < 10; j++) R('#5a5c5e', 196, 258 + j * 6, 60, 2);
  // blind tracery band
  R(stone, 256, 256, 256, 36); x.strokeStyle = 'rgba(90,80,70,0.55)'; x.lineWidth = 2;
  for (let i = 0; i < 8; i++) { const cx = 272 + i * 32; lancet(cx - 12, cx + 12, 276, 260, 290); x.stroke(); }
  // stone panel with slits
  R(stone, 0, 292, 64, 64); for (let i = 0; i < 3; i++) R('#2a2a2c', 12 + i * 16, 302, 6, 44);
  return (cache.atlas = mk(THREE, c, false));
}

// ------------------------------------------------------------------ the building
const BRICK = 0x9a8066, BRICK2 = 0x8f765d, STONE = 0xd8ccb4, SLATE = 0x6c7276, PANEL = 0x6d5a4b, METAL = 0xb9bcbc, ROOFC = 0x8d8f8e, FLUE = 0x5e8a78, ORANGE = 0xd88a2a;
// local plan frame: a runs ~east along the north front, b runs ~south down the west front; origin = NW corner
const O = [325.3, 20], TH = 10.05 * Math.PI / 180, CS = Math.cos(TH), SN = Math.sin(TH);
const toW = (a, b) => [O[0] + a * CS - b * SN, O[1] + a * SN + b * CS];
const toL = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * CS + dz * SN, -dx * SN + dz * CS]; };
// heights above the pad
const H_LOW = 3.5, H_WING = 11.7, H_CORE = 14.6, H_CLER = 14.6;
// brick-wall top level (11.7) footprint, local coords; follows the OSM outline except where the low east strip and
// the west porch (3.5) step down. The SE part is the 2012 addition (OSM vertices, world coords converted).
const L0 = [[0, 0], [38.4, 0], [38.4, 14.4], [43.1, 14.5], [43.1, 20.8], [44.4, 20.8], [44.3, 32.4], [47, 32.4], [47, 86.5],
  ...[[352.6, 116.6], [351.9, 118.8], [331.5, 128.1], [339.8, 145.9], [323.1, 153.5], [309.3, 123.9], [307, 124.9], [304, 118.2], [306.4, 117.1], [308.4, 105.4]].map(([x, z]) => toL(x, z)),
  [-7.3, 87], [-7.3, 44], [-9.7, 44], [-9.6, 38.5], [-11.2, 38.4], [-11.2, 29.9], [-9.6, 29.8], [-9.6, 24.2], [0, 24.2]];
// the 1949 core under the slate roofs: north block + west pavilion (walls to 14.6)
const CORE = [[0, 0], [22, 0], [22, 44], [-9.7, 44], [-9.6, 38.5], [-11.2, 38.4], [-11.2, 29.9], [-9.6, 29.8], [-9.6, 24.2], [0, 24.2]];
// clerestory (15 m level), set back from the brick fronts
const CLER = [[22, 1.5], [42.6, 1.5], [42.6, 86], [-5.7, 86], [-5.7, 44], [22, 44]];

export default {
  name: 'Husky Union Building',
  replaces: [HUB_ID],
  build(ctx) {
    const { THREE, group, makeLit, building, ground } = ctx;
    const b = building(HUB_ID); if (!b) throw new Error('HUB footprint missing');
    const P = b.y;
    // OSM outline, with a vertex added on the north front where the core (14.6) meets the 11.7 wing
    const ring = b.ring.map((p) => [p[0], p[1]]);
    // split points: north front where the 14.6 core meets the 11.7 wing; the porch's south side where the porch (3.5)
    // meets the 11.7 front; the wing's west wall where the porch starts
    splitRing(ring, toW(22, 0)); splitRing(ring, toW(-7.3, 87));
    const l0 = L0.map(([a, bb]) => toW(a, bb)); splitRing(l0, toW(-7.3, 79.8));
    const core = CORE.map(([a, bb]) => toW(a, bb)), cler = CLER.map(([a, bb]) => toW(a, bb));
    const brick = Kit(THREE), stone = Kit(THREE), roof = Kit(THREE), plain = Kit(THREE), det = Kit(THREE), glass = GlassKit(THREE);
    brick.uvs = 1 / 2.4; stone.uvs = 1 / 2.0; roof.uvs = 1 / 1.6;
    const rnd = (() => { let s = 1234567; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; })();
    const lit = () => (rnd() < 0.6 ? 0.14 + rnd() * 0.26 : 0.02);
    const zoneOf = (x, z) => {
      const [a, bb] = toL(x, z);
      if (bb > 86.8 && !(a < -1 && bb < 99.5)) return a < 3 && bb < 108 ? 'wing' : 'mod'; // 2012 south addition (its NW brick corner stays brick)
      if (a < 22.01 && bb < 44.01) return 'core';
      return 'wing';
    };
    const onRing = (m, rg, tol = 0.35) => { for (let i = 0; i < rg.length; i++) { const p = rg[i], q = rg[(i + 1) % rg.length]; const dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz; const t = Math.max(0, Math.min(1, ((m[0] - p[0]) * dx + (m[1] - p[1]) * dz) / L2)); if (Math.hypot(p[0] + dx * t - m[0], p[1] + dz * t - m[1]) < tol) return true; } return false; };

    // ---------------- facade dressing for one wall run (frame already set, u 0..L, +w out)
    // y0/y1: absolute wall bottom/top; g(u): ground at u
    const dress = (zone, ef, y0, y1, g) => {
      const L = ef.L;
      if (zone === 'core') {
        if (ef.L > 7 && ef.L < 9 && ef.nx * -CS + ef.nz * -SN > 0.95 && y1 > P + 14) { const [a] = toL(...ef.at(1)); if (a < -11) return; } // central projection: doors + oriel instead
        // 1949: stone surrounds, leaded casements, 4 storeys, stone belt courses
        const rows = [[P + 2.0, P + 4.0], [P + 5.7, P + 8.0], [P + 9.0, P + 11.0], [P + 12.0, P + 13.8]].filter((r) => r[1] < y1 - 0.4);
        for (const u of bays(L, 3.6, 0.9)) for (const [s0, s1] of rows) {
          if (s0 < g(u) + 0.5) continue;
          det.card(u - 0.85, u + 0.85, s0 - 0.25, s1 + 0.2, 0.05, WR.stone);
          glass.lit(lit(), () => glass.card(u - 0.68, u + 0.68, s0, s1, 0.07, WR.lead));
        }
      } else if (zone === 'wing') {
        // three storeys: ground windows, then a two-storey unit (window / cast-stone spandrel / window) per bay
        for (const u of bays(L, 3.4, 0.8)) {
          if (y1 > P + 9) {
            const gs = Math.max(P + 1.6, g(u) + 0.6);
            if (gs < P + 3.2) { det.card(u - 1.05, u + 1.05, gs - 0.2, P + 4.0, 0.05, WR.stone); glass.lit(lit(), () => glass.card(u - 0.92, u + 0.92, gs, P + 3.85, 0.07, WR.panes)); }
            if (g(u) + 0.5 < P + 5.2) {
              det.card(u - 1.05, u + 1.05, P + 5.0, P + 11.0, 0.05, WR.stone);
              glass.lit(lit(), () => glass.card(u - 0.92, u + 0.92, P + 5.2, P + 7.5, 0.07, WR.panes));
              det.card(u - 0.92, u + 0.92, P + 7.5, P + 8.4, 0.08, WR.spandrel);
              glass.lit(lit(), () => glass.card(u - 0.92, u + 0.92, P + 8.4, P + 10.8, 0.07, WR.panes));
            }
          }
          // lower level where the ground drops away (east and south sides)
          const lg = g(u);
          if (y1 < P + 6) { const s0 = Math.max(lg + 0.6, P - 1.6); if (s0 < P + 1.6) { det.card(u - 1.0, u + 1.0, s0 - 0.15, P + 2.6, 0.05, WR.stone); glass.lit(lit(), () => glass.card(u - 0.88, u + 0.88, s0, P + 2.45, 0.07, WR.panes)); } }
          else if (lg < P - 1.6) { det.card(u - 1.0, u + 1.0, lg + 0.5, P + 0.6, 0.05, WR.stone); glass.lit(lit(), () => glass.card(u - 0.88, u + 0.88, lg + 0.65, P + 0.45, 0.07, WR.panes)); }
        }
      } else if (zone === 'mod') {
        // 2012: vertical panel joints, big curtain walls
        plain.color(0x4d4038);
        for (let u = 4.5; u < L - 1; u += 4.5) plain.box(u - 0.06, u + 0.06, y0 + 0.6, y1 - 0.3, 0, 0.05, { skip: 'k' });
        if (L > 15) {
          const n = L > 28 ? 2 : 1, w = L > 28 ? 10.5 : Math.min(11, L - 5), gap = (L - n * w) / (n + 1);
          for (let i = 0; i < n; i++) {
            const u0 = gap + i * (w + gap), u1 = u0 + w, gb = Math.min(g(u0), g(u1));
            glass.lit(0.4, () => glass.card(u0, u1, gb + 0.05, Math.min(y1 - 2.2, gb + 9.5), 0.08, WR.curtain));
            plain.color(0x9aa0a2); plain.box(u0 - 0.2, u1 + 0.2, gb + 3.6, gb + 3.75, 0.08, 1.6); // canopy fin
            const um = (u0 + u1) / 2; det.card(um - 0.9, um + 0.9, g(um), g(um) + 2.5, 0.1, WR.mdoor);
          }
        } else if (L > 6) {
          for (const u of bays(L, 4.5, 1.2)) for (const lv of [P + 0.9, P + 5.0]) { if (lv < g(u) + 0.4) continue; glass.lit(lit(), () => glass.card(u - 1.4, u + 1.4, lv, lv + 2.6, 0.07, WR.modern)); }
        }
      }
    };
    // stone band along the current frame (proud by d), u from -e..L+e
    const band = (k, L, v0, v1, d, e = d) => k.box(-e, L + e, v0, v1, -0.02, d, { skip: 'k' });

    // ---------------- outline walls (ground -> 3.5 / 11.7 / 14.6)
    const highEdges = [];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3) continue;
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const low = !onRing(m, l0, 0.5);
      if (!low) highEdges.push([p, q]);
      const zone = zoneOf(...m);
      const top = P + (low ? H_LOW : zone === 'core' ? H_CORE : H_WING);
      const gmin = edgeGround(ground, p, q), y0 = gmin - 0.6;
      const k = zone === 'mod' ? plain : brick;
      const ef = edgeFrame(k, ring, p, q, 0);
      k.color(zone === 'mod' ? PANEL : (i % 3 ? BRICK : BRICK2)); wallQ(k, 0, ef.L, y0, top, 0, i * 7.3);
      edgeFrame(det, ring, p, q, 0); edgeFrame(glass, ring, p, q, 0); edgeFrame(stone, ring, p, q, 0); edgeFrame(plain, ring, p, q, 0);
      const g = (u) => { const w = ef.at(u); return ground(w[0], w[1]); };
      if (low) {
        // the low parts: west porch = glazed vestibule (inferred), east strip = brick with tall windows
        const [a] = toL(...m);
        if (a < -7.5) {
          stone.color(STONE); band(stone, ef.L, top - 0.45, top, 0.18);
          for (const u of bays(ef.L, 2.4, 0.4)) glass.lit(0.35, () => glass.card(u - 1.05, u + 1.05, g(u) + 0.05, top - 0.5, 0.06, WR.modern));
        } else {
          stone.color(STONE); band(stone, ef.L, top - 0.4, top, 0.15);
          dress('wing', ef, y0, top, g);
        }
        continue;
      }
      // stone base course, belt course and coping
      if (zone !== 'mod') {
        stone.color(STONE);
        band(stone, ef.L, gmin - 0.3, gmin + 0.75, 0.08);
        band(stone, ef.L, P + 4.6, P + 4.95, 0.12);
        band(stone, ef.L, top - 0.35, top + 0.25, 0.16);
        if (zone === 'core') band(stone, ef.L, P + 11.4, P + 11.65, 0.1);
      } else { plain.color(0x8c8f90); band(plain, ef.L, top - 0.1, top + 0.3, 0.12); }
      dress(zone, ef, y0, top, g);
    }
    // ---------------- step-back walls of the 11.7 level over the low strip / porch (3.5 -> 11.7)
    for (let i = 0; i < l0.length; i++) {
      const p = l0[i], q = l0[(i + 1) % l0.length];
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      // on a full-height outline edge: the outline wall already covers it
      if (highEdges.some((e) => onRing(m, e, 0.5))) continue;
      const zone = zoneOf(...m), k = zone === 'mod' ? plain : brick;
      const ef = edgeFrame(k, l0, p, q, 0); if (ef.L < 0.3) continue;
      k.color(zone === 'mod' ? PANEL : BRICK); wallQ(k, 0, ef.L, P + H_LOW - 0.1, P + H_WING, 0, i * 5.1);
      edgeFrame(det, l0, p, q, 0); edgeFrame(glass, l0, p, q, 0); edgeFrame(stone, l0, p, q, 0); edgeFrame(plain, l0, p, q, 0);
      stone.color(STONE); band(stone, ef.L, P + H_WING - 0.35, P + H_WING + 0.25, 0.16); band(stone, ef.L, P + 4.6, P + 4.95, 0.12);
      dress(zone, ef, P + H_LOW, P + H_WING, () => P + H_LOW);
    }
    // ---------------- core walls above the wing's 11.7 where they stand free (pavilion south flank)
    // (between the outline's pavilion corner at a -7.3 and the clerestory's west face at a -5.7, south side b = 44)
    brick.frame(O[0], 0, O[1], CS, SN); brick.color(BRICK); wallQ(brick, -7.4, -5.6, P + H_WING - 0.2, P + H_CORE, 44);
    stone.frame(O[0], 0, O[1], CS, SN); stone.color(STONE); stone.box(-7.4, -5.6, P + H_CORE - 0.35, P + H_CORE + 0.25, 43.9, 44.16, { skip: 'k' });

    // ---------------- flat roofs
    const cap = (k, rg, y, col) => {
      k.frame(0, 0, 0, 1, 0); k.color(col);
      const tris = THREE.ShapeUtils.triangulateShape(rg.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of tris) {
        const A = [rg[i0][0], y, rg[i0][1]], B = [rg[i1][0], y, rg[i1][1]], C = [rg[i2][0], y, rg[i2][1]];
        const cr = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]);
        if (cr < 0) k.tri(A, B, C); else k.tri(A, C, B);
      }
    };
    cap(plain, ring, P + H_LOW, ROOFC);
    cap(plain, l0, P + H_WING + 0.02, ROOFC);

    // ---------------- 2012 clerestory: recessed glass band, thin overhanging roof slab with a light metal fascia
    for (let i = 0; i < cler.length; i++) {
      const p = cler[i], q = cler[(i + 1) % cler.length], [a, bb] = toL((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      if ((Math.abs(a - 22) < 0.1 && bb < 44) || (Math.abs(bb - 44) < 0.1 && a < 22)) continue; // against the core
      const ef = edgeFrame(glass, cler, p, q, 0); edgeFrame(plain, cler, p, q, 0);
      const n = Math.max(1, Math.round(ef.L / 6));
      for (let j = 0; j < n; j++) glass.lit(0.1, () => glass.card(ef.L * j / n, ef.L * (j + 1) / n, P + H_WING, P + H_CLER - 0.05, 0, WR.clere));
      plain.color(METAL); plain.box(-0.7, ef.L + 0.7, P + H_CLER - 0.05, P + H_CLER + 0.35, -0.05, 0.7, { skip: 'k' });
      plain.color(0x9a9d9e); plain.quad([-0.7, P + H_CLER - 0.05, 0.7], [ef.L + 0.7, P + H_CLER - 0.05, 0.7], [ef.L + 0.7, P + H_CLER - 0.05, 0], [-0.7, P + H_CLER - 0.05, 0]);
    }
    cap(plain, cler, P + H_CLER + 0.3, 0xa4a6a6);
    // rooftop units (photo 01: pale boxes on the clerestory roof)
    plain.frame(O[0], 0, O[1], CS, SN); plain.color(0xc9cbcb);
    for (const [a, bb, w, d, h] of [[30, 20, 6, 4, 1.8], [12, 62, 8, 5, 2.2], [32, 68, 5, 5, 1.6], [36, 40, 4, 3, 1.4]]) plain.box(a - w / 2, a + w / 2, P + H_CLER + 0.3, P + H_CLER + 0.3 + h, bb - d / 2, bb + d / 2);

    // ---------------- the 1949 core roofs (slate): hip over the north block, low hip over the pavilion, wall gable
    roof.frame(O[0], 0, O[1], CS, SN); roof.color(SLATE);
    const E = P + H_CORE + 0.2;
    roof.hip(-0.4, 22.4, -0.4, 44.4, E, 6.6);
    roof.hip(-10.0, 4, 23.8, 44.4, E, 4.6);
    // wall gable on the central projection (stone-coped brick triangle) + its short roof running back into the hip
    brick.frame(O[0], 0, O[1], CS, SN); stone.frame(O[0], 0, O[1], CS, SN); det.frame(O[0], 0, O[1], CS, SN); glass.frame(O[0], 0, O[1], CS, SN);
    {
      const b0 = 29.9, b1 = 38.4, bm = (b0 + b1) / 2, apex = E + 4.3, a0 = -11.2;
      brick.color(BRICK); { const s = brick.uvs; brick.tri([a0, E - 0.3, b0], [a0, E - 0.3, b1], [a0, apex, bm], [b0 * s, (E - 0.3) * s], [b1 * s, (E - 0.3) * s], [bm * s, apex * s]); }
      // stone coping along both rakes (faces west, slightly proud)
      stone.color(STONE); const ac = a0 - 0.12;
      stone.quad([ac, E - 0.35, b0 - 0.15], [ac, apex, bm], [ac, apex + 0.4, bm], [ac, E + 0.05, b0 - 0.15]);
      stone.quad([ac, apex, bm], [ac, E - 0.35, b1 + 0.15], [ac, E + 0.05, b1 + 0.15], [ac, apex + 0.4, bm]);
      roof.color(SLATE); roof.gable(a0, -3, b0 - 0.2, b1 + 0.2, E - 0.3, 4.6, 0.15);
      // small window in the gable (photo: a single light under the apex)
      det.cardNU(a0 - 0.05, bm - 0.5, bm + 0.5, E + 0.7, E + 2.2, WR.stone);
      glass.lit(lit(), () => glass.cardNU(a0 - 0.07, bm - 0.35, bm + 0.35, E + 0.85, E + 2.05, WR.lead));
      // dormer on the pavilion roof, south of the gable (photo 01)
      brick.color(BRICK); brick.box(-7.4, -5.2, E, E + 2.2, 39.0, 40.8);
      det.cardNU(-7.45, 39.3, 40.5, E + 0.4, E + 1.9, WR.stone); glass.lit(lit(), () => glass.cardNU(-7.47, 39.45, 40.35, E + 0.5, E + 1.8, WR.lead));
      roof.color(SLATE); roof.gable(-7.7, -4.6, 38.8, 41.0, E + 2.2, 1.0, 0.1); brick.color(BRICK); brick.tri([-7.4, E + 2.2, 39.0], [-7.4, E + 2.2, 40.8], [-7.4, E + 3.2, 39.9], [0, 0], [0.75, 0], [0.37, 0.4]);
    }
    // ---------------- pavilion front: cast-stone ground storey with two pointed-arch doors, two-storey stone oriel
    {
      const a0 = -11.2, gD = ground(...toW(a0 - 1, 34.15)); // door sill = plaza level in front of the doors
      stone.color(STONE); stone.box(a0 - 0.18, a0 + 0.1, gD - 0.6, P + 5.0, 30.1, 38.2);
      for (const bc of [33.0, 35.3]) det.cardNU(a0 - 0.2, bc - 1.15, bc + 1.15, gD, gD + 3.6, WR.gdoor);
      // oriel: 1 m deep, 5.9 wide, corbelled out above the doors, flat stone top with a low parapet
      const o0 = 31.2, o1 = 37.1, ob = P + 5.4, ot = P + 11.4, d = 1.0;
      stone.box(a0 - d, a0, ob, ot, o0, o1, { skip: 'r' });
      stone.quad([a0, ob - 0.9, o0 + 0.4], [a0, ob - 0.9, o1 - 0.4], [a0 - d, ob, o1], [a0 - d, ob, o0]); // corbel
      stone.box(a0 - d - 0.12, a0, ot, ot + 0.5, o0 - 0.12, o1 + 0.12);
      for (const [s0, s1] of [[ob + 0.5, ob + 2.6], [ob + 3.5, ob + 5.6]]) {
        for (let j = 0; j < 4; j++) { const c0 = o0 + 0.35 + j * 1.3; glass.lit(lit(), () => glass.cardNU(a0 - d - 0.03, c0, c0 + 1.1, s0, s1, WR.lead)); }
        glass.lit(lit(), () => { glass.card(a0 - d + 0.15, a0 - 0.15, s0, s1, o1 + 0.03, WR.lead); cardNW(glass, a0 - d + 0.15, a0 - 0.15, s0, s1, o0 - 0.03, WR.lead); });
      }
    }
    // ---------------- glass stair tower + green flue at the south end of the west wing (photo 02; position inferred)
    {
      const a0 = -7.3, a1 = -2.6, b0 = 81.0, b1 = 86.95, top = P + 16.2, base = P + H_LOW;
      plain.frame(O[0], 0, O[1], CS, SN); glass.frame(O[0], 0, O[1], CS, SN);
      plain.color(0x2f3d3a); plain.box(a0, a1, base, top, b0, b1, { skip: '' });
      glass.lit(0.3, () => { glass.cardNU(a0 - 0.04, b0 + 0.2, b1 - 0.2, base + 0.2, top - 0.3, WR.curtain); glass.card(a0 + 0.2, a1 - 0.2, base + 0.2, top - 0.3, b1 + 0.04, WR.curtain); });
      plain.color(FLUE); plain.cyl(-4.9, 84, 0.75, 0.75, top, top + 4.2, 12, true); plain.cyl(-4.9, 84, 0.9, 0.9, top + 4.2, top + 4.6, 12, true);
    }
    // ---------------- SW entrance glass stair tower with the orange canopy (photo: SW entrance), NW end of the SW face
    {
      const pA = [309.3, 123.9], pB = [323.1, 153.5], L = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
      const ef = edgeFrame(plain, ring, pA, pB, 0); edgeFrame(glass, ring, pA, pB, 0);
      const u0 = ef.out ? 0.4 : L - 6.4, u1 = u0 + 6.0, g0 = Math.min(...[u0, u1].map((u) => ground(...ef.at(u))));
      plain.color(0x2c3a3c); plain.box(u0, u1, g0 - 0.3, P + H_WING + 1.6, 0, 3.2);
      glass.lit(0.35, () => { glass.card(u0 + 0.1, u1 - 0.1, g0, P + H_WING + 1.4, 3.24, WR.curtain); });
      glass.lit(0.35, () => { glass.cardNU(u0 - 0.04, 0.1, 3.1, g0, P + H_WING + 1.4, WR.curtain); glass.cardU(u1 + 0.04, 0.1, 3.1, g0, P + H_WING + 1.4, WR.curtain); });
      // orange canopy on posts, reaching out on the NW side of the tower
      const [c0, c1] = ef.out ? [u0 - 4.5, u0 + 1.0] : [u1 - 1.0, u1 + 4.5], gc = ground(...ef.at((c0 + c1) / 2));
      plain.color(ORANGE); plain.box(c0, c1, gc + 3.0, gc + 3.25, 3.2, 6.8);
      plain.color(0x7f8486); for (const u of [c0 + 0.3, c1 - 0.3]) { const gp = ground(...ef.at(u)); plain.box(u - 0.08, u + 0.08, gp - 0.3, gc + 3.0, 6.4, 6.56); }
      edgeFrame(det, ring, pA, pB, 0); const ud = (u0 + u1) / 2, gd = ground(...ef.at(ud)); det.card(ud - 1.0, ud + 1.0, gd, gd + 2.6, 3.28, WR.mdoor);
    }
    // ---------------- north entrance on Stevens Way (inferred) and east entrance in the low strip (inferred)
    for (const [ea, eb] of [[30.5, 0], [57.55, 56]]) {
      const [x, z] = toW(ea, eb);
      let bi = 0, bd = 1e9;
      for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dz = q[1] - p[1]; const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))); const d = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); if (d < bd) { bd = d; bi = i; } }
      const p = ring[bi], q = ring[(bi + 1) % ring.length];
      const ef = edgeFrame(det, ring, p, q, 0); edgeFrame(plain, ring, p, q, 0);
      const u = ef.uOf(x, z), gE = ground(x + ef.nx * 1.5, z + ef.nz * 1.5);
      det.card(u - 1.4, u + 1.4, gE, gE + 2.7, 0.12, WR.mdoor);
      plain.color(METAL); plain.box(u - 2.6, u + 2.6, gE + 3.0, gE + 3.3, 0, 2.2);
    }

    const brickMat = makeLit({ map: tapestryTex(THREE), vcol: true, gradient: { bottom: 0xddd6cc, top: 0xffffff, y: [P - 4, P + 8] } });
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true });
    const plainMat = makeLit({ vcol: true });
    const atlas = hubAtlas(THREE);
    const detMat = makeLit({ map: atlas, vcol: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const glassMat = makeLit({ map: atlas, vcol: true, emit: true });
    const parts = [[brick, brickMat], [stone, stoneMat], [roof, roofMat], [plain, plainMat], [det, detMat], [glass, glassMat]];
    let tris = 0;
    for (const [k, mat] of parts) {
      if (!k.count()) continue;
      const m = new THREE.Mesh(k.geo(), mat); m.matrixAutoUpdate = false; m.updateMatrix();
      if (k === det || k === glass) m.userData.noCollide = true;
      group.add(m); tris += k.count();
    }
    return { tris, calls: parts.length };
  },
};
