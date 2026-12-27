// Gerberding Hall (Bebb & Gould / Bebb & Jones, 1949; the old Administration Building) on the south side of Red Square.
// Photos used (labs/ref/gerberding/): Commons "UW Administration Building from Odegaard Library in 1984" (the whole
// Red Square face: 8 bays of tall mullioned windows over round-headed ground-floor windows, a raised terrace with a low
// wall and two flights of steps, the steep slate roof with a row of small louvred dormers, parapeted gable ends, the
// lower flat-roofed west wing, copper pyramid caps on two stair turrets behind the ridge), "U of Washington Admin
// Building 01" and "Gerberding Hall, University of Washington, Seattle, Washington" (the NE bell tower: clasping corner
// buttresses, two tall louvred lancets per face, a crown of blind lancets, crenellations and tall corner pinnacles; the
// east gable with a statue on its apex; the octagonal copper-capped SE turret), "Gerberding Hall.jpg" (tower crown),
// "U of Washington Admin Building entrance 01" (pointed-arch porch with a stepped head and a statue),
// "MK03244 ... Drumheller Fountain", "MK03255 University of Washington" (east end from Rainier Vista: tower, copper
// turret, and the lower wing stepping down the slope).
// Footprint: OSM outline w1491155050 and its parts. All five parts are Gerberding (none touch Suzzallo r2955450,
// whose SW corner is 25 m east of the tower, nor Allen Library): w1491155063 main block, w1491155060 tower,
// w1491155058 west wing, w1491155062 the lower wing south-east of the tower (turned to the Rainier Vista axis).
// Heights from world.json (lidar): ridge ~15.1 m, tower top ~24.3 m, west wing 11.6 m, SE wing 6.4 m (absolute).
// Inferred: the south and SE-wing facades (no photos: plain mullioned windows on the bay rhythm), the porch on the
// Red Square face (photo of the porch doesn't show which face it's on), exact dormer count, tower lower windows.
//
// This file also exports the facade atlas shared with allenlib.js (Allen Library).
import { Kit, capRing, ashlarTex, slateTex } from './suzzallo.js';

