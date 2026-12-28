// Foster School of Business: the brick halls. PACCAR Hall (LMN Architects, 2010; OSM w135677815) and Dempsey Hall
// (LMN, 2012; OSM w222831274). src/landmarks/foster.js keeps drawing PACCAR's south entrance (the glass pavilion in
// the notch between the wings, the wood-soffit canopy, the cantilevered glass box on the SE wing's end, the steps and
// the "PACCAR HALL" lettering); this module draws everything else around it.
// Photos used (labs/ref/paccar, labs/ref/dempsey; Commons): "Paccar Hall.jpg" (the long SW face: orange-tan brick,
// ground and second floor windows in projecting dark metal box hoods on a ~3.2 m bay, third and fourth floor narrow
// windows at twice that rhythm with two horizontal sun blades each, tall narrow slot windows on the top floor, a blank
// brick zone at the SE end holding a full-height glazed window column with sun blades and a louvre at the top, dark
// metal coping, the two-storey steel loggia round the corner), "Univ of Wash Paccar Hall 01..05", "Paccar Hall during
// Fall Quarter", "Brand new PACCAR Hall (5197233855)" (the south entrance: the tall free-standing brick pylon in front
// of the glass, rising to the canopy; the terrace with a rail and potted conical evergreens on top of the two-storey
// glazing), "The Oldest and Newest Buildings on Campus (5197235151)" (that terrace beside a brick wall with a stacked
// window column with deep blades), "Univ of Wash Denny Hall & PACCAR Hall 01"; "Dempsey Hall.jpg" (four storeys of
// brick with dark coping: louvred top-floor windows, two-pane windows with two sun blades on floors 2-3, wide dark
// ground-floor windows under thin hoods, a two-storey wrap-around corner window with deep blades at the south corner,
// a stair column of narrow glazing with many blades, "DEMPSEY HALL" metal letters by the corner). Satellite (Esri World
// Imagery) for the roofs: PACCAR's white membrane, the glazed strip down its middle, a dark screened plant area at the
// SW wing's south end; Dempsey's two roof levels (the lidar part w222831274:l0 is the taller SE strip) and its rooftop
// units.
// Heights: world.json lidar. PACCAR: five storeys of 4.4 m above the pad (foster.js uses the same floor lines), roof
// 38.6, coping 39.4; a lower ground floor shows where the ground drops to the north-east and south-east. Dempsey:
// floors of 4.1 m from 11.2, the SE strip four storeys (coping 28.5, lidar 28.5), the NW strip three (23.9, lidar 23.7).
// Inferred (no photo): the NE (courtyard) and NW faces of PACCAR (the SW face's rhythm without the sun blades on the
// NE), the SE wing's end face behind the glass box, the notch walls above the pavilion (glass curtain wall on C-B, a
// bladed window column on B-A), the width of the central skylight, the plant screen's size; Dempsey's NW, NE and most
// of the SE face beyond the first 16 m (the photographed rhythm repeated), the link to PACCAR and its doors.
import { Kit, capRing, brickTex } from './suzzallo.js';
import { GlassKit, pip, splitRing, edgeGround, wallQ } from './hub.js';
import { bx, nearestIdx } from './kane.js';

const PACCAR = 'w135677815', DEMPSEY = 'w222831274';
const BRICK_P = 0xbb7c55, BRICK_D = 0xb46e4c, METAL = 0x3a3e43, COPING = 0x45494e, ROOF = 0xbcbab4, ROOF_D = 0x8e8b85;
const SCREEN = 0x5d6064, GREEN = 0x3f5a2e, STEEL = 0x33373c;

