// Kane Hall (Walker McGough Foltz Lyerla, 1971): the brutalist lecture hall on the north side of Red Square.
// Photos used (Commons): "Seattle UW Kane Hall I" (the Red Square front straight on), "Seattle UW Kane Hall II",
// "UDub Red Square", "UW kanehall", "UW Red Square (26323646879)" (front from the south-west), "UW Kane Hall 01"
// and "UW Kane Hall 02" (the east end loggia and the brick stair tower), "UW Kane Hall 03" (rear: brick piers, concrete
// balconies and one of the big outdoor staircases), "UW Kane Hall 04" (west side from the north entrance: brick block
// with a deep recessed glazed entrance), "Kane Hall Walker-Ames" (the upper foyer behind the tall glazing).
// Heights: USGS 3DEP lidar (King County 2021), sampled into a 0.5 m DSM for this file: front block roof 16.7 m
// (absolute), plaza 1.5; a 5 m deep raised strip behind the front block 20.7; the rear auditorium roofs step
// 17.3 / 18.4 / 19.3 from west to east; the rest of the brick mass 15.8; the brick stair tower at the east end 25.0.
// Photo-verified: the board-formed concrete front block on Red Square: 10 deep concrete piers (9 bays) under a plain
// fascia slab, tall two-pane glazing with a centre fin on the upper floor, a deep spandrel band, a recessed glazed
// ground floor arcade, broad steps along the whole front; the two end bays are open two-storey loggias with a
// post-and-rail concrete balustrade that wraps round each end face, a ground-floor opening in each end face; the plain
// red-brown brick mass behind with light copings; the tall brick tower east of the concrete block; the rear outdoor
// staircase type (brick piers, concrete balconies, open stair in a tall recess); the recessed entrance on the west.
// Inferred: the depth of the arcade and loggias, the rooftop plant strip (lidar shows +0.9 m there), the exact place
// of the rear staircase (photo 03 gives no position: it is put on the north face) and of the west entrance, the
// layout of the rear auditorium roofs between lidar samples, the step count at each end of the front.
//
// NOTE: src/landmarks/redsquare.js also draws a "concrete pier colonnade on Kane Hall's face" (14 piers at 3.6 m,
// standing 0..1.6 m outside the OSM edge). This module models the full front (10 piers at the real 5.2 m spacing,
// flush with the OSM edge), so that block in redsquare.js should be removed.
//
// Also exports the concrete texture, the glazing atlas and the small polygon helpers that odegaard.js uses.
import { Kit, extrudeRing, capRing, brickTex } from './suzzallo.js';

const ID = 'w26447597';
const CONC = 0xb3aea4, CONC_D = 0x9e998f, BRICK = 0x91563f, COPING = 0xc9c4b8, ROOF = 0x7b7872, PAVE = 0xa8a398;