// ---------------------------------------------------------------- facade atlas (512 x 512, alpha-tested)
const AW = 512, AH = 512;
const apx = (x0, y0, x1, y1) => [x0 / AW, 1 - y1 / AH, x1 / AW, 1 - y0 / AH];
export const FA = {
  // Gerberding
  gwin: apx(0, 0, 64, 192), garch: apx(64, 0, 128, 128), gdoor: apx(128, 0, 192, 128), glouv: apx(192, 0, 224, 192),
  glanc: apx(224, 0, 256, 192), gspec: apx(256, 0, 320, 256), gdorm: apx(320, 0, 352, 32), gblind: apx(352, 0, 368, 64),
  gsmall: apx(368, 0, 400, 48), grect: apx(400, 0, 464, 64),
  // Allen Library
  abay: apx(0, 256, 64, 320), aocul: apx(64, 256, 128, 320), adark: apx(128, 256, 192, 384), aslot: apx(192, 256, 208, 384),
  abalc: apx(208, 256, 272, 320), awin: apx(272, 256, 336, 320), abase: apx(336, 256, 400, 320),
};
let atlasCache = null;
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function facadeAtlas(THREE) {
  if (atlasCache) return atlasCache;
  const c = document.createElement('canvas'); c.width = AW; c.height = AH;
  const x = c.getContext('2d'), r = prng(77);
  x.clearRect(0, 0, AW, AH);
  const STONE = '#e6e0d4', STONE2 = '#d2cbbd', BAR = '#4e555c';
  // glass with a sky reflection, pane-to-pane variation
  const glass = (x0, y0, x1, y1, base = [40, 50, 60], pane = 8) => {
    for (let yy = y0; yy < y1; yy += pane) for (let xx = x0; xx < x1; xx += pane) {
      const k = 0.8 + r() * 0.4; x.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
      x.fillRect(xx, yy, Math.min(pane, x1 - xx), Math.min(pane, y1 - yy));
    }
    const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(190,205,220,0.32)'); g.addColorStop(0.5, 'rgba(120,140,160,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(x0, y0, x1 - x0, y1 - y0);
  };
  const bars = (x0, y0, x1, y1, nx, ny, col = BAR, w = 1) => {
    x.fillStyle = col;
    for (let i = 1; i < nx; i++) x.fillRect(Math.round(x0 + (x1 - x0) * i / nx - w / 2), y0, w, y1 - y0);
    for (let j = 1; j < ny; j++) x.fillRect(x0, Math.round(y0 + (y1 - y0) * j / ny - w / 2), x1 - x0, w);
  };
  // 4-centred (Tudor) arch path: springing at ys, apex at ya
  const tudor = (x0, x1, ys, ya, y1) => { const cx = (x0 + x1) / 2; x.beginPath(); x.moveTo(x0, y1); x.lineTo(x0, ys); x.quadraticCurveTo(x0, ya, cx, ya); x.quadraticCurveTo(x1, ya, x1, ys); x.lineTo(x1, y1); x.closePath(); };
  const lancet = (x0, x1, ys, ya, y1) => { const cx = (x0 + x1) / 2; x.beginPath(); x.moveTo(x0, y1); x.lineTo(x0, ys); x.quadraticCurveTo(x0, ya + (ys - ya) * 0.3, cx, ya); x.quadraticCurveTo(x1, ya + (ys - ya) * 0.3, x1, ys); x.lineTo(x1, y1); x.closePath(); };

  // --- gwin: tall 3-light window, stone mullions and 4 transoms, steel glazing bars
  x.fillStyle = STONE; x.fillRect(0, 0, 64, 192);
  glass(5, 5, 59, 187);
  bars(5, 5, 59, 187, 6, 15);
  x.fillStyle = STONE; for (let i = 1; i < 3; i++) x.fillRect(5 + 18 * i - 2, 5, 4, 182); for (let j = 1; j < 5; j++) x.fillRect(5, 5 + Math.round(182 * j / 5) - 2, 54, 4);
  // --- garch: round-headed ground-floor window, 3 lights
  tudor(65, 127, 40, 2, 127); x.fillStyle = STONE; x.fill();
  x.save(); tudor(70, 122, 42, 8, 123); x.clip(); glass(70, 8, 122, 123); bars(70, 8, 122, 123, 6, 10); x.restore();
  x.fillStyle = STONE; x.fillRect(86, 20, 3, 103); x.fillRect(104, 20, 3, 103); x.fillRect(70, 60, 52, 3);
  // --- gdoor: pointed-arch doorway with white panelled double doors under a dark transom
  lancet(129, 191, 46, 1, 128); x.fillStyle = STONE; x.fill();
  x.save(); lancet(138, 182, 50, 12, 128); x.clip();
  { const g = x.createLinearGradient(0, 12, 0, 128); g.addColorStop(0, '#16181c'); g.addColorStop(1, '#2a2826'); x.fillStyle = g; x.fillRect(138, 12, 44, 116); }
  x.fillStyle = '#e9e8e2'; x.fillRect(141, 62, 38, 66);
  x.fillStyle = '#23272c'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) x.fillRect(144 + i * 9, 66 + j * 15, 6, 11);
  x.fillStyle = '#9a9a94'; x.fillRect(159, 62, 2, 66); x.restore();
  x.strokeStyle = STONE2; x.lineWidth = 2; lancet(133, 187, 48, 6, 128); x.stroke();
  // --- glouv: louvred lancet (tower belfry, gable vents)
  lancet(193, 223, 40, 1, 191); x.fillStyle = STONE; x.fill();
  x.save(); lancet(197, 219, 42, 6, 188); x.clip(); x.fillStyle = '#25282b'; x.fillRect(197, 6, 22, 182);
  for (let yy = 30; yy < 188; yy += 6) { x.fillStyle = '#6b6f70'; x.fillRect(197, yy, 22, 3); }
  x.restore();
  // --- glanc: glazed lancet with leaded panes
  lancet(225, 255, 40, 1, 191); x.fillStyle = STONE; x.fill();
  x.save(); lancet(229, 251, 42, 6, 188); x.clip(); glass(229, 6, 251, 188, [44, 52, 62], 5); bars(229, 6, 251, 188, 3, 24, '#5a5f66'); x.restore();
  // --- gspec: tall pointed-head window of the centre bay
  tudor(257, 319, 50, 2, 255); x.fillStyle = STONE; x.fill();
  x.save(); tudor(262, 314, 53, 9, 251); x.clip(); glass(262, 9, 314, 251); bars(262, 9, 314, 251, 6, 20); x.restore();
  x.fillStyle = STONE; x.fillRect(277, 20, 4, 231); x.fillRect(295, 20, 4, 231); for (let j = 1; j < 6; j++) x.fillRect(262, 9 + 40 * j, 52, 4);
  // --- gdorm: small louvred dormer face
  x.fillStyle = STONE; x.fillRect(320, 0, 32, 32); x.fillStyle = '#2a2d30'; x.fillRect(324, 4, 24, 26);
  for (let yy = 6; yy < 30; yy += 4) { x.fillStyle = '#707475'; x.fillRect(324, yy, 24, 2); }
  // --- gblind: blind lancet (shadowed recess in the stone)
  lancet(352, 368, 14, 1, 64); x.fillStyle = STONE; x.fill();
  lancet(355, 365, 16, 5, 62); x.fillStyle = '#8f897c'; x.fill();
  // --- gsmall: small 2-light window (tower shaft)
  x.fillStyle = STONE; x.fillRect(368, 0, 32, 48); glass(372, 4, 396, 44); bars(372, 4, 396, 44, 4, 6); x.fillStyle = STONE; x.fillRect(382, 4, 4, 40);
  // --- grect: plain rectangular 3-light window (secondary facades)
  x.fillStyle = STONE; x.fillRect(400, 0, 64, 64); glass(405, 5, 459, 59); bars(405, 5, 459, 59, 6, 6); x.fillStyle = STONE; x.fillRect(421, 5, 4, 54); x.fillRect(439, 5, 4, 54); x.fillRect(405, 30, 54, 3);

  // ===== Allen Library (cast stone '#d9d2c2', teal-green glass, grey zig-zag spandrels)
  const CST = '#ddd6c6', SPAN = '#8c9296', TEAL = [52, 84, 84];
  // --- abay: one storey of a window column: glass over a zig-zag cast-stone spandrel
  x.fillStyle = CST; x.fillRect(0, 256, 64, 64);
  glass(3, 258, 61, 302, TEAL, 6); bars(3, 258, 61, 302, 2, 3, '#c9c6bd', 2);
  x.fillStyle = SPAN; x.fillRect(3, 302, 58, 16);
  x.fillStyle = '#b9bdbe'; x.beginPath(); for (let i = 0; i <= 6; i++) { const xx = 3 + i * 58 / 6; x.lineTo(xx, i % 2 ? 304 : 316); } x.lineTo(61, 318); x.lineTo(3, 318); x.closePath(); x.fill();
  x.fillStyle = '#7a8084'; x.beginPath(); for (let i = 0; i <= 6; i++) { const xx = 3 + i * 58 / 6; x.lineTo(xx, i % 2 ? 316 : 308); } x.lineTo(61, 318); x.lineTo(3, 318); x.closePath(); x.fill();
  // --- aocul: oculus (round window) with a cast-stone ring and cross mullions
  x.beginPath(); x.arc(96, 288, 31, 0, 7); x.fillStyle = CST; x.fill();
  x.save(); x.beginPath(); x.arc(96, 288, 25, 0, 7); x.clip(); glass(71, 263, 121, 313, TEAL, 5); x.fillStyle = CST; x.fillRect(94, 263, 4, 50); x.fillRect(71, 286, 50, 4); x.restore();
  // --- adark: deep passage (breezeway) with the bright far end
  { const g = x.createLinearGradient(0, 256, 0, 384); g.addColorStop(0, '#121315'); g.addColorStop(1, '#3a3632'); x.fillStyle = g; x.fillRect(128, 256, 64, 128); }
  x.fillStyle = '#8f9a92'; x.fillRect(150, 318, 20, 58); x.fillStyle = '#b8beb4'; x.fillRect(153, 330, 14, 40);
  x.fillStyle = '#5c4b40'; x.fillRect(128, 372, 64, 12);
  // --- aslot: tall slot window with cast-stone diamond insets
  x.fillStyle = CST; x.fillRect(192, 256, 16, 128); glass(195, 258, 205, 382, TEAL, 4);
  for (let yy = 270; yy < 384; yy += 30) { x.fillStyle = CST; x.beginPath(); x.moveTo(200, yy - 5); x.lineTo(205, yy); x.lineTo(200, yy + 5); x.lineTo(195, yy); x.closePath(); x.fill(); }
  // --- abalc: square window over a balcony slab
  x.fillStyle = CST; x.fillRect(208, 256, 64, 64); glass(212, 260, 268, 306, TEAL, 7); x.fillStyle = CST; x.fillRect(238, 260, 4, 46); x.fillRect(212, 282, 56, 3);
  x.fillStyle = '#c8c1b1'; x.fillRect(208, 306, 64, 14);
  // --- awin: plain storey window (no spandrel)
  x.fillStyle = CST; x.fillRect(272, 256, 64, 64); glass(275, 258, 333, 318, TEAL, 6); bars(275, 258, 333, 318, 2, 2, '#c9c6bd', 2);
  // --- abase: glazed ground-floor window with a low cast-stone sill
  x.fillStyle = CST; x.fillRect(336, 256, 64, 64); glass(339, 258, 397, 310, [46, 60, 62], 6); bars(339, 258, 397, 310, 2, 1, '#9a9890', 2); x.fillStyle = '#c4bdad'; x.fillRect(336, 310, 64, 10);

  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return (atlasCache = t);
}