// ---------------------------------------------------------------- window atlas (512 x 256, alpha only in the lettering)
const AW = 512, AH = 256;
const ar = (x0, y0, x1, y1) => [x0 / AW, 1 - y1 / AH, x1 / AW, 1 - y0 / AH];
const A = {
  win2: ar(0, 0, 64, 96),      // two panes + transom, dark grey frame
  win1: ar(64, 0, 96, 128),    // narrow single pane + transom
  slot: ar(96, 0, 128, 128),   // top-floor slot window
  louv: ar(128, 0, 192, 64),   // louvre panel
  gwin: ar(128, 64, 256, 128), // wide ground-floor window
  cw: ar(256, 0, 384, 128),    // curtain wall / window column glazing
  sky: ar(384, 0, 448, 64),    // skylight glass
  door: ar(448, 0, 512, 96),   // dark metal door pair
  text: ar(0, 160, 512, 224),  // DEMPSEY HALL
};
let atlasCache = null;
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function atlas(THREE) {
  if (atlasCache) return atlasCache;
  const c = document.createElement('canvas'); c.width = AW; c.height = AH;
  const x = c.getContext('2d'), r = prng(61);
  x.clearRect(0, 0, AW, AH);
  const F = '#34383d';
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const glass = (a, b, w, h, top = '#6f8796', bot = '#202a33') => {
    const g = x.createLinearGradient(a, b, a + w * 0.3, b + h); g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(a, b, w, h);
    x.fillStyle = 'rgba(210,225,235,0.12)'; x.beginPath(); x.moveTo(a, b + h * 0.6); x.lineTo(a + w * 0.7, b); x.lineTo(a + w, b); x.lineTo(a + w, b + h * 0.1); x.lineTo(a, b + h * 0.95); x.closePath(); x.fill();
    for (let i = 0; i < 3; i++) R(`rgba(230,205,160,${0.04 + r() * 0.07})`, a + r() * (w - 6), b + h * 0.45 + r() * h * 0.4, 5, 6); // interior hints
  };
  // win2
  R(F, 0, 0, 64, 96); glass(4, 4, 27, 66); glass(34, 4, 26, 66, '#64808f'); glass(4, 74, 56, 18, '#3c4a55', '#1c242c');
  // win1
  R(F, 64, 0, 32, 128); glass(67, 3, 26, 92); glass(67, 99, 26, 26, '#3c4a55', '#1c242c');
  // slot
  R(F, 96, 0, 32, 128); glass(99, 3, 26, 122, '#5d7483', '#1a2229');
  // louvre
  R(F, 128, 0, 64, 64); R('#24282c', 132, 4, 56, 56); for (let j = 0; j < 9; j++) { R('#555a60', 132, 6 + j * 6, 56, 3); R('#6a7076', 132, 6 + j * 6, 56, 1); }
  // gwin
  R(F, 128, 64, 128, 64); for (let i = 0; i < 3; i++) glass(132 + i * 41, 68, 38, 56, '#4d606c', '#161c22');
  // curtain wall: 4 x 4 panes, slim dark mullions
  R('#2e3237', 256, 0, 128, 128);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) glass(258 + i * 32, 2 + j * 32, 29, 29, j < 2 ? '#7f97a4' : '#5f7886', '#263039');
  // skylight
  R('#4a5258', 384, 0, 64, 64); for (let i = 0; i < 4; i++) glass(386 + i * 16, 2, 14, 60, '#9fb6c2', '#4d626e');
  // door
  R('#2c3034', 448, 0, 64, 96); glass(452, 4, 26, 30, '#41505a', '#1b2228'); glass(482, 4, 26, 30, '#41505a', '#1b2228'); R('#3a3f44', 452, 38, 26, 56); R('#3a3f44', 482, 38, 26, 56); R('#9a9ea2', 474, 60, 2, 12); R('#9a9ea2', 484, 60, 2, 12);
  // lettering: dark bronze-grey caps on transparent
  x.fillStyle = '#2f2d2a'; x.textAlign = 'center'; x.textBaseline = 'middle';
  { let fs = 46; const set = () => { x.font = `bold ${fs}px "Chakra Petch", Arial, sans-serif`; x.letterSpacing = `${Math.round(fs * 0.18)}px`; };
    set(); while (x.measureText('DEMPSEY HALL').width > 490 && fs > 12) { fs -= 2; set(); }
    x.fillText('DEMPSEY HALL', 256, 193); x.letterSpacing = '0px'; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return (atlasCache = t);
}