// ---------------------------------------------------------------- textures
const cache = {};
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mk(THREE, c, repeat = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// Board-formed concrete, one tile = 2.4 m (use kit.uvs = 1 / 2.4): form-panel joints every 1.2 m, tie holes, streaks.
export function concreteTex(THREE) {
  if (cache.conc) return cache.conc;
  const T = 128, c = cv(T, T), x = c.getContext('2d'), r = prng(77);
  x.fillStyle = '#e4e1da'; x.fillRect(0, 0, T, T);
  for (let i = 0; i < 2600; i++) { const v = r() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${r() * 0.06})`; x.fillRect(r() * T | 0, r() * T | 0, 1 + (r() * 2 | 0), 1 + (r() * 2 | 0)); }
  for (let i = 0; i < 26; i++) { const xx = r() * T | 0, w = 1 + r() * 3 | 0; x.fillStyle = `rgba(60,58,52,${0.02 + r() * 0.04})`; x.fillRect(xx, r() * 40 | 0, w, 40 + r() * 88); }
  x.fillStyle = 'rgba(70,66,60,0.22)'; x.fillRect(0, 0, T, 1); x.fillRect(0, 64, T, 1); x.fillRect(0, 0, 1, T);
  x.fillStyle = 'rgba(70,66,60,0.10)'; x.fillRect(64, 0, 1, T);
  x.fillStyle = 'rgba(50,48,44,0.35)';
  for (const yy of [16, 48, 80, 112]) for (const xx of [16, 48, 80, 112]) x.fillRect(xx, yy, 2, 2);
  return (cache.conc = mk(THREE, c));
}

// Glazing / doors atlas (256 x 256). Rects are [u0, v0, u1, v1] with v0 at the bottom.
const px = (x0, y0, x1, y1) => [x0 / 256, 1 - y1 / 256, x1 / 256, 1 - y0 / 256];
export const GZ = {
  kup: px(0, 0, 64, 128),        // Kane upper glazing: one bay, two panes, top and bottom lights
  kdoor: px(64, 0, 128, 64),     // recessed ground floor: dark glass, bronze frames, doors
  dark: px(132, 4, 156, 28),     // dark interior / deep shadow
  strip: px(128, 32, 192, 64),   // Odegaard high strip window (aluminium mullions)
  big: px(192, 0, 256, 128),     // Odegaard renovated big window: two panes, transom
  wood: px(64, 64, 128, 128),    // wood double door with glass slits
  ent: px(128, 64, 192, 128),    // glazed entrance wall with doors (light steel frames)
  slot: px(0, 128, 32, 256),     // tall glazed slot
  conc: px(40, 136, 120, 248),   // plain concrete swatch (for the odd detail in the glass mesh)
};
export function glazeAtlas(THREE) {
  if (cache.atlas) return cache.atlas;
  const c = cv(256, 256), x = c.getContext('2d'), r = prng(9);
  const glass = (x0, y0, w, h, top = '#46525f', bot = '#1b2129') => {
    const g = x.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(x0, y0, w, h);
    x.fillStyle = 'rgba(200,215,230,0.10)'; x.beginPath(); x.moveTo(x0, y0 + h * 0.55); x.lineTo(x0 + w * 0.6, y0); x.lineTo(x0 + w, y0); x.lineTo(x0, y0 + h * 0.95); x.closePath(); x.fill();
  };
  // kup: bronze frame, centre mullion, transoms
  x.fillStyle = '#3d3a34'; x.fillRect(0, 0, 64, 128);
  glass(3, 3, 27, 122, '#7a8590', '#2c343d'); glass(34, 3, 27, 122, '#6e7a86', '#28303a');
  x.fillStyle = '#3d3a34'; x.fillRect(0, 22, 64, 2); x.fillRect(0, 102, 64, 2);
  for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(230,200,150,${0.05 + r() * 0.08})`; x.fillRect(5 + r() * 50, 30 + r() * 60, 6, 10); }
  // kdoor
  x.fillStyle = '#4a4238'; x.fillRect(64, 0, 64, 64);
  glass(66, 2, 60, 18, '#3a434c', '#20262d');
  for (let i = 0; i < 4; i++) { glass(67 + i * 15, 22, 13, 40, '#2c333b', '#121519'); x.fillStyle = '#9a8660'; x.fillRect(70 + i * 15 + (i % 2 ? 7 : 2), 36, 2, 10); }
  // dark
  x.fillStyle = '#121416'; x.fillRect(128, 0, 32, 32);
  // strip window: aluminium frame + mullions every 16 px
  x.fillStyle = '#5b5a55'; x.fillRect(128, 32, 64, 32);
  for (let i = 0; i < 4; i++) glass(130 + i * 16, 34, 13, 28, '#3a4550', '#161b21');
  // big window: two panes + transom
  x.fillStyle = '#6c6c68'; x.fillRect(192, 0, 64, 128);
  glass(195, 3, 27, 84, '#55626f', '#26303a'); glass(226, 3, 27, 84, '#4e5b68', '#232c35');
  glass(195, 91, 27, 34, '#3a4550', '#1d242c'); glass(226, 91, 27, 34, '#36414c', '#1b2229');
  // wood double door with glass slits
  x.fillStyle = '#2a2622'; x.fillRect(64, 64, 64, 64);
  for (const d of [66, 97]) { x.fillStyle = '#7a4426'; x.fillRect(d, 70, 29, 58); for (let i = 0; i < 12; i++) { x.fillStyle = `rgba(40,20,10,${r() * 0.2})`; x.fillRect(d + r() * 28, 70, 1, 58); } x.fillStyle = '#1c2228'; x.fillRect(d + 6, 76, 5, 44); x.fillRect(d + 18, 76, 5, 44); }
  // entrance glazing (light steel frames, doors in the lower half)
  x.fillStyle = '#b4b6b4'; x.fillRect(128, 64, 64, 64);
  for (let i = 0; i < 4; i++) { glass(130 + i * 16, 66, 13, 26, '#5a6774', '#2a333d'); glass(130 + i * 16, 95, 13, 31, '#2e3640', '#14181c'); }
  x.fillStyle = '#c8c8c4'; for (let i = 0; i < 4; i++) x.fillRect(135 + i * 16, 104, 3, 12);
  // tall slot
  x.fillStyle = '#7a7a76'; x.fillRect(0, 128, 32, 128); glass(3, 130, 26, 124, '#55616d', '#1e252d');
  for (let y = 160; y < 256; y += 32) { x.fillStyle = '#7a7a76'; x.fillRect(0, y, 32, 2); }
  // concrete swatch
  x.fillStyle = '#e4e1da'; x.fillRect(36, 132, 92, 120);
  return (cache.atlas = mk(THREE, c, false));
}