// per-vertex night glow for window cards: record [triStart, triEnd, value] while building, then attach aEmit
export function emitTracker(THREE, k) {
  const spans = [];
  return {
    win(v, fn) { const a = k.count(); fn(); spans.push([a, k.count(), v]); },
    geo() {
      const g = k.geo(), n = g.attributes.position.count, e = new Float32Array(n);
      for (const [a, b, v] of spans) e.fill(v, a * 3, b * 3);
      g.setAttribute('aEmit', new THREE.Float32BufferAttribute(e, 1));
      return g;
    },
  };
}

// point in polygon ([[x,z],...])
export function pip(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; }
  return c;
}
// oriented quad / triangle: flips the winding so the face normal points along local direction n (FrontSide materials)
export function oq(k, a, b, c, d, n) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) { if (d) k.quad(d, c, b, a); else k.tri(c, b, a); } else if (d) k.quad(a, b, c, d); else k.tri(a, b, c);
}
export const ot = (k, a, b, c, n) => oq(k, a, b, c, null, n);
// steep sloped trim (gable copings): oriented like oq but shaded with a flatter normal n (|n.y| < 0.6) so the night
// lamp-pool light map, which lights every up-facing surface, doesn't paint gable edges like lit ground
export function cq(k, a, b, c, d, n) {
  const l = Math.hypot(n[0], n[1], n[2]), nn = [n[0] / l, n[1] / l, n[2] / l], N = [nn, nn, nn], z = [0, 0];
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) { k.tri(d, c, b, z, z, z, N); k.tri(d, b, a, z, z, z, N); } else { k.tri(a, b, c, z, z, z, N); k.tri(a, c, d, z, z, z, N); }
}
// frame kit k on the wall a->b (world x,z) so that +w points away from `inside` (a point/poly test); returns the length.
export function faceFrame(k, a, b, isInside) {
  let p = a, q = b; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const wx = -dz / L, wz = dx / L, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  if (isInside(mx + wx * 0.3, mz + wz * 0.3)) { p = b; q = a; }
  k.frame(p[0], 0, p[1], q[0] - p[0], q[1] - p[1]);
  return { L, p, q };
}

// ---------------------------------------------------------------- Gerberding
const STONE = 0xe0cdae, STONE_D = 0xc6b497, STONE_L = 0xe9dbc3, SLATE = 0x69716f, COPPER = 0x6a9d89, LEAD = 0x50585a;