// ---------------------------------------------------------------- facade helpers
// frame every kit on edge p->q of `ring` with u along the edge and +w pointing out of the ring
function frameEdge(kits, ring, p, q) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / L, tz = (q[1] - p[1]) / L;
  const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
  const out = !pip(mx - tz * 0.2, mz + tx * 0.2, ring);
  const o = out ? p : q, sx = out ? tx : -tx, sz = out ? tz : -tz;
  for (const k of kits) k.frame(o[0], 0, o[1], sx, sz);
  return { L, o, sx, sz, uOf: (x, z) => (x - o[0]) * sx + (z - o[1]) * sz, at: (u, w = 0) => [o[0] + sx * u - sz * w, o[1] + sz * u + sx * w] };
}
// window opening: reveals (brick jambs + head, metal sill), the glazing card, and its sun shading
function opening(K, o) {
  const { u0, u1, v0, v1 } = o, d = o.d ?? 0.2, b = K.brick, m = K.metal;
  if (!o.noL) b.quad([u0, v0, 0], [u0, v0, -d], [u0, v1, -d], [u0, v1, 0]);
  if (!o.noR) b.quad([u1, v0, -d], [u1, v0, 0], [u1, v1, 0], [u1, v1, -d]);
  b.quad([u0, v1, -d], [u1, v1, -d], [u1, v1, 0], [u0, v1, 0]);
  m.color(METAL); m.quad([u0, v0, 0], [u1, v0, 0], [u1, v0, -d], [u0, v0, -d]);
  const cu0 = o.noL ? u0 + d : u0, cu1 = o.noR ? u1 - d : u1;
  K.glass.lit(o.glow ?? 0, () => K.glass.card(cu0, cu1, v0, v1, -d, A[o.tex || 'win2']));
  const e = 0.1;
  m.color(METAL);
  switch (o.deco) {
    case 'hood': // PACCAR's lower floors: a thin projecting box frame, top and sides
      bx(m, u0 - e, u1 + e, v1, v1 + 0.09, -0.02, 0.5, 'fkrltb');
      bx(m, u0 - e, u0 - 0.03, v0 - 0.05, v1, -0.02, 0.5, 'frlb'); bx(m, u1 + 0.03, u1 + e, v0 - 0.05, v1, -0.02, 0.5, 'frlb');
      bx(m, u0 - e, u1 + e, v0 - 0.08, v0, -0.02, 0.5, 'frltb');
      break;
    case 'hood1': // thin hood over a wide window
      bx(m, u0 - e, u1 + e, v1, v1 + 0.08, -0.02, 0.35, 'fkrltb'); break;
    case 'blade2': { // two horizontal sun blades: at the head and part way down
      const dp = o.dp ?? 0.5;
      for (const y of [v1 + 0.02, v0 + (v1 - v0) * 0.58]) bx(m, u0 - 0.12, u1 + 0.12, y, y + 0.07, -0.02, dp, 'fkrltb');
      if (o.fins) { bx(m, u0 - 0.12, u0 - 0.06, v0 + (v1 - v0) * 0.58, v1 + 0.09, -0.02, dp, 'frlb'); bx(m, u1 + 0.06, u1 + 0.12, v0 + (v1 - v0) * 0.58, v1 + 0.09, -0.02, dp, 'frlb'); }
      break;
    }
    case 'column': // full-height glazed column: a blade every `step`
      for (let y = v0 + o.step; y < v1 - 0.3; y += o.step) bx(m, u0 - 0.15, u1 + 0.15, y, y + 0.08, -0.02, o.dp ?? 0.55, 'fkrltb');
      bx(m, u0 - 0.15, u1 + 0.15, v1, v1 + 0.1, -0.02, o.dp ?? 0.55, 'fkrltb');
      break;
  }
}
// brick face from yb to yt with holes for the openings; then the openings; then the coping
function face(K, E, yb, yt, ops, uo = 0, coping = true) {
  const vs = new Set([yb, yt]); for (const o of ops) { vs.add(o.v0); vs.add(o.v1); }
  const V = [...vs].filter((v) => v >= yb && v <= yt).sort((a, b) => a - b);
  for (let i = 0; i + 1 < V.length; i++) {
    const va = V[i], vb = V[i + 1]; if (vb - va < 1e-3) continue;
    const cuts = ops.filter((o) => o.v0 <= va + 1e-4 && o.v1 >= vb - 1e-4).map((o) => [o.u0, o.u1]).sort((a, b) => a[0] - b[0]);
    let u = 0;
    for (const [a, b] of cuts) { if (a > u + 1e-3) wallQ(K.brick, u, a, va, vb, 0, uo); u = Math.max(u, b); }
    if (E.L > u + 1e-3) wallQ(K.brick, u, E.L, va, vb, 0, uo);
  }
  for (const o of ops) opening(K, o);
  if (coping) { K.metal.color(COPING); bx(K.metal, -0.04, E.L + 0.04, yt, yt + 0.1, -0.3, 0.06, 'fkrlt'); }
}
// evenly spaced bay centres between m0 and L - m1, about `bay` apart
function centres(L, m0, m1, bay) { const n = Math.max(0, Math.round((L - m0 - m1) / bay)); const s = n ? (L - m0 - m1) / n : 0; return { s, c: Array.from({ length: n }, (_, i) => m0 + s * (i + 0.5)) }; }