// ---------------------------------------------------------------- helpers shared with odegaard.js
// Kit that records a night-glow value per triangle (aEmit; makeLit({ emit: true }) adds a warm glow at night)
export function GlowKit(THREE) {
  const k = Kit(THREE), E = []; let cur = 0;
  const tri0 = k.tri; k.tri = (...a) => { tri0(...a); E.push(cur); };
  k.glow = (v) => { cur = v; return k; };
  const geo0 = k.geo; k.geo = () => { const g = geo0(); const a = new Float32Array(E.length * 3); E.forEach((v, i) => { a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = v; }); g.setAttribute('aEmit', new THREE.BufferAttribute(a, 1)); return g; };
  return k;
}
// box with an explicit list of faces: f/k (+w/-w), r/l (+u/-u), t/b (top/bottom)
export function bx(k, u0, u1, v0, v1, w0, w1, faces = 'fkrlt') {
  let skip = ''; for (const c of 'fkrlt') if (!faces.includes(c)) skip += c; if (faces.includes('b')) skip += 'B';
  k.box(u0, u1, v0, v1, w0, w1, { skip });
}
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], s = p[(i + 1) % p.length]; a += q[0] * s[1] - s[0] * q[1]; } return a / 2; };
// subject polygon (any) clipped by a convex polygon (Sutherland-Hodgman)
export function clipConvex(subject, clip) {
  const sg = area(clip) > 0 ? 1 : -1;
  let out = subject.slice();
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length];
    const side = (p) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const inp = out; out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  // drop near-duplicate points
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
}
export const nearestIdx = (ring, x, z) => { let bi = 0, bd = 1e9; ring.forEach(([a, c], i) => { const d = Math.hypot(a - x, c - z); if (d < bd) { bd = d; bi = i; } }); return bi; };
// a post-and-rail balustrade along u (u0..u1) at depth w, from v0, height h (Kane's loggia parapets)
function balustrade(k, u0, u1, v0, h, w, depth = 0.3) {
  bx(k, u0, u1, v0, v0 + 0.22, w - depth, w, 'fkt');
  bx(k, u0, u1, v0 + h - 0.24, v0 + h, w - depth - 0.05, w + 0.05, 'fktb');
  const n = Math.max(2, Math.round((u1 - u0) / 0.5));
  for (let i = 0; i < n; i++) { const c = u0 + (i + 0.5) * (u1 - u0) / n; bx(k, c - 0.11, c + 0.11, v0 + 0.22, v0 + h - 0.24, w - depth + 0.04, w - 0.04, 'fkrl'); }
}