export default {
  name: 'Gerberding Hall',
  replaces: ['w1491155050'],
  build(ctx) {
    const { THREE, group, makeLit, ground, building } = ctx;
    const b = building('w1491155050');
    if (!b) throw new Error('Gerberding footprint missing');
    // facade frame: origin at the NE corner of the Red Square face, u runs west along it, +w points out (north)
    const near = (x, z) => { let best = null, d = 1e9; for (const p of b.ring) { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; best = p; } } if (d > 1.5) throw new Error(`gerberding: outline vertex near ${x},${z} not found`); return best; };
    const A = near(33.6, 68.7), B = near(-12, 60.7);
    const FL = Math.hypot(B[0] - A[0], B[1] - A[1]), tx = (B[0] - A[0]) / FL, tz = (B[1] - A[1]) / FL;
    const P = (u, w) => [A[0] + tx * u - tz * w, A[1] + tz * u + tx * w];
    const g = (u, w) => ground(...P(u, w));

    // levels (absolute y): Red Square in front, the terrace, eaves, ridge, tower (lidar: ridge ~15.1, tower ~24.3)
    let gf = 0; for (let i = 0; i <= 10; i++) gf += g(FL * i / 10, 4); gf /= 11;
    const FRONT = gf + 0.1, T = FRONT + 0.9;            // paving level / terrace + ground floor
    const EAVE = T + 9.9, PAR = EAVE + 0.65, RIDGE = 15.4; // wall head, parapet top, ridge
    const TT = 21.2;                                      // tower shaft top (crown and pinnacles above, to ~24.5)
    const yB = Math.min(g(-6, 0), g(46, -14), g(-3, -15), g(53, -13), g(20, -15)) - 0.6;
    const WD = 14.6, U0 = -3.3, U1 = 46.6;               // main block depth and east / west gable walls

    const stone = Kit(THREE), roof = Kit(THREE), det = Kit(THREE);
    stone.uvs = 1 / 2.4; roof.uvs = 1 / 1.3;
    const em = emitTracker(THREE, det), rnd = prng(4242);
    const lit = () => (rnd() < 0.5 ? 0.14 + rnd() * 0.16 : 0.0);
    const F = (k) => k.frame(A[0], 0, A[1], tx, tz);
    F(stone); F(roof); F(det);
    const win = (fn) => em.win(lit(), fn);
    // card on the plane u = const facing -u (east) / +u (west)
    const cardE = (u, w0, w1, v0, v1, r) => det.cardNU(u, w0, w1, v0, v1, r);
    const cardW = (u, w0, w1, v0, v1, r) => det.cardU(u, w0, w1, v0, v1, r);
    const cardS = (w, u0, u1, v0, v1, r) => det.quad([u1, v0, w], [u0, v0, w], [u0, v1, w], [u1, v1, w], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]);
    const pin = (k, cu, cw, s, v0, v1, top) => { k.box(cu - s, cu + s, v0, v1, cw - s, cw + s); k.frustum(cu, cw, s * 0.8, s * 0.8, 0, 0, v1, top); };

    // ================= main block
    stone.color(STONE_D); stone.box(U0, U1, yB, T + 0.35, -WD, 0.12, { skip: 't' });         // water table / plinth
    stone.color(STONE); stone.box(U0, U1, T + 0.35, EAVE, -WD, 0, { skip: 't' });
    // parapet with coping on the long walls
    stone.box(U0, U1, EAVE - 0.3, PAR, -0.45, 0, { skip: 'f' }); stone.box(U0, U1, EAVE - 0.3, PAR, -WD, -WD + 0.45, { skip: 'k' });
    stone.color(STONE_L); stone.box(U0 - 0.1, U1 + 0.1, PAR - 0.12, PAR + 0.06, -0.55, 0.16); stone.box(U0 - 0.1, U1 + 0.1, PAR - 0.12, PAR + 0.06, -WD - 0.16, -WD + 0.55);
    stone.color(STONE_L); stone.box(-0.1, U1, T + 4.45, T + 4.75, 0, 0.18);                    // string course over the ground floor
    // roof: steep slate gable, ridge along the block; lead ridge roll
    roof.color(SLATE); roof.gable(U0 + 0.3, U1 - 0.3, -WD + 0.3, -0.3, EAVE + 0.05, RIDGE - EAVE - 0.05);
    roof.color(LEAD); roof.box(U0 + 0.3, U1 - 0.3, RIDGE - 0.05, RIDGE + 0.18, -WD / 2 - 0.15, -WD / 2 + 0.15);
    roof.color(0x5b605f); roof.box(U0 + 0.3, U1 - 0.3, EAVE - 0.3, EAVE + 0.06, -WD + 0.3, -0.3, { skip: 'fklr' }); // deck under the eaves gap
    // parapeted gable ends (east with a statue on the apex, west with a pinnacle)
    const gableEnd = (u, dir) => { // dir -1: east end (outer face at u), +1 west end
      const ui = u - dir * 0.6, wm = -WD / 2;
      stone.color(STONE);
      ot(stone, [u, EAVE, -WD], [u, EAVE, 0], [u, RIDGE + 0.5, wm], [dir, 0, 0]);
      ot(stone, [ui, EAVE, -WD], [ui, EAVE, 0], [ui, RIDGE + 0.5, wm], [-dir, 0, 0]);
      stone.color(STONE_L);
      for (const [w0, sw] of [[0.15, 1], [-WD - 0.15, -1]]) {
        const y0 = PAR - 0.05, y1 = RIDGE + 0.6, uo = u + dir * 0.12, uin = ui - dir * 0.05;
        cq(stone, [uo, y0, w0], [uo, y1, wm], [uin, y1, wm], [uin, y0, w0], [0, 0.5, sw * 0.9]);   // coping top
        oq(stone, [uo, y0 - 0.35, w0], [uo, y1 - 0.35, wm], [uo, y1, wm], [uo, y0, w0], [dir, 0, 0]); // coping outer edge
        oq(stone, [uin, y0 - 0.35, w0], [uin, y1 - 0.35, wm], [uin, y1, wm], [uin, y0, w0], [-dir, 0, 0]);
      }
      stone.color(STONE);
      for (const cw of [0.0, -WD]) pin(stone, u, cw + (cw ? 0.25 : -0.25), 0.32, EAVE, PAR + 0.9, PAR + 2.3); // kneeler pinnacles
    };
    gableEnd(U0, -1); gableEnd(U1, 1);
    // east apex: statue on a pedestal; west apex: pinnacle
    stone.color(STONE_L); stone.box(U0 - 0.1, U0 + 0.6, RIDGE + 0.5, RIDGE + 0.9, -WD / 2 - 0.4, -WD / 2 + 0.4);
    stone.color(STONE); stone.cyl(U0 + 0.25, -WD / 2, 0.3, 0.22, RIDGE + 0.9, RIDGE + 2.4, 6); stone.cyl(U0 + 0.25, -WD / 2, 0.16, 0.0, RIDGE + 2.4, RIDGE + 2.75, 6, false);
    pin(stone, U1 - 0.25, -WD / 2, 0.35, RIDGE + 0.5, RIDGE + 1.5, RIDGE + 3.0);
    // east gable: louvred slot under the apex, a tall window below (photo); west gable: two lancets above the wing roof
    win(() => cardE(U0 - 0.03, -WD / 2 - 0.45, -WD / 2 + 0.45, EAVE + 0.9, EAVE + 3.4, FA.glouv));
    win(() => cardE(U0 - 0.03, -10.6, -8.4, T + 5.2, T + 9.6, FA.gwin));
    win(() => cardE(U0 - 0.03, -10.4, -8.6, T + 0.4, T + 3.9, FA.garch));
    for (const cw of [-6.4, -8.2]) win(() => cardW(U1 + 0.03, cw - 0.45, cw + 0.45, EAVE + 1.2, EAVE + 3.6, FA.glanc));

    // ---- Red Square face: 8 bays on a 5.35 m rhythm (centre bay k = 4 has the porch and the pointed window)
    const bay = (k) => 2.8 + 5.35 * k;
    for (let k = 0; k <= 8; k++) { const ub = bay(k) - 2.675; stone.color(STONE); stone.box(ub - 0.32, ub + 0.32, T + 0.35, EAVE, 0, 0.16, { skip: 'k' }); }
    for (let k = 0; k < 8; k++) {
      const cu = bay(k), spec = k === 4;
      stone.color(STONE_L);
      // sill, jambs and hood mould round the tall window
      stone.box(cu - 1.25, cu + 1.25, T + 4.95, T + 5.2, 0, 0.22);
      stone.box(cu - 1.25, cu - 1.05, T + 5.2, T + 9.6, 0, 0.14, { skip: 'k' }); stone.box(cu + 1.05, cu + 1.25, T + 5.2, T + 9.6, 0, 0.14, { skip: 'k' });
      if (!spec) {
        stone.box(cu - 1.35, cu + 1.35, T + 9.6, T + 9.85, 0, 0.2);
        win(() => det.card(cu - 1.05, cu + 1.05, T + 5.2, T + 9.6, 0.04, FA.gwin));
      } else {
        // taller pointed-head window breaking the parapet into a gablet with a finial
        win(() => det.card(cu - 1.15, cu + 1.15, T + 5.2, EAVE + 1.0, 0.04, FA.gspec));
        stone.color(STONE);
        stone.box(cu - 1.7, cu + 1.7, EAVE - 0.3, PAR, 0, 0.12, { skip: 'k' });
        stone.box(cu - 1.7, cu - 1.15, PAR, EAVE + 1.0, -1.0, 0.12); stone.box(cu + 1.15, cu + 1.7, PAR, EAVE + 1.0, -1.0, 0.12);
        ot(stone, [cu - 1.8, EAVE + 1.0, 0.13], [cu + 1.8, EAVE + 1.0, 0.13], [cu, EAVE + 2.9, 0.13], [0, 0, 1]);
        roof.color(SLATE);
        oq(roof, [cu - 1.8, EAVE + 1.0, 0.13], [cu, EAVE + 2.9, 0.13], [cu, EAVE + 2.9, -2.8], [cu - 1.8, EAVE + 1.0, -2.8], [-1, 1, 0]);
        oq(roof, [cu, EAVE + 2.9, 0.13], [cu + 1.8, EAVE + 1.0, 0.13], [cu + 1.8, EAVE + 1.0, -2.8], [cu, EAVE + 2.9, -2.8], [1, 1, 0]);
        stone.color(STONE);
        stone.box(cu - 1.15, cu + 1.15, EAVE + 1.0, EAVE + 1.3, -1.0, 0.13, { skip: 'f' });
        pin(stone, cu, 0.0, 0.22, EAVE + 2.8, EAVE + 3.3, EAVE + 4.2);
      }
      // ground floor: round-headed windows with label moulds (the porch bay gets the door)
      if (!spec) {
        win(() => det.card(cu - 0.95, cu + 0.95, T + 0.45, T + 3.9, 0.04, FA.garch));
        stone.color(STONE_L); stone.box(cu - 1.15, cu + 1.15, T + 3.9, T + 4.1, 0, 0.14);
        stone.box(cu - 1.0, cu + 1.0, T + 0.3, T + 0.45, 0, 0.18);
      }
    }
    // porch (centre bay): pointed arch, stepped head with a statue standing in front of the window above
    {
      const cu = bay(4), pw = 2.35, pd = 1.4;
      stone.color(STONE);
      stone.box(cu - pw, cu - pw + 0.8, T, T + 5.2, 0, pd, { skip: 'k' }); stone.box(cu + pw - 0.8, cu + pw, T, T + 5.2, 0, pd, { skip: 'k' });
      stone.box(cu - pw + 0.8, cu + pw - 0.8, T + 4.1, T + 5.2, 0, pd, { skip: 'k' });
      stone.color(STONE_L);
      stone.box(cu - pw - 0.1, cu - 0.9, T + 5.2, T + 5.45, -0.05, pd + 0.1); stone.box(cu + 0.9, cu + pw + 0.1, T + 5.2, T + 5.45, -0.05, pd + 0.1);
      stone.box(cu - 0.9, cu + 0.9, T + 5.2, T + 5.95, -0.05, pd + 0.1);
      for (const s of [-1, 1]) pin(stone, cu + s * (pw - 0.25), pd - 0.25, 0.25, T + 5.45, T + 5.7, T + 6.5);
      stone.color(STONE_D); stone.box(cu - 0.32, cu + 0.32, T + 5.95, T + 7.7, pd - 0.6, pd - 0.05); stone.cyl(cu, pd - 0.33, 0.2, 0.17, T + 7.7, T + 8.1, 6);
      win(() => det.card(cu - pw + 0.8, cu + pw - 0.8, T, T + 4.1, pd + 0.03, FA.gdoor));
      stone.color(0x8f897d); stone.box(cu - pw + 0.8, cu + pw - 0.8, T, T + 4.1, 0.02, 0.05, { skip: 'klrt' });
    }
    // dormers: small louvred gabled dormers along the north slope, two per bay
    {
      const slope = (RIDGE - EAVE) / (WD / 2), yAt = (w) => EAVE + slope * (-w);
      for (let i = 0; i < 17; i++) {
        const cu = 0.15 + i * 2.675; if (cu < 0.6 || cu > U1 - 1.2 || Math.abs(cu - bay(4)) < 2.0) continue;
        const wf = -0.9, yb = yAt(wf) - 0.05, ye = yb + 1.05, yp = ye + 0.6, wb = -0.9 - (yp + 0.1 - yb) / slope;
        stone.color(STONE); stone.box(cu - 0.55, cu + 0.55, yb - 0.3, ye, wb, wf, { skip: 'kt' });
        ot(stone, [cu - 0.55, ye, wf], [cu + 0.55, ye, wf], [cu, yp, wf], [0, 0, 1]);
        roof.color(SLATE);
        oq(roof, [cu - 0.7, ye - 0.08, wf + 0.12], [cu, yp + 0.05, wf + 0.12], [cu, yp + 0.05, wb], [cu - 0.7, ye - 0.08, wb], [-1, 1, 0]);
        oq(roof, [cu, yp + 0.05, wf + 0.12], [cu + 0.7, ye - 0.08, wf + 0.12], [cu + 0.7, ye - 0.08, wb], [cu, yp + 0.05, wb], [1, 1, 0]);
        det.card(cu - 0.4, cu + 0.4, yb + 0.1, ye - 0.05, wf + 0.03, FA.gdorm);
      }
    }
    // pinnacles at the facade corners
    stone.color(STONE); pin(stone, U1 - 0.25, 0.0, 0.35, EAVE, PAR + 0.9, PAR + 2.4);

    // ---- south face (no photos: inferred plain mullioned windows on the bay rhythm; the low wing covers the east part)
    for (let k = 0; k < 8; k++) {
      const cu = bay(k); if (cu > 24.6 && cu < 30.4) continue;
      win(() => cardS(-WD - 0.03, cu - 1.05, cu + 1.05, cu < 25 ? 7.6 : T + 5.2, T + 9.6, cu < 25 ? FA.grect : FA.gwin));
      if (cu > 30) win(() => cardS(-WD - 0.03, cu - 0.95, cu + 0.95, Math.max(T + 0.45, g(cu, -WD - 1) + 0.6), T + 3.9, FA.garch));
    }

    // ================= bell tower (NE corner)
    {
      const u0 = -6.6, u1 = 0.0, w0 = -5.0, w1 = 1.2, cu = (u0 + u1) / 2, cw = (w0 + w1) / 2, hu = (u1 - u0) / 2, hw = (w1 - w0) / 2;
      stone.color(STONE_D); stone.box(u0 - 0.1, u1 + 0.1, yB, T + 0.35, w0 - 0.1, w1 + 0.1, { skip: 't' });
      stone.color(STONE); stone.box(u0, u1, T + 0.35, TT, w0, w1);
      // clasping corner buttresses with set-offs
      for (const su of [-1, 1]) for (const sw of [-1, 1]) {
        const xu = cu + su * hu, xw = cw + sw * hw;
        stone.box(xu - 0.55 + su * 0.25, xu + 0.55 + su * 0.25, T + 0.35, 14.2, xw - 0.55 + sw * 0.25, xw + 0.55 + sw * 0.25);
        stone.frustum(xu + su * 0.25, xw + sw * 0.25, 0.55, 0.55, 0.42, 0.42, 14.2, 14.6);
        stone.box(xu - 0.42 + su * 0.15, xu + 0.42 + su * 0.15, 14.6, TT, xw - 0.42 + sw * 0.15, xw + 0.42 + sw * 0.15);
      }
      stone.color(STONE_L);
      stone.box(u0 - 0.15, u1 + 0.15, EAVE - 0.1, EAVE + 0.25, w0 - 0.15, w1 + 0.15);
      stone.box(u0 - 0.15, u1 + 0.15, 14.4, 14.7, w0 - 0.15, w1 + 0.15);
      stone.box(u0 - 0.25, u1 + 0.25, TT - 0.25, TT + 0.15, w0 - 0.25, w1 + 0.25);
      // crown: parapet with blind lancets and crenellations, corner and mid-face pinnacles
      const CR = TT + 1.5;
      stone.color(STONE); stone.box(u0 - 0.05, u1 + 0.05, TT + 0.15, CR, w0 - 0.05, w1 + 0.05);
      for (let i = 0; i < 6; i++) { const a = u0 + 0.6 + i * (u1 - u0 - 1.2) / 5; stone.box(a - 0.3, a + 0.3, CR, CR + 0.55, w1 - 0.3, w1 + 0.05); stone.box(a - 0.3, a + 0.3, CR, CR + 0.55, w0 - 0.05, w0 + 0.3); }
      for (let i = 0; i < 6; i++) { const a = w0 + 0.6 + i * (w1 - w0 - 1.2) / 5; stone.box(u0 - 0.05, u0 + 0.3, CR, CR + 0.55, a - 0.3, a + 0.3); stone.box(u1 - 0.3, u1 + 0.05, CR, CR + 0.55, a - 0.3, a + 0.3); }
      for (const su of [-1, 1]) for (const sw of [-1, 1]) {
        const xu = cu + su * (hu + 0.1), xw = cw + sw * (hw + 0.1);
        stone.cyl(xu, xw, 0.5, 0.5, TT, CR + 0.9, 8); stone.cyl(xu, xw, 0.5, 0.0, CR + 0.9, 24.6, 8, false);
      }
      for (const [pu, pw] of [[cu, w1 + 0.05], [cu, w0 - 0.05], [u0 - 0.05, cw], [u1 + 0.05, cw]]) { stone.cyl(pu, pw, 0.22, 0.22, CR, CR + 0.6, 6); stone.cyl(pu, pw, 0.22, 0.0, CR + 0.6, CR + 2.0, 6, false); }
      roof.color(0x6d6a63); roof.box(u0, u1, CR - 0.3, CR - 0.1, w0, w1, { skip: 'fklr' });
      // openings on all four faces
      const faces = [
        (a0, a1, v0, v1, r) => det.card(cu + a0, cu + a1, v0, v1, w1 + 0.03, r),
        (a0, a1, v0, v1, r) => cardS(w0 - 0.03, cu - a1, cu - a0, v0, v1, r),
        (a0, a1, v0, v1, r) => cardE(u0 - 0.03, cw - a1, cw - a0, v0, v1, r),
        (a0, a1, v0, v1, r) => cardW(u1 + 0.03, cw + a0, cw + a1, v0, v1, r),
      ];
      faces.forEach((card, fi) => {
        for (const s of [-1, 1]) card(s * 1.0 - 0.6, s * 1.0 + 0.6, 14.9, 20.5, FA.glouv);
        for (let i = -2; i <= 2; i++) card(i * 1.05 - 0.22, i * 1.05 + 0.22, TT + 0.3, TT + 1.35, FA.gblind);
        if (fi !== 1) { win(() => card(-0.55, 0.55, T + 5.6, T + 7.4, FA.gsmall)); win(() => card(-0.55, 0.55, T + 1.2, T + 3.6, FA.gsmall)); }
      });
    }

    // ================= copper-capped turrets: octagonal SE corner turret and the square stair tower on the south side
    {
      const tu = U0 + 0.2, tw = -WD + 0.1;
      stone.color(STONE); stone.cyl(tu, tw, 1.7, 1.7, yB, EAVE + 2.2, 8, false, Math.PI / 8, Math.PI / 8 + Math.PI * 2);
      stone.color(STONE_L); stone.cyl(tu, tw, 1.85, 1.85, EAVE + 1.9, EAVE + 2.3, 8, true, Math.PI / 8, Math.PI / 8 + Math.PI * 2);
      for (let i = 0; i < 8; i += 2) { const a = Math.PI / 8 + i * Math.PI / 4; pin(stone, tu + Math.sin(a) * 1.6, tw + Math.cos(a) * 1.6, 0.16, EAVE + 2.3, EAVE + 2.7, EAVE + 3.4); }
      roof.color(COPPER); roof.cyl(tu, tw, 1.6, 0.0, EAVE + 2.3, EAVE + 5.4, 8, false, Math.PI / 8, Math.PI / 8 + Math.PI * 2);
      roof.color(LEAD); roof.cyl(tu, tw, 0.07, 0.07, EAVE + 5.3, EAVE + 6.3, 4);
      for (let i = 0; i < 4; i++) { const a = Math.PI / 8 + (i * 2 + 1) * Math.PI / 4; win(() => det.quad(
        [tu + Math.sin(a - 0.2) * 1.73, T + 6.0, tw + Math.cos(a - 0.2) * 1.73], [tu + Math.sin(a + 0.2) * 1.73, T + 6.0, tw + Math.cos(a + 0.2) * 1.73],
        [tu + Math.sin(a + 0.2) * 1.73, T + 8.6, tw + Math.cos(a + 0.2) * 1.73], [tu + Math.sin(a - 0.2) * 1.73, T + 8.6, tw + Math.cos(a - 0.2) * 1.73],
        [[FA.glanc[0], FA.glanc[1]], [FA.glanc[2], FA.glanc[1]], [FA.glanc[2], FA.glanc[3]], [FA.glanc[0], FA.glanc[3]]])); }
      // south stair tower (OSM bump u 25.5..29.5)
      const s0 = 25.5, s1 = 29.5, sw0 = -WD - 3.0, top = EAVE + 2.6;
      stone.color(STONE); stone.box(s0, s1, yB, top, sw0, -WD + 0.2, { skip: 't' });
      stone.color(STONE_L); stone.box(s0 - 0.15, s1 + 0.15, top - 0.3, top + 0.1, sw0 - 0.15, -WD + 0.2);
      roof.color(COPPER); roof.frustum((s0 + s1) / 2, (sw0 - WD + 0.2) / 2, (s1 - s0) / 2 + 0.1, (-WD + 0.2 - sw0) / 2 + 0.1, 0, 0, top + 0.1, top + 3.8);
      roof.color(LEAD); roof.cyl((s0 + s1) / 2, (sw0 - WD + 0.2) / 2, 0.07, 0.07, top + 3.7, top + 4.6, 4);
      for (const vv of [T + 1.5, T + 5.6]) win(() => cardS(sw0 - 0.03, 26.9, 28.1, vv, vv + 2.6, FA.glanc));
    }

    // ================= west wing (lower, flat copper-edged roof)
    {
      const u0 = U1 - 0.3, u1 = 53.1, w0 = -13.1, w1 = -1.1, top = 11.5;
      stone.color(STONE_D); stone.box(u0, u1, yB, T + 0.35, w0, w1 + 0.1, { skip: 't' });
      stone.color(STONE); stone.box(u0, u1, T + 0.35, top, w0, w1, { skip: 't' });
      stone.color(STONE_L); stone.box(u0, u1 + 0.12, top - 0.15, top + 0.05, w0 - 0.12, w1 + 0.12); stone.box(u0, u1, T + 4.45, T + 4.75, w1, w1 + 0.16);
      roof.color(COPPER); roof.hip(u0 + 0.2, u1 - 0.2, w0 + 0.2, w1 - 0.2, top + 0.05, 1.1);
      for (const cu of [48.4, 50.2, 52.0]) { win(() => det.card(cu - 0.65, cu + 0.65, T + 5.2, T + 9.6, w1 + 0.04, FA.gwin)); }
      win(() => det.card(48.8 - 0.9, 48.8 + 0.9, T + 0.45, T + 3.9, w1 + 0.04, FA.garch)); win(() => det.card(51.6 - 0.9, 51.6 + 0.9, T + 0.45, T + 3.9, w1 + 0.04, FA.garch));
      for (const cw of [-3.5, -7.1, -10.7]) {
        win(() => cardW(u1 + 0.03, cw - 0.9, cw + 0.9, Math.max(T + 0.45, g(u1 + 1, cw) + 0.6), T + 3.9, FA.garch));
        win(() => cardW(u1 + 0.03, cw - 1.0, cw + 1.0, T + 5.2, T + 9.6, FA.gwin));
      }
      stone.color(STONE); pin(stone, u1 - 0.2, w1 + 0.1, 0.3, top, top + 0.6, top + 1.7);
    }

    // ================= south-east wing (lower, on the slope toward Rainier Vista; inferred detail)
    {
      const w62 = building('w1491155062'), r063 = building('w1491155063'), r060 = building('w1491155060');
      if (w62) {
        const ring = w62.ring, top = Math.max(6.35, w62.y + w62.h), inside = (x, z) => pip(x, z, ring);
        const inMain = (x, z) => (r063 && pip(x, z, r063.ring)) || (r060 && pip(x, z, r060.ring));
        let y0 = 1e9; for (const p of ring) y0 = Math.min(y0, ground(p[0], p[1])); y0 -= 0.6;
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], c = ring[(i + 1) % ring.length];
          faceFrame(det, a, c, inside); const fr = faceFrame(stone, a, c, inside);
          const L = fr.L, n = [-(fr.q[1] - fr.p[1]) / L, (fr.q[0] - fr.p[0]) / L], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
          const internal = inMain(m[0] + n[0] * 0.5, m[1] + n[1] * 0.5);
          const pt = Math.min(ground(...a), ground(...c)) + 0.5;
          stone.color(STONE_D); stone.box(0, L, y0, pt, -0.3, 0.05, { skip: 'kt' });
          stone.color(STONE); stone.box(0, L, pt, top, -0.3, 0, { skip: 'kt' });
          stone.color(STONE_L); stone.box(-0.1, L + 0.1, top, top + 0.6, -0.4, 0.1); stone.box(-0.1, L + 0.1, top + 0.6, top + 0.75, -0.5, 0.18);
          if (internal || L < 4) continue;
          const nW = Math.floor((L - 1.5) / 3.4), sp = L / nW;
          for (let j = 0; j < nW; j++) {
            const cu = sp * (j + 0.5), gx = fr.p[0] + (fr.q[0] - fr.p[0]) * cu / L + n[0] * 1.2, gz = fr.p[1] + (fr.q[1] - fr.p[1]) * cu / L + n[1] * 1.2;
            win(() => det.card(cu - 0.95, cu + 0.95, 3.0, 5.4, 0.04, FA.grect));
            const gg = ground(gx, gz) + 0.7; if (0.6 - gg > 1.2) win(() => det.card(cu - 0.95, cu + 0.95, Math.max(gg, -1.8), 0.6, 0.04, FA.grect));
          }
        }
        stone.uvs = 1 / 3; stone.color(0x66635e); capRing(THREE, stone, ring, top + 0.1); stone.uvs = 1 / 2.4;
        F(stone); F(det);
      }
    }

    // ================= terrace on Red Square with a low wall and two flights of steps
    {
      const tD = 3.2, ua = -0.6, ub = 53.4, flights = [[12.0, 20.8], [41.2, 46.4]];
      stone.color(0xbdb4a2); stone.box(ua, ub, FRONT - 0.4, T, 0, tD, { skip: 'k' });
      stone.color(STONE_D);
      let a0 = ua; for (const [f0, f1] of [...flights, [ub, ub]]) { if (f0 - a0 > 0.2) { stone.box(a0, f0, T, T + 0.62, tD - 0.32, tD); stone.color(STONE_L); stone.box(a0 - 0.04, f0 + 0.04, T + 0.62, T + 0.74, tD - 0.38, tD + 0.06); stone.color(STONE_D); } a0 = f1; }
      stone.box(ua, ua + 0.32, T, T + 0.62, 0, tD);
      const nS = Math.max(3, Math.round((T - FRONT) / 0.17)), rise = (T - FRONT) / nS;
      stone.color(0xc4bba9);
      for (const [f0, f1] of flights) for (let s = 0; s < nS; s++) stone.box(f0, f1, FRONT - 0.3, T - s * rise, tD, tD + (s + 1) * 0.34, { skip: 'k' });
      stone.color(0x3a3d40);
      for (const [f0, f1] of flights) for (const hu of [f0 + 0.3, f1 - 0.3]) {
        stone.box(hu - 0.03, hu + 0.03, T, T + 0.95, tD, tD + 0.06); stone.box(hu - 0.03, hu + 0.03, FRONT, FRONT + 0.95, tD + nS * 0.34 - 0.06, tD + nS * 0.34);
        for (const s of [-1, 1]) oq(stone, [hu + s * 0.035, T + 0.95, tD], [hu + s * 0.035, FRONT + 0.95, tD + nS * 0.34], [hu + s * 0.035, FRONT + 1.0, tD + nS * 0.34], [hu + s * 0.035, T + 1.0, tD], [s, 0, 0]);
      }
      if (ctx.ao) {
        const sD = tD + nS * 0.34, R = [P(ua, 0), P(ua, tD), P(flights[0][0], tD), P(flights[0][0], sD), P(flights[0][1], sD), P(flights[0][1], tD), P(flights[1][0], tD), P(flights[1][0], sD), P(flights[1][1], sD), P(flights[1][1], tD), P(ub, tD), P(ub, 0)];
        ctx.ao.addRing(R, { w: 1.1, s: 0.8 });
        ctx.ao.addRing([P(ua, 0.02), P(ub, 0.02)], { y: T, open: true, toward: P(20, 2), w: 1.0, s: 0.7 });
      }
    }
    if (ctx.ao) ctx.ao.addRing(b.ring, { w: 1.2, s: 0.75 });

    // ================= meshes (3 draw calls)
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true, gradient: { bottom: 0xdad5cb, top: 0xffffff, y: [yB, yB + 12] } });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true });
    const detMat = makeLit({ map: facadeAtlas(THREE), vcol: true, alphaTest: 0.5, side: THREE.DoubleSide, emit: true });
    const meshes = [new THREE.Mesh(stone.geo(), stoneMat), new THREE.Mesh(roof.geo(), roofMat), new THREE.Mesh(em.geo(), detMat)];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); });
    const tris = stone.count() + roof.count() + det.count();
    if (location.search.includes('debug')) console.log('gerberding tris', tris);
    return { tris, calls: 3 };
  },
};