// ---------------------------------------------------------------- module
export default {
  name: 'PACCAR Hall and Dempsey Hall',
  replaces: [PACCAR, DEMPSEY],
  build(ctx) {
    const { THREE, group, makeLit, ground, building, hash2 } = ctx;
    const brick = Kit(THREE), metal = Kit(THREE), glass = GlassKit(THREE);
    brick.uvs = 1 / 1.2;
    const K = { brick, metal, glass }, kits = [brick, metal, glass];
    const lit = (a, b) => { const h = hash2(a * 13 + 7, b * 31 + 3); return h < 0.3 ? 0.06 : 0.18 + h * 0.4; };
    let wid = 0;

    // ============================================================ PACCAR Hall
    const P = building(PACCAR);
    if (P) {
      brick.color(BRICK_P);
      const ring = P.ring, E = P.y, FH = 4.4, FL = (k) => E + FH * k, RY = E + 22.0, PT = RY + 0.75;
      const I = (x, z) => ring[nearestIdx(ring, x, z)];
      const pA = I(76.2, -306), pB = I(87.9, -317.3), pC = I(104.2, -300.7), pW = I(120.5, -316.5);
      const edgeOf = (p, q) => ring.findIndex((r, i) => (r === p && ring[(i + 1) % ring.length] === q) || (r === q && ring[(i + 1) % ring.length] === p));
      const eSW = edgeOf(pA, I(32.8, -350.1)), eBA = edgeOf(pB, pA), eCB = edgeOf(pC, pB), eSE = edgeOf(pW, pC);
      const eNE = [edgeOf(I(64.2, -380.1), I(93.2, -350.7)), edgeOf(I(90, -347.6), pW)];
      const eEnd = [edgeOf(I(32.8, -350.1), I(44.6, -361.6)), edgeOf(I(40.2, -366.1), I(56.5, -382))];
      let uo = 0;
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length];
        const Ed = frameEdge(kits, ring, p, q), L = Ed.L;
        const yb = edgeGround(ground, p, q, 8) - 1.0;
        const ops = [];
        // a field of bays: hooded windows on floors 0-1, paired bladed windows on 2-3, paired slots on 4
        const field = (m0, m1, blades) => {
          const { s, c } = centres(L, m0, m1, 3.2);
          for (const cc of c) {
            const [gx, gz] = Ed.at(cc, 1.0), g = ground(gx, gz);
            if (g < FL(0) - 2.6) { const v0 = Math.max(FL(-1) + 0.9, g + 0.45), v1 = FL(-1) + 3.5; if (v1 - v0 > 1.1) ops.push({ u0: cc - 0.85, u1: cc + 0.85, v0, v1, tex: 'win2', glow: lit(wid++, 1), deco: 'hood' }); }
            for (const k of [0, 1]) { const v0 = Math.max(FL(k) + 0.7, g + 0.45); if (FL(k) + 3.6 - v0 > 1.1) ops.push({ u0: cc - 0.85, u1: cc + 0.85, v0, v1: FL(k) + 3.6, tex: 'win2', glow: lit(wid++, 2), deco: 'hood' }); }
            for (const sgn of [-1, 1]) {
              const cx = cc + sgn * s / 4;
              for (const k of [2, 3]) ops.push({ u0: cx - 0.42, u1: cx + 0.42, v0: FL(k) + 0.9, v1: FL(k) + 3.5, tex: 'win1', glow: lit(wid++, 3), deco: blades ? 'blade2' : null, dp: 0.45 });
              ops.push({ u0: cx - 0.4, u1: cx + 0.4, v0: FL(4) + 0.5, v1: FL(4) + 3.9, tex: 'slot', glow: lit(wid++, 4) });
            }
          }
        };
        const fromA = (uA, a, b) => (uA < L / 2 ? [a, b] : [L - b, L - a]);
        if (i === eSW) {
          // the photographed face: blank brick zone at the A (south) end with the glazed window column, then the field
          const uA = Ed.uOf(pA[0], pA[1]);
          const [c0, c1] = fromA(uA, 3.6, 6.0);
          ops.push({ u0: c0, u1: c1, v0: FL(1) + 0.3, v1: FL(4) + 0.2, tex: 'cw', glow: lit(wid++, 5), deco: 'column', step: 2.2, d: 0.25 });
          ops.push({ u0: c0, u1: c1, v0: FL(4) + 0.2, v1: RY - 0.5, tex: 'louv', glow: 0, d: 0.25 });
          if (uA < L / 2) field(9.5, 1.5, true); else field(1.5, 9.5, true);
        } else if (i === eBA) {
          // SW wing's south end above the pavilion: a stacked window column with deep blades (photo: the terrace)
          ops.push({ u0: L / 2 - 1.3, u1: L / 2 + 1.3, v0: FL(3) + 0.05, v1: RY - 0.5, tex: 'cw', glow: lit(wid++, 6), deco: 'column', step: 2.2, dp: 0.8, d: 0.25 });
        } else if (i === eCB) {
          // inside wall of the notch above the pavilion: curtain wall under the canopy (photos: glass behind the canopy)
          ops.push({ u0: 0.4, u1: L - 0.4, v0: FL(3) + 0.05, v1: RY - 0.15, tex: 'cw', glow: lit(wid++, 7), d: 0.12 });
          metal.color(STEEL);
          for (let u = 0.4; u <= L - 0.39; u += (L - 0.8) / 7) bx(metal, u - 0.06, u + 0.06, FL(3), RY, -0.12, 0.25, 'fkrl');
          bx(metal, 0.4, L - 0.4, FL(4) - 0.25, FL(4) + 0.1, -0.12, 0.25, 'fktb');
        } else if (i === eSE) field(1.5, 1.5, true);
        else if (eNE.includes(i)) field(1.6, 1.6, false);
        else if (eEnd.includes(i)) field(1.4, 1.4, true);
        // (short jogs stay plain brick)
        face(K, Ed, yb, PT, ops, uo);
        uo += L;
      }
      // roof: membrane, the glazed strip down the middle (satellite), the plant screen at the SW wing's south end
      metal.color(ROOF); capRing(THREE, metal, ring, RY);
      const UV = (u, v) => [0.70711 * (u + v), 0.70711 * (u - v)]; // building axes: u to the SE, v to the NE
      const box = (k, u0, u1, v0, v1, y0, y1, faces = 'fkrlt') => { const o = UV(u0, v0); k.frame(o[0], 0, o[1], 0.70711, 0.70711); bx(k, 0, u1 - u0, y0, y1, -(v1 - v0), 0, faces); };
      // kit frame with t = SE: +w = (-tz, tx) = SW = -v, so v0..v1 maps to w = -(v - v0)
      metal.color(STEEL); box(metal, -226, -167, 284.6, 290.4, RY, RY + 0.9, 'fkrl');
      { const o = UV(-226, 284.6); glass.frame(o[0], 0, o[1], 0.70711, 0.70711); glass.lit(0.1, () => glass.quad([0, RY + 0.9, 0], [59, RY + 0.9, 0], [59, RY + 0.9, -5.8], [0, RY + 0.9, -5.8], [[A.sky[0], A.sky[1]], [A.sky[2], A.sky[1]], [A.sky[2], A.sky[3]], [A.sky[0], A.sky[3]]])); }
      metal.color(SCREEN); box(metal, -177, -166.5, 272.6, 282.8, RY, RY + 2.3, 'fkrl');
      metal.color(0x2a2c2f); box(metal, -176.8, -166.7, 272.8, 282.6, RY, RY + 0.4, 't');
      metal.color(0xd2d0ca); box(metal, -205, -197, 300, 306, RY, RY + 1.6); box(metal, -188, -183, 274, 279, RY, RY + 1.2);

      // the brick pylon in front of the entrance glass, up to the canopy (foster.js canopy underside: top - 1.2)
      {
        const ac = [pC[0] - pA[0], pC[1] - pA[1]], Lac = Math.hypot(ac[0], ac[1]), ux = ac[0] / Lac, uz = ac[1] / Lac;
        let ox = uz, oz = -ux; if (oz < 0) { ox = -ox; oz = -oz; } // out of the notch (south)
        const t = 0.3, cx = pA[0] + ac[0] * t + ox * 2.6, cz = pA[1] + ac[1] * t + oz * 2.6;
        const top = P.y + P.h - 1.2, gb = Math.min(ground(cx, cz), E) - 0.6;
        brick.frame(cx, 0, cz, ux, uz); bx(brick, -1.1, 1.1, gb, top, -0.75, 0.75, 'fkrlt');
        // terrace on top of the pavilion's glazing: steel rail along the front, potted conical evergreens
        const F = (p, k) => [p[0] + ox * k, p[1] + oz * k];
        const a = F(pA, 1.35), yT = E + 13.2;
        metal.frame(a[0], 0, a[1], ux, uz); metal.color(STEEL);
        bx(metal, 0.2, Lac - 0.2, yT + 1.0, yT + 1.08, -0.05, 0.05, 'fkrltb');
        for (let u = 0.2; u <= Lac; u += 1.8) bx(metal, u - 0.03, u + 0.03, yT, yT + 1.0, -0.03, 0.03, 'fkrl');
        for (const tt of [0.12, 0.18, 0.48, 0.54]) {
          const u = Lac * tt; metal.color(0x5a5650); bx(metal, u - 0.35, u + 0.35, yT, yT + 0.6, -1.4, -0.7);
          metal.color(GREEN); metal.cyl(u, -1.05, 0.42, 0.0, yT + 0.6, yT + 2.5, 7, false);
        }
      }
    }

    // ============================================================ Dempsey Hall
    const D = building(DEMPSEY);
    if (D) {
      brick.color(BRICK_D);
      const ring = D.ring.map((p) => p.slice());
      const D0 = 11.2, FH = 4.1, DF = (k) => D0 + FH * k, RYt = DF(4), PTt = RYt + 0.9, RYl = DF(3), PTl = RYl + 0.4;
      // the taller SE strip (lidar part :l0): its NW boundary splits the NE end face
      const S = [131.5, -314.6], NWa = [120.4, -325.8], NWb = [165.2, -368.1];
      splitRing(ring, NWb, 1.0);
      const tallPoly = [NWb, [175.6, -357.5], S, NWa];
      const I = (x, z) => ring[nearestIdx(ring, x, z)];
      const pS = I(...S), pE = I(175.6, -357.5), pNa = I(...NWa), pNb = I(...NWb);
      let uo = 0;
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q = ring[(i + 1) % ring.length];
        const Ed = frameEdge(kits, ring, p, q), L = Ed.L;
        if (L < 0.3) continue;
        const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
        const tall = pip(mx + (pS[0] - mx) * 0.02, mz + (pS[1] - mz) * 0.02, tallPoly) || ((p === pS || q === pS) && (p === pE || q === pE || p === pNa || q === pNa));
        const yt = tall ? PTt : PTl, yb = edgeGround(ground, p, q, 8) - 1.0;
        const ops = [];
        const top = tall ? 4 : 3;
        const isSE = (p === pS && q === pE) || (p === pE && q === pS), isSW = (p === pS && q === pNa) || (p === pNa && q === pS);
        const uS = Ed.uOf(pS[0], pS[1]), fromS = (a, b) => (uS < L / 2 ? [a, b] : [L - b, L - a]);
        const bayRow = (m0, m1, opt = {}) => {
          const { c } = centres(L, m0, m1, opt.bay || 3.2);
          c.forEach((cc, j) => {
            const [gx, gz] = Ed.at(cc, 1.0), g = ground(gx, gz);
            if (!opt.noG && j % 2 === 0 && cc + 1.7 < L - 0.5 && cc - 1.7 > 0.5) { const v0 = Math.max(DF(0) + 0.6, g + 0.4); ops.push({ u0: cc - 1.7, u1: cc + 1.7, v0, v1: DF(0) + 3.0, tex: 'gwin', glow: lit(wid++, 11), deco: 'hood1' }); }
            for (let k = 1; k < Math.min(top, 3); k++) ops.push({ u0: cc - 0.75, u1: cc + 0.75, v0: DF(k) + 0.9, v1: DF(k) + 3.1, tex: 'win2', glow: lit(wid++, 12), deco: 'blade2', dp: 0.55, fins: true });
            if (top === 4 && !opt.noTop) ops.push({ u0: cc - 0.75, u1: cc + 0.75, v0: DF(3) + 1.0, v1: DF(3) + 2.9, tex: 'louv', glow: 0, d: 0.12 });
          });
        };
        const corner = () => { // two-storey wrap-around window at the south corner, deep blades
          const [a, b] = fromS(0, 2.6), atS = uS < L / 2;
          for (const k of [1, 2]) ops.push({ u0: a, u1: b, v0: DF(k) + 0.8, v1: DF(k) + 3.1, tex: 'cw', glow: lit(wid++, 13), deco: 'blade2', dp: 0.85, noL: atS, noR: !atS, d: 0.2 });
        };
        if (isSW) {
          corner();
          const ss = fromS(3.4, L - 0.6); const { c } = centres(ss[1] - ss[0], 0, 0, 3.1);
          for (const cc0 of c) { const cc = ss[0] + cc0; for (const k of [1, 2]) ops.push({ u0: cc - 0.75, u1: cc + 0.75, v0: DF(k) + 0.9, v1: DF(k) + 3.1, tex: 'win2', glow: lit(wid++, 14), deco: 'blade2', dp: 0.55, fins: true }); ops.push({ u0: cc - 0.75, u1: cc + 0.75, v0: DF(3) + 1.0, v1: DF(3) + 2.9, tex: 'louv', glow: 0, d: 0.12 }); }
          { const [a, b] = fromS(9.4, 13.6); ops.push({ u0: a, u1: b, v0: Math.max(DF(0) + 0.5, edgeGround(ground, Ed.at(a, 1), Ed.at(b, 1), 2) + 0.4), v1: DF(0) + 2.9, tex: 'gwin', glow: lit(wid++, 15), deco: 'hood1' }); }
          // DEMPSEY HALL letters over the ground floor by the corner
          const [a, b] = fromS(3.0, 7.4);
          glass.lit(0, () => glass.card(a, b, DF(0) + 3.25, DF(0) + 3.7, 0.03, A.text));
        } else if (isSE) {
          corner();
          { // the photographed first 16 m: two bladed windows, then the stair column, a door; top floor blank
            for (const [x0, x1] of [[3.6, 4.6], [5.4, 6.4]]) { const [a, b] = fromS(x0, x1); for (const k of [1, 2]) ops.push({ u0: a, u1: b, v0: DF(k) + 0.9, v1: DF(k) + 3.1, tex: 'win1', glow: lit(wid++, 16), deco: 'blade2', dp: 0.5 }); }
            const [g0, g1] = fromS(3.4, 6.8); ops.push({ u0: g0, u1: g1, v0: DF(0) + 0.6, v1: DF(0) + 3.0, tex: 'gwin', glow: lit(wid++, 17), deco: 'hood1' });
            const [s0, s1] = fromS(8.0, 9.3); ops.push({ u0: s0, u1: s1, v0: DF(0) + 0.3, v1: DF(3) + 3.4, tex: 'cw', glow: lit(wid++, 18), deco: 'column', step: 1.05, dp: 0.45, d: 0.18 });
            const [d0, d1] = fromS(10.2, 12.2); const gd = ground(...Ed.at((d0 + d1) / 2, 1)); ops.push({ u0: d0, u1: d1, v0: Math.max(gd, DF(0) - 0.9), v1: Math.max(gd, DF(0) - 0.9) + 2.6, tex: 'door', glow: 0.25, d: 0.15 });
          }
          if (uS < L / 2) bayRow(14.5, 1.6); else bayRow(1.6, 14.5);
        } else if (L > 12) bayRow(1.6, 1.6, { bay: 3.4 });
        else if (L > 5) {
          // the link's side faces toward PACCAR: glazed doors on the ground floor (inferred)
          const g = edgeGround(ground, p, q, 3);
          ops.push({ u0: L / 2 - 1.6, u1: L / 2 + 1.6, v0: Math.max(g, DF(0) - 0.8), v1: Math.max(g, DF(0) - 0.8) + 3.0, tex: 'cw', glow: lit(wid++, 19), d: 0.3, deco: 'hood1' });
          for (const k of [1, 2]) ops.push({ u0: L / 2 - 0.75, u1: L / 2 + 0.75, v0: DF(k) + 0.9, v1: DF(k) + 3.1, tex: 'win2', glow: lit(wid++, 20), deco: 'blade2', dp: 0.55 });
        }
        face(K, Ed, yb, yt, ops, uo);
        uo += L;
      }
      // the tall strip's NW wall above the lower roof (louvred top floor, inferred)
      {
        const Ed = frameEdge(kits, [...tallPoly], pNa, pNb), L = Ed.L, ops = [];
        // outward of the tall strip = toward the NW strip: frameEdge used the tall polygon, so +w points NW
        const { c } = centres(L, 2, 2, 3.4);
        for (const cc of c) ops.push({ u0: cc - 0.75, u1: cc + 0.75, v0: DF(3) + 1.0, v1: DF(3) + 2.9, tex: 'louv', glow: 0, d: 0.12 });
        face(K, Ed, PTl - 0.5, PTt, ops, 0);
      }
      metal.color(ROOF_D); capRing(THREE, metal, ring, RYl);
      metal.color(0x9b9892); capRing(THREE, metal, tallPoly, RYt);
      // rooftop units along the middle of the tall roof (satellite)
      {
        const a = [(S[0] + NWa[0]) / 2, (S[1] + NWa[1]) / 2], b = [(pE[0] + NWb[0]) / 2, (pE[1] + NWb[1]) / 2];
        const Lr = Math.hypot(b[0] - a[0], b[1] - a[1]);
        metal.frame(a[0], 0, a[1], b[0] - a[0], b[1] - a[1]); metal.color(0xc9c7c1);
        for (const t of [0.22, 0.4, 0.55, 0.72]) bx(metal, Lr * t - 0.8, Lr * t + 0.8, RYt, RYt + 1.3, -0.8, 0.8);
        metal.color(0xb7b4ad); bx(metal, Lr * 0.86 - 1.6, Lr * 0.86 + 1.6, RYt, RYt + 1.8, -1.6, 1.0);
      }
    }

    // ============================================================ meshes (3 draw calls for both buildings)
    const brickMat = makeLit({ map: brickTex(THREE), vcol: true, gradient: { bottom: 0xddd4cb, top: 0xffffff, y: [11, 22] } });
    const metalMat = makeLit({ vcol: true });
    const glassMat = makeLit({ map: atlas(THREE), vcol: true, emit: true, alphaTest: 0.5 });
    const bg = brick.geo();
    const gm = new THREE.Mesh(glass.geo(), glassMat); gm.userData.noCollide = true;
    const meshes = [new THREE.Mesh(bg, brickMat), new THREE.Mesh(metal.geo(), metalMat), gm];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    return { tris: brick.count() + metal.count() + glass.count(), calls: 3 };
  },
};