// ---------------------------------------------------------------- Kane Hall
export default {
  name: 'Kane Hall',
  replaces: [ID],
  build(ctx) {
    const { THREE, group, makeLit, ground, building } = ctx;
    const b = building(ID); if (!b) throw new Error('Kane Hall footprint missing');
    const ring = b.ring;
    // the Red Square front runs from the west corner A to the east corner B; the end faces go back (north) from them
    const iA = nearestIdx(ring, -1.4, -40.9), iB = nearestIdx(ring, 40.9, -19.1);
    const iAw = nearestIdx(ring, 5.3, -53.5), iBe = nearestIdx(ring, 47.3, -31.5);
    const A = ring[iA], B = ring[iB];
    const tx0 = B[0] - A[0], tz0 = B[1] - A[1], L = Math.hypot(tx0, tz0), tx = tx0 / L, tz = tz0 / L;
    const ox = -tz, oz = tx; // outward (toward Red Square) = kit +w
    const D = Math.hypot(ring[iAw][0] - A[0], ring[iAw][1] - A[1]); // block depth (~14 m, lidar agrees)
    const W2 = (u, w) => [A[0] + tx * u + ox * w, A[1] + tz * u + oz * w]; // local (u, w) -> world (x, z)
    const ROOF_ABS = 16.75;

    // floor of the arcade: just above the highest plaza point in front, so steps run down to the brick everywhere
    let gmax = -1e9, gmin = 1e9;
    for (let i = 0; i <= 16; i++) { const [x, z] = W2(-0.6 + (L + 1.2) * i / 16, 2.5); const g = ground(x, z); gmax = Math.max(gmax, g); gmin = Math.min(gmin, g); }
    const F = Math.max(b.y, gmax + 0.45);
    const HT = ROOF_ABS - F, HF = HT - 1.75, HS = 3.6, HW = HS + 2.75, HB = HW - 0.9;

    const conc = Kit(THREE), brick = Kit(THREE), glass = GlowKit(THREE);
    conc.uvs = 1 / 2.4; brick.uvs = 1 / 1.2;
    const lit = (j) => 0.16 + 0.26 * ctx.hash2(j * 7 + 3, 11);

    // ================= the concrete front block (local frame: u along the front, v above the arcade floor, w out)
    for (const k of [conc, glass]) k.frame(A[0], F, A[1], tx, tz);
    const pw = 1.1, NB = 9, sp = (L - pw) / NB, cP = (i) => pw / 2 + i * sp;
    const Ua = cP(1) - pw / 2, Ub = cP(8) + pw / 2; // inner ends of the two loggias
    // roof slab / fascia (its underside is the ceiling of every recess), roof membrane, rooftop plant strip
    conc.color(CONC); bx(conc, 0, L, HF, HT - 0.3, -D, 0, 'fkrlb');
    conc.color(ROOF); bx(conc, 0.35, L - 0.35, HT - 0.3, HT - 0.02, -D + 0.35, -0.35, 't');
    conc.color(CONC); bx(conc, 0, L, HT - 0.3, HT + 0.12, -0.35, 0, 'fkrlt'); bx(conc, 0, L, HT - 0.3, HT + 0.12, -D, -D + 0.35, 'fkrlt');
    bx(conc, 0, 0.35, HT - 0.3, HT + 0.12, -D + 0.35, -0.35, 'rlt'); bx(conc, L - 0.35, L, HT - 0.3, HT + 0.12, -D + 0.35, -0.35, 'rlt');
    conc.color(CONC_D); bx(conc, 6, 42, HT - 0.3, HT + 0.85, -8.5, -5.5);
    // platform under the arcade (shows at the ends where the plaza falls away)
    conc.color(PAVE); bx(conc, -0.6, L + 0.6, -2.5, 0, -D, 0.02, 'fkrlt');
    // piers: deep fins; the corner ones are the solid corner blocks of the end faces
    conc.color(CONC);
    for (let i = 0; i <= NB; i++) {
      const c = cP(i), corner = i === 0 || i === NB;
      bx(conc, c - pw / 2, c + pw / 2, 0, HF, corner ? -3.0 : -1.9, 0, 'fkrl');
      if (!corner) bx(conc, c - pw / 2, c + pw / 2, 0, HS, -4.2, -4.0, 'f'); // back wall of the arcade behind each pier
    }
    // bays
    for (let j = 0; j < NB; j++) {
      const a = cP(j) + pw / 2, e = cP(j + 1) - pw / 2, m = (a + e) / 2, loggia = j === 0 || j === NB - 1;
      // ground floor: recessed glazing and doors at the back of the arcade (end bays run on to the end walls)
      glass.glow(0.38).card(j === 0 ? 0.5 : a, j === NB - 1 ? L - 0.5 : e, 0, HS, -4.0, GZ.kdoor);
      if (!loggia) {
        conc.color(CONC); bx(conc, a, e, HS, HW - 0.3, -4.0, -1.05, 'fb');
        bx(conc, a, e, HW - 0.3, HW, -1.6, -0.75, 'ftb');
        glass.glow(lit(j)).card(a, e, HW, HF, -1.6, GZ.kup);
        bx(conc, m - 0.14, m + 0.14, HW, HF, -1.6, -0.95, 'frl');
      } else {
        conc.color(CONC); bx(conc, a, e, HS, HB, -1.2, -1.05, 'f'); // front of the loggia floor slab
        balustrade(conc, a, e, HB, 1.0, -1.05);
      }
    }
    // closed upper floor between the loggias: its end walls face into the loggias
    conc.color(CONC_D); bx(conc, Ua, Ub, HB, HF, -D, -1.6, 'rl');
    // the loggias and end faces (west: e = u, east: e = L - u; e grows into the building)
    for (const side of [-1, 1]) {
      const U = (e) => (side < 0 ? e : L - e);
      const eb = (e0, e1, v0, v1, w0, w1, faces) => { // box in end coordinates
        const f = side < 0 ? faces : faces.replace(/[rl]/g, (c) => (c === 'r' ? 'l' : 'r'));
        bx(conc, Math.min(U(e0), U(e1)), Math.max(U(e0), U(e1)), v0, v1, w0, w1, f);
      };
      const eIn = side < 0 ? Ua : L - Ub;
      conc.color(CONC);
      // loggia floor slab (its end face is the spandrel band of the end face; underside = ceiling of the ground floor)
      eb(0, eIn, HS, HB, -D, -1.05, 'krltb');
      // ground floor of the end face: solid wall with a passage opening (back part), dark recess behind
      eb(0, 0.5, 0, HS, -6.1, -3.0, 'lrk');
      eb(0, 0.5, 0, HS, -D, -12.7, 'lrf');
      eb(0, 2.6, 0, HS, -12.9, -12.7, 'f'); eb(0, 2.6, 0, HS, -6.1, -5.9, 'k');
      if (side < 0) glass.glow(0.4).cardNU(2.6, -12.7, -6.1, 0, HS, GZ.kdoor); else glass.glow(0.4).cardU(L - 2.6, -12.7, -6.1, 0, HS, GZ.kdoor);
      // back corner post of the loggia, the loggia's back wall and its balustrade along the end face
      eb(0, 0.8, HB, HF, -D, -D + 0.8, 'lfr');
      conc.color(CONC_D); eb(0.8, eIn, HB, HF, -D, -D + 0.3, 'f');
      conc.color(CONC);
      for (let q = 0; q < 2; q++) { // tall glazed doors in the loggia's inner wall
        const w0 = -D + 2.0 + q * 4.6, w1 = w0 + 3.0;
        if (side < 0) glass.glow(lit(q + 20)).cardNU(eIn - 0.02, w0, w1, HB, HB + 4.6, GZ.kup); else glass.glow(lit(q + 30)).cardU(L - eIn + 0.02, w0, w1, HB, HB + 4.6, GZ.kup);
      }
      // balustrade: rails across the end face (built along u, so do it in a rotated frame)
      {
        const k = conc, base = U(0.15);
        const P = (w) => W2(base, w);
        const p0 = P(-D + 0.8), p1 = P(-3.0);
        k.frame(p0[0], F, p0[1], p1[0] - p0[0], p1[1] - p0[1]);
        const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        // the kit's +w now runs along -u; the rail is symmetric, so one call serves both ends (centred 0.15 m inside)
        balustrade(k, 0, len, HB, 1.0, 0.15);
        k.frame(A[0], F, A[1], tx, tz);
      }
    }

    // ================= broad steps along the whole front, down to the plaza
    {
      const nS = Math.max(2, Math.round((F - gmin + 0.1) / 0.16)), rise = (F - (gmin - 0.1)) / nS, tread = 0.36;
      conc.color(0xb9b4aa);
      for (let s = 0; s < nS; s++) bx(conc, -0.6 - s * 0.1, L + 0.6 + s * 0.1, -(s + 1) * rise - 0.6, -s * rise, 0, (s + 1) * tread, 'fkrlt');
    }

    // ================= the brick mass behind (OSM outline minus the concrete block's three faces)
    const BASE_TOP = 15.8;
    // edge i runs ring[i] -> ring[i+1]; skip the three faces of the concrete block (found by their end points)
    const skip = new Set();
    const edgeIs = (i, p, q) => { const a = ring[i], c = ring[(i + 1) % ring.length]; return (a === p && c === q) || (a === q && c === p); };
    for (let i = 0; i < ring.length; i++) {
      if (edgeIs(i, A, B) || edgeIs(i, A, ring[iAw]) || edgeIs(i, B, ring[iBe])) skip.add(i);
    }
    const y0 = (b.y0 ?? b.y) - 1.5;
    brick.color(BRICK); extrudeRing(brick, ring, y0, BASE_TOP - 0.3, skip);
    conc.color(COPING); extrudeRing(conc, ring, BASE_TOP - 0.3, BASE_TOP + 0.05, skip);
    conc.color(ROOF); capRing(THREE, conc, ring, BASE_TOP);
    // raised roofs (lidar): ring clipped by rectangles, walls from the base roof up
    const rectUW = (u0, u1, n0, n1) => [W2(u0, -n0), W2(u1, -n0), W2(u1, -n1), W2(u0, -n1)];
    const levels = [
      { poly: rectUW(6, 48.5, D + 1.4, D + 7.5), top: 20.7 },        // raised strip behind the front block
      { poly: rectUW(-14, 14, D + 7.5, 62), top: 17.3 },              // rear auditorium roofs, west to east
      { poly: rectUW(14, 30.5, D + 7.5, 62), top: 18.4 },
      { poly: rectUW(30.5, 62, D + 7.5, 57), top: 19.3 },
      { poly: [[47, -29.9], [62, -27.2], [62, -18], [47, -18]], top: 25.0 }, // the brick stair tower east of the block
    ];
    for (const lv of levels) {
      const p = clipConvex(ring, lv.poly); if (p.length < 3) continue;
      brick.color(BRICK); extrudeRing(brick, p, BASE_TOP + 0.05, lv.top - 0.3);
      conc.color(COPING); extrudeRing(conc, p, lv.top - 0.3, lv.top + 0.05);
      conc.color(ROOF); capRing(THREE, conc, p, lv.top - 0.05);
    }

    // ================= rear outdoor staircase (photo "UW Kane Hall 03"; placed on the north face, inferred)
    {
      const iN0 = nearestIdx(ring, 21.7, -98.6), iN1 = nearestIdx(ring, 42.9, -92.8);
      const P = ring[iN0], Q = ring[iN1];
      // outward normal of this edge: away from the building centre
      let ex = Q[0] - P[0], ez = Q[1] - P[1]; const el = Math.hypot(ex, ez); ex /= el; ez /= el;
      let nx = -ez, nz = ex; if (nx * (P[0] - 25) + nz * (P[1] + 60) < 0) { nx = -nx; nz = -nz; }
      // kit frame: u along the edge, +w = outward; need (-tz, tx) = n  => t = (nz, -nx)
      const t0 = [nz, -nx], s0 = t0[0] * (Q[0] - P[0]) + t0[1] * (Q[1] - P[1]) >= 0 ? P : Q;
      const gy = Math.min(ground(P[0] + nx * 3, P[1] + nz * 3), ground(Q[0] + nx * 3, Q[1] + nz * 3));
      for (const k of [brick, conc, glass]) k.frame(s0[0], gy, s0[1], t0[0], t0[1]);
      const u0 = 4.5, bw = 4.4, lv = [4.4, 8.6], pc = [u0, u0 + bw, u0 + 2 * bw, u0 + 2 * bw + 7.5];
      brick.color(BRICK); conc.color(CONC);
      for (const c of pc) bx(brick, c - 0.8, c + 0.8, -0.5, BASE_TOP - gy - 0.3, 0, 1.6, 'fkrl');
      // two bays of balconies, then the stair bay
      for (let j = 0; j < 2; j++) {
        const a = u0 + j * bw + 0.8, e = u0 + (j + 1) * bw - 0.8;
        glass.glow(0.15).card(a, e, -0.3, lv[1] + 3, 0.03, GZ.dark);
        for (const v of lv) bx(conc, a, e, v - 1.1, v, 0.2, 1.4, 'fkrltb');
        glass.glow(0.3).card(a + 0.4, a + 1.4, 0, 2.3, 0.06, GZ.wood);
      }
      {
        const a = pc[2] + 0.8, e = pc[3] - 0.8;
        glass.glow(0.1).card(a, e, -0.3, lv[1] + 3, 0.03, GZ.dark);
        bx(conc, e - 1.5, e, lv[0] - 0.4, lv[0], 0.25, 1.45, 'fkrltb');    // landing at the first level
        bx(conc, a, e - 1.5, lv[1] - 1.1, lv[1], 0.2, 1.4, 'fkrltb');      // balcony above the flight
        bx(conc, a, e, lv[1] + 1.6, lv[1] + 3.2, 0.0, 1.6, 'fkrltb');     // deep lintel at the top of the recess
        const nS = Math.round(lv[0] / 0.18), r = lv[0] / nS, run = (e - 1.5 - a) / nS;
        conc.color(0xbcb7ad);
        for (let s = 0; s < nS; s++) bx(conc, a + s * run, e - 1.5, s * r - 0.3, (s + 1) * r, 0.25, 1.45, 'fklt');
        // sloped brick cheek wall in front of the flight, with a concrete cap
        brick.color(BRICK); bx(brick, a, e, -0.5, 1.0, 1.45, 1.75, 'fkrlt');
      }
    }

    // ================= west side: deep recessed entrance in the brick (photo "UW Kane Hall 04"; position inferred)
    {
      const P = ring[nearestIdx(ring, 0.8, -57)], Q = ring[nearestIdx(ring, 0.8, -71.9)];
      let ex = Q[0] - P[0], ez = Q[1] - P[1]; const el = Math.hypot(ex, ez); ex /= el; ez /= el;
      let nx = -ez, nz = ex; if (nx * (P[0] - 25) + nz * (P[1] + 60) < 0) { nx = -nx; nz = -nz; }
      const t0 = [nz, -nx], s0 = t0[0] * (Q[0] - P[0]) + t0[1] * (Q[1] - P[1]) >= 0 ? P : Q;
      const along = (s0 === P ? 1 : -1);
      const cu = along > 0 ? 6.5 : el - 6.5;
      const gx = s0[0] + t0[0] * cu + nx * 2, gz = s0[1] + t0[1] * cu + nz * 2, gy = ground(gx, gz);
      for (const k of [brick, conc, glass]) k.frame(s0[0], gy, s0[1], t0[0], t0[1]);
      const w = 4.6, top = BASE_TOP - gy - 0.3;
      brick.color(BRICK);
      bx(brick, cu - w / 2 - 1.2, cu - w / 2, -0.5, top, 0, 1.4, 'fkrl'); bx(brick, cu + w / 2, cu + w / 2 + 1.2, -0.5, top, 0, 1.4, 'fkrl');
      bx(brick, cu - w / 2, cu + w / 2, 8.2, top, 0, 1.4, 'fb');
      conc.color(CONC); bx(conc, cu - w / 2, cu + w / 2, 7.4, 8.2, 0.2, 1.4, 'fb');
      glass.glow(0.45).card(cu - w / 2, cu + w / 2, 2.6, 7.4, 0.02, GZ.kup);
      glass.glow(0.35).card(cu - 1.3, cu + 1.3, 0, 2.6, 0.02, GZ.wood);
      glass.glow(0.1).card(cu - w / 2, cu - 1.3, 0, 2.6, 0.02, GZ.dark); glass.glow(0.1).card(cu + 1.3, cu + w / 2, 0, 2.6, 0.02, GZ.dark);
    }

    // ================= meshes (3 draw calls)
    const concMat = makeLit({ map: concreteTex(THREE), vcol: true });
    const brickMat = makeLit({ map: brickTex(THREE), vcol: true, gradient: { bottom: 0xe2dad2, top: 0xffffff, y: [b.y, b.y + 12] } });
    const glassMat = makeLit({ map: glazeAtlas(THREE), vcol: true, emit: true });
    const gm = new THREE.Mesh(glass.geo(), glassMat); gm.userData.noCollide = true;
    const meshes = [new THREE.Mesh(conc.geo(), concMat), new THREE.Mesh(brick.geo(), brickMat), gm];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    return { tris: conc.count() + brick.count() + glass.count(), calls: 3 };
  },
};
