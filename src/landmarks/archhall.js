// Architecture Hall (OSM w49888203): built for the 1909 Alaska-Yukon-Pacific Exposition as its Fine Arts Building
// (Howard & Galloway, Beaux-Arts), later the first home of chemistry ("Bagley Hall" until 1937), now architecture.
// Buff-tan brick with cream terra-cotta trim: a long two-storey front over a raised basement, giant brick pilasters
// with small Ionic caps between the bays, a central pavilion of four engaged brick Ionic columns, a full entablature
// (cream architrave, brick frieze pierced by small grilled vents, a deep cream cornice), and a raised attic over the
// pavilion carrying four big scroll blocks above the columns.
// Photos used (labs/ref/archhall): Commons "Univ of Wash Architecture Building 01.jpg" (the east front from Stevens
// Way: the pavilion, its columns and door with a segmental hood, tall dark-framed windows with lattice transoms, the
// diamond panels between the storeys, frieze vents, attic with scroll blocks, the stair up to the door),
// "Univ of Wash Architecture Building 02.jpg" (the long front from the NE, glazing seen on the roof),
// "Uw-architecture-hall-aype.jpg" (1909 postcard: whole front and the north end, five bays a side, end walls between
// pilasters without main-floor windows, basement exposed where the ground falls) and "Fine Arts Building, Alaska
// Yukon Pacific Exposition, Seattle, 1909 (AYP 102).jpeg" (the same from the NE: bay rhythm, the broad stair).
// World data: the outline is the main block (52 x 20 m) with the pavilion on the east front, a shallow projection on
// the west face and a square west wing; lidar gives the parapet at 12.7 m and a hipped roof 3.5 m above it (hidden
// from the street behind the parapet).
// Inferred (no photo): the west faces and the west wing (given the front's bay order), the roof covering (dark metal)
// and the skylight strip along the main ridge (glass is visible on the roof in photo 02, the 1909 building was a
// skylit gallery), the exact stair layout (the modern stair in photo 01 is simplified to two flights).
import { Kit, brickTex, ashlarTex } from './suzzallo.js';
import { edgeFrame, edgeGround, bays, GlassKit } from './hub.js';

const ID = 'w49888203';
const BRICK = 0xc6ab8f, BRICK2 = 0xbea387, TERRA = 0xdcd1ba, ROOF = 0x5c6164, DARK = 0x2b2c2d;

// ------------------------------------------------------------------ window / detail atlas (512 x 256), shared with bagley.js
const ap = (x0, y0, x1, y1) => [x0 / 512, 1 - y1 / 256, x1 / 512, 1 - y0 / 256];
export const AR = {
  win: ap(0, 0, 64, 144),       // AH main-floor window: dark frame, 2 sashes, diamond-lattice transom
  wide: ap(64, 0, 192, 96),     // AH tripartite upper window (pavilion)
  upper: ap(192, 0, 256, 88),   // AH upper window, 6 over 6
  door: ap(256, 0, 320, 176),   // AH glazed double door with lattice transom
  vent: ap(320, 0, 384, 24),    // terra-cotta frieze vent (grille)
  base: ap(320, 32, 384, 64),   // basement window with bars
  diamond: ap(320, 72, 384, 96),// terra-cotta diamond inlay (alpha outside)
  sky: ap(384, 0, 448, 64),     // skylight glazing
  steel: ap(448, 0, 512, 144),  // Bagley: steel sash, light frame, 3 x 6 panes with a transom bar
  tudor: ap(64, 104, 160, 230), // Bagley: cast-stone Tudor-arch doorway, oak doors
  steelW: ap(160, 104, 288, 200), // Bagley: wide 4-light steel window (pavilion)
  louvre: ap(288, 184, 352, 248), // dark louvre / vent
};
const cache = {};
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function archAtlas(THREE) {
  if (cache.atlas) return cache.atlas;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d'), r = prng(31);
  x.clearRect(0, 0, 512, 256);
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const glass = (X, Y, W, H) => {
    R('#2f3b44', X, Y, W, H);
    const g = x.createLinearGradient(X, Y, X + W * 0.6, Y + H); g.addColorStop(0, 'rgba(175,195,210,0.45)'); g.addColorStop(0.55, 'rgba(50,60,70,0.05)'); g.addColorStop(1, 'rgba(120,140,155,0.3)');
    x.fillStyle = g; x.fillRect(X, Y, W, H);
    for (let i = 0; i < W * H / 220; i++) R(`rgba(${r() < 0.5 ? '210,215,220' : '15,20,25'},${r() * 0.12})`, X + r() * (W - 5), Y + r() * (H - 5), 5, 4);
  };
  const grid = (X, Y, W, H, cols, rows, col, t) => { x.fillStyle = col; for (let i = 0; i <= cols; i++) x.fillRect(X + i * W / cols - t / 2, Y, t, H); for (let j = 0; j <= rows; j++) x.fillRect(X, Y + j * H / rows - t / 2, W, t); };
  const lattice = (X, Y, W, H, col, n) => { x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.strokeStyle = col; x.lineWidth = 1.6; const s = W / n; for (let k = -n; k <= 2 * n; k++) { x.beginPath(); x.moveTo(X + k * s, Y); x.lineTo(X + k * s + H, Y + H); x.stroke(); x.beginPath(); x.moveTo(X + k * s, Y + H); x.lineTo(X + k * s + H, Y); x.stroke(); } x.restore(); };
  const F = '#26282a';
  // AH main window
  glass(0, 0, 64, 144); lattice(4, 4, 56, 28, F, 4); grid(4, 36, 56, 104, 2, 4, F, 2.5); R(F, 0, 84, 64, 5);
  x.strokeStyle = F; x.lineWidth = 7; x.strokeRect(3, 3, 58, 138); R(F, 0, 32, 64, 5);
  // tripartite
  glass(64, 0, 128, 96); x.lineWidth = 6; x.strokeRect(67, 3, 122, 90); R(F, 64 + 28, 0, 6, 96); R(F, 64 + 94, 0, 6, 96); R(F, 64, 44, 128, 5);
  grid(70, 6, 22, 84, 1, 3, F, 2); grid(98, 6, 60, 84, 2, 3, F, 2); grid(164, 6, 22, 84, 1, 3, F, 2);
  // 6 over 6
  glass(192, 0, 64, 88); grid(195, 3, 58, 82, 3, 4, F, 2.5); x.strokeRect(195, 3, 58, 82); R(F, 192, 42, 64, 4);
  // door
  R('#3a3b3c', 256, 0, 64, 176); glass(262, 6, 52, 40); lattice(262, 6, 52, 40, F, 3); R(F, 256, 46, 64, 8);
  glass(262, 58, 24, 112); glass(290, 58, 24, 112); grid(262, 58, 24, 112, 1, 3, '#3a3b3c', 3); grid(290, 58, 24, 112, 1, 3, '#3a3b3c', 3);
  R('#3a3b3c', 262, 140, 52, 30); R('#c0b48a', 284, 110, 3, 10); R('#c0b48a', 290, 110, 3, 10);
  // vent
  R('#d8ceb6', 320, 0, 64, 24); R('#2a2a2a', 326, 5, 52, 14); lattice(326, 5, 52, 14, '#d8ceb6', 5);
  // basement window
  R('#1e2124', 320, 32, 64, 32); glass(324, 36, 56, 24); for (let i = 1; i < 7; i++) R('#3a3c3e', 324 + i * 8, 36, 2, 24); x.strokeStyle = '#d8ceb6'; x.lineWidth = 3; x.strokeRect(321, 33, 62, 30);
  // diamond inlay (alpha)
  x.strokeStyle = '#dcd2bb'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(352, 74); x.lineTo(380, 84); x.lineTo(352, 94); x.lineTo(324, 84); x.closePath(); x.stroke();
  R('#dcd2bb', 348, 81, 8, 6); R('#dcd2bb', 321, 82, 8, 4); R('#dcd2bb', 375, 82, 8, 4);
  // skylight
  R('#5d7380', 384, 0, 64, 64); { const g = x.createLinearGradient(384, 0, 448, 64); g.addColorStop(0, 'rgba(220,232,240,0.6)'); g.addColorStop(1, 'rgba(60,80,90,0.1)'); x.fillStyle = g; x.fillRect(384, 0, 64, 64); }
  grid(384, 0, 64, 64, 4, 2, '#3c4246', 3);
  // Bagley steel sash: light frame, 3 x 6 panes, transom bar
  glass(448, 0, 64, 144); const S = '#e4dfd3'; grid(450, 2, 60, 140, 3, 6, S, 2.5); x.strokeStyle = S; x.lineWidth = 5; x.strokeRect(450, 2, 60, 140); R(S, 448, 92, 64, 5);
  // Bagley Tudor-arch doorway: cast-stone surround (alpha outside the rect is opaque stone), oak doors, transom
  R('#d4c9b3', 64, 104, 96, 126); R('rgba(0,0,0,0.08)', 64, 104, 96, 6);
  const tud = (x0, x1, ys, ya, y1) => { const cx = (x0 + x1) / 2, w = x1 - x0; x.beginPath(); x.moveTo(x0, y1); x.lineTo(x0, ys); x.quadraticCurveTo(x0 + w * 0.05, ya + (ys - ya) * 0.25, x0 + w * 0.3, ya + (ys - ya) * 0.12); x.lineTo(cx, ya); x.lineTo(x1 - w * 0.3, ya + (ys - ya) * 0.12); x.quadraticCurveTo(x1 - w * 0.05, ya + (ys - ya) * 0.25, x1, ys); x.lineTo(x1, y1); x.closePath(); };
  tud(72, 152, 150, 114, 230); x.fillStyle = '#b9ad96'; x.fill();
  tud(80, 144, 156, 124, 230); x.fillStyle = '#1c1b1a'; x.fill();
  x.save(); tud(80, 144, 156, 124, 230); x.clip(); glass(80, 124, 64, 40); grid(80, 124, 64, 40, 4, 2, '#4a3a2a', 2.5);
  R('#6a4a2c', 82, 166, 29, 64); R('#6a4a2c', 113, 166, 29, 64); for (let j = 0; j < 4; j++) { R('#523820', 85, 172 + j * 14, 23, 10); R('#523820', 116, 172 + j * 14, 23, 10); } R('#c0a060', 108, 196, 3, 8); R('#c0a060', 113, 196, 3, 8);
  x.restore();
  // wide 4-light steel window
  glass(160, 104, 128, 96); grid(162, 106, 124, 92, 8, 6, S, 2.2); x.strokeStyle = S; x.lineWidth = 5; x.strokeRect(162, 106, 124, 92); R(S, 160, 168, 128, 4); R(S, 222, 104, 4, 96);
  // louvre
  R('#2a2c2e', 288, 184, 64, 64); for (let j = 0; j < 11; j++) R('#55585a', 288, 186 + j * 6, 64, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return (cache.atlas = t);
}

// heights above the pad (b.y)
const FL = 2.3;           // main floor (top of the stair, top of the water table)
const ARCH0 = 10.2, FRIEZE0 = 10.55, COR0 = 11.45, COR1 = 12.1, PAR1 = 12.7, ATTIC1 = 13.7, RISE = 3.5;

export default {
  name: 'Architecture Hall',
  replaces: [ID],
  build(ctx) {
    const { THREE, group, makeLit, building, ground } = ctx;
    const b = building(ID); if (!b) throw new Error('Architecture Hall footprint missing');
    const P = b.y;
    const ring = b.ring.map((p) => [p[0], p[1]]);
    const brick = Kit(THREE), terra = Kit(THREE), roof = Kit(THREE), plain = Kit(THREE), det = Kit(THREE), glass = GlassKit(THREE);
    brick.uvs = 1 / 1.15; const attic = brick; terra.uvs = 1 / 1.6; roof.uvs = 1 / 2;
    const rnd = prng(90210);
    const lit = () => (rnd() < 0.55 ? 0.14 + rnd() * 0.26 : 0.02);
    const kits = [brick, terra, plain, det, glass];
    const zoneOf = (mx, mz, L) => {
      if (mx > -76.5) return 'pav';
      if (mx > -79.5) return L > 6 ? 'front' : 'pavside';
      if (mx < -101.0 && L > 8) return 'wing';
      if (mx < -100.0) return 'stub';
      if (Math.abs(mz - 161.8) > 25) return 'end';
      return L > 6 ? 'rear' : 'stub';
    };
    const yy = (h) => P + h;
    // window with terra-cotta sill, jambs and lintel; glass card at w = 0.04 (the surround stands 0.1 proud)
    const winAt = (u, hw, v0, v1, rect, e = lit()) => {
      terra.color(TERRA);
      terra.box(u - hw - 0.16, u + hw + 0.16, v0 - 0.16, v0, 0, 0.16);           // sill
      terra.box(u - hw - 0.14, u - hw, v0, v1, 0, 0.1); terra.box(u + hw, u + hw + 0.14, v0, v1, 0, 0.1); // jambs
      terra.box(u - hw - 0.2, u + hw + 0.2, v1, v1 + 0.3, 0, 0.14);                // lintel
      glass.lit(e, () => glass.card(u - hw, u + hw, v0, v1, 0.04, rect));
    };
    // the shared entablature, water table and parapet along the current edge frame (0..L)
    const order = (L, top, ext = 0.0, fw = 0) => {
      terra.color(TERRA);
      terra.box(-ext, L + ext, yy(FL - 0.4), yy(FL), -0.02, 0.12);                         // water table
      terra.box(-ext, L + ext, yy(ARCH0), yy(FRIEZE0), -0.02, 0.14 + fw);                  // architrave
      terra.box(-ext - 0.2, L + ext + 0.2, yy(COR0), yy(COR0 + 0.25), -0.02, 0.32 + fw);   // bed moulding
      terra.box(-ext - 0.45, L + ext + 0.45, yy(COR0 + 0.25), yy(COR1), -0.02, 0.62 + fw); // corona
      if (top > COR1 + 0.1) { terra.box(-ext - 0.05, L + ext + 0.05, yy(top - 0.12), yy(top + 0.03), -0.3, 0.06); } // parapet coping
    };
    const pilaster = (u, gl, hw = 0.36, d = 0.2) => {
      brick.color(BRICK2); brick.box(u - hw, u + hw, gl, yy(ARCH0), 0, d, { skip: 'k' });
      terra.color(TERRA); terra.box(u - hw - 0.08, u + hw + 0.08, yy(FL - 0.4), yy(FL + 0.35), 0, d + 0.06); // base block on the water table
      terra.box(u - hw - 0.1, u + hw + 0.1, yy(ARCH0 - 0.45), yy(ARCH0), 0, d + 0.1);                       // Ionic cap (abacus + volutes)
      terra.box(u - hw - 0.16, u - hw + 0.04, yy(ARCH0 - 0.4), yy(ARCH0 - 0.15), 0, d + 0.12); terra.box(u + hw - 0.04, u + hw + 0.16, yy(ARCH0 - 0.4), yy(ARCH0 - 0.15), 0, d + 0.12);
    };
    let tris = 0, calls = 0;

    // ---------------------------------------------------------------- walls, edge by edge
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const L0 = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L0 < 0.3) continue;
      const zone = zoneOf((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, L0);
      const gmin = edgeGround(ground, p, q), y0 = gmin - 0.6;
      let ef; for (const k of kits) ef = edgeFrame(k, ring, p, q, 0);
      const L = ef.L, g = (u) => { const w = ef.at(Math.max(0, Math.min(L, u))); return ground(w[0], w[1]); };
      const top = PAR1;
      brick.color(i % 2 ? BRICK : BRICK2);
      { const s = brick.uvs; brick.quad([0, y0, 0], [L, y0, 0], [L, yy(top), 0], [0, yy(top), 0], [[i * 7 * s, y0 * s], [(i * 7 + L) * s, y0 * s], [(i * 7 + L) * s, yy(top) * s], [i * 7 * s, yy(top) * s]]); }
      order(L, top, 0, zone === 'pav' ? 0.35 : 0);
      if (zone === 'pav') {
        // ---- the pavilion: four engaged brick Ionic columns, door with a segmental hood, attic with scroll blocks
        const cols = [0, 1, 2, 3].map((k) => 1.05 + k * (L - 2.1) / 3);
        for (const cu of cols) {
          terra.color(TERRA);
          terra.box(cu - 0.66, cu + 0.66, yy(FL - 0.4), yy(FL + 0.3), -0.2, 1.0);                 // plinth
          terra.cyl(cu, 0.3, 0.62, 0.6, yy(FL + 0.3), yy(FL + 0.55), 12, false);                   // torus
          brick.color(BRICK2); brick.cyl(cu, 0.3, 0.5, 0.44, yy(FL + 0.55), yy(ARCH0 - 0.5), 12, false); // shaft
          terra.color(TERRA);
          terra.cyl(cu, 0.3, 0.46, 0.5, yy(ARCH0 - 0.62), yy(ARCH0 - 0.45), 12, false);           // necking
          terra.box(cu - 0.66, cu + 0.66, yy(ARCH0 - 0.45), yy(ARCH0 - 0.2), -0.25, 0.92);         // echinus + volutes
          terra.box(cu - 0.72, cu - 0.5, yy(ARCH0 - 0.55), yy(ARCH0 - 0.2), -0.25, 0.96); terra.box(cu + 0.5, cu + 0.72, yy(ARCH0 - 0.55), yy(ARCH0 - 0.2), -0.25, 0.96);
          terra.box(cu - 0.62, cu + 0.62, yy(ARCH0 - 0.2), yy(ARCH0), -0.25, 0.9);                 // abacus
        }
        for (const ru of [0.2, L - 0.2]) { brick.color(BRICK2); brick.box(ru - 0.2, ru + 0.2, gmin - 0.3, yy(ARCH0), 0, 0.15, { skip: 'k' }); }
        const gc = g(L / 2);
        // the three intercolumniations: door in the middle, windows either side
        for (let k = 0; k < 3; k++) {
          const u = (cols[k] + cols[k + 1]) / 2;
          if (k === 1) {
            // door: terra-cotta frame with consoles carrying a segmental hood
            terra.color(TERRA);
            terra.box(u - 1.25, u - 0.95, yy(FL), yy(FL + 4.5), 0, 0.18); terra.box(u + 0.95, u + 1.25, yy(FL), yy(FL + 4.5), 0, 0.18);
            terra.box(u - 1.45, u + 1.45, yy(FL + 4.5), yy(FL + 4.75), 0, 0.4);
            // segmental hood: a shallow arch of quads
            const n = 8, R0 = 1.55, sag = 0.55, y1 = yy(FL + 4.75);
            for (let j = 0; j < n; j++) {
              const a0 = -1 + 2 * j / n, a1 = -1 + 2 * (j + 1) / n;
              const h0 = sag * (1 - a0 * a0), h1 = sag * (1 - a1 * a1);
              terra.quad([u + a0 * R0, y1 + h0, 0.42], [u + a1 * R0, y1 + h1, 0.42], [u + a1 * R0, y1 + h1 + 0.22, 0.42], [u + a0 * R0, y1 + h0 + 0.22, 0.42]);
              terra.quad([u + a0 * R0, y1 + h0 + 0.22, 0.42], [u + a1 * R0, y1 + h1 + 0.22, 0.42], [u + a1 * R0, y1 + h1 + 0.22, 0], [u + a0 * R0, y1 + h0 + 0.22, 0]);
            }
            terra.box(u - 1.35, u + 1.35, y1, y1 + 0.22, 0, 0.42);
            det.card(u - 0.95, u + 0.95, yy(FL), yy(FL + 4.5), 0.05, AR.door);
            winAt(u, 1.4, yy(7.6), yy(9.55), AR.wide);
          } else {
            winAt(u, 0.85, yy(FL + 0.4), yy(FL + 3.9), AR.win);
            det.card(u - 0.85, u + 0.85, yy(6.75), yy(7.35), 0.03, AR.diamond);
            winAt(u, 1.4, yy(7.6), yy(9.55), AR.wide);
            if (g(u) < yy(FL - 1.1)) glass.lit(0.03, () => glass.card(u - 0.75, u + 0.75, Math.max(g(u) + 0.15, yy(FL - 1.3)), yy(FL - 0.55), 0.02, AR.base));
          }
          det.card(u - 0.6, u + 0.6, yy(FRIEZE0 + 0.25), yy(FRIEZE0 + 0.65), 0.04, AR.vent);
        }
        // attic: brick block standing back from the cornice, terra-cotta diamonds between the blocks, scroll blocks over the columns, cream coping
        attic.color(BRICK); attic.box(-0.15, L + 0.15, yy(COR1 - 0.1), yy(ATTIC1), -4.0, 0.15);
        terra.color(TERRA); terra.box(-0.3, L + 0.3, yy(ATTIC1), yy(ATTIC1 + 0.2), -4.15, 0.3);
        for (let k = 0; k < 3; k++) { const um = (cols[k] + cols[k + 1]) / 2; det.card(um - 1.3, um + 1.3, yy(ATTIC1 - 1.15), yy(ATTIC1 - 0.35), 0.17, AR.diamond); }
        for (const cu of cols) {
          terra.box(cu - 0.42, cu + 0.42, yy(COR1), yy(ATTIC1 + 0.45), 0.0, 0.62);
          terra.cyl(cu, 0.62, 0.3, 0.3, yy(ATTIC1 - 0.05), yy(ATTIC1 + 0.45), 8, true); // the scroll's curl, seen from the front
          terra.box(cu - 0.5, cu + 0.5, yy(COR1), yy(COR1 + 0.25), 0, 0.72);
        }
        // the stair: a broad lower flight and a narrower upper flight up to the door (simplified from photo 01)
        {
          const u = L / 2, gf = Math.min(g(u), ...[3, 6, 9].map((w) => { const pp = ef.at(u); return ground(pp[0] + ef.nx * w, pp[1] + ef.nz * w); }));
          const rise = yy(FL) - gf; const nUp = Math.max(1, Math.round(rise / 0.165)), hS = rise / nUp;
          terra.color(0xc9c1ae);
          for (let s = 0; s < nUp; s++) {
            const top2 = yy(FL) - s * hS, w1 = 0.45 + s * 0.34, hw = s < nUp - 3 ? 2.5 : 5.4;
            terra.box(u - hw, u + hw, top2 - hS - 0.02, top2, 0, w1, { skip: 'k' });
          }
          // stair cheeks (brick with cream caps) beside the upper flight
          const wEnd = 0.45 + (nUp - 3) * 0.34;
          for (const su of [u - 2.85, u + 2.85]) {
            brick.color(BRICK2);
            brick.quad([su + 0.15, gf - 0.3, wEnd], [su + 0.15, gf - 0.3, 0], [su + 0.15, yy(FL + 0.9), 0], [su + 0.15, gf + 3 * hS + 0.9, wEnd]);
            brick.quad([su - 0.15, gf - 0.3, 0], [su - 0.15, gf - 0.3, wEnd], [su - 0.15, gf + 3 * hS + 0.9, wEnd], [su - 0.15, yy(FL + 0.9), 0]);
            terra.color(TERRA); terra.quad([su - 0.2, yy(FL + 0.9), 0], [su - 0.2, gf + 3 * hS + 0.9, wEnd], [su + 0.2, gf + 3 * hS + 0.9, wEnd], [su + 0.2, yy(FL + 0.9), 0]);
            terra.quad([su - 0.2, gf + 3 * hS + 0.9, wEnd], [su - 0.2, gf - 0.3, wEnd], [su + 0.2, gf - 0.3, wEnd], [su + 0.2, gf + 3 * hS + 0.9, wEnd]);
          }
        }
        continue;
      }
      if (zone === 'pavside' || zone === 'stub') {
        if (L > 2) pilaster(L / 2, gmin - 0.3, 0.3, 0.14);
        continue;
      }
      // ---- the ranges: corner piers, giant pilasters between bays, two storeys of windows over a basement
      const blind = zone === 'end';
      const step = zone === 'end' ? 3.4 : 3.15;
      const bs = bays(L, step, zone === 'front' ? 1.0 : 1.05);
      // corner piers (doubled pilasters) at both ends of the long ranges and the ends
      for (const cu of [0.45, L - 0.45]) pilaster(cu, gmin - 0.3, 0.5, 0.24);
      for (let j = 0; j < bs.length - 1; j++) pilaster((bs[j] + bs[j + 1]) / 2, gmin - 0.3);
      for (const u of bs) {
        const gu = g(u);
        if (!blind) {
          if (yy(FL + 0.4) > gu + 0.3) winAt(u, 0.78, yy(FL + 0.4), yy(FL + 3.9), AR.win);
          det.card(u - 0.8, u + 0.8, yy(6.75), yy(7.35), 0.03, AR.diamond);
          winAt(u, 0.72, yy(7.6), yy(9.55), AR.upper);
        } else {
          // end walls: blind brick panels between the pilasters with a terra-cotta diamond (postcard)
          det.card(u - 0.8, u + 0.8, yy(6.75), yy(7.35), 0.03, AR.diamond);
          terra.color(TERRA); terra.box(u - 0.95, u + 0.95, yy(FL + 0.3), yy(FL + 0.45), 0, 0.08);
        }
        if (gu < yy(FL - 1.1)) glass.lit(0.03, () => glass.card(u - 0.7, u + 0.7, Math.max(gu + 0.15, yy(FL - 1.3)), yy(FL - 0.55), 0.03, AR.base));
        det.card(u - 0.55, u + 0.55, yy(FRIEZE0 + 0.25), yy(FRIEZE0 + 0.65), 0.04, AR.vent);
      }
    }

    // ---------------------------------------------------------------- roofs
    // flat deck behind the parapet (gutter strip and the small projections)
    {
      plain.frame(0, 0, 0, 1, 0); plain.color(0x77797a);
      const tr = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of tr) {
        const A = [ring[i0][0], yy(PAR1 - 0.35), ring[i0][1]], B = [ring[i1][0], yy(PAR1 - 0.35), ring[i1][1]], C = [ring[i2][0], yy(PAR1 - 0.35), ring[i2][1]];
        if ((B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]) < 0) plain.tri(A, B, C); else plain.tri(A, C, B);
      }
    }
    // hipped roofs (lidar: 3.5 m above the parapet line) over the main block and the west wing
    roof.frame(0, 0, 0, 1, 0); roof.color(ROOF);
    const xb0 = -97.9, xb1 = -78.7, zb0 = 136.2, zb1 = 187.5, ye = yy(PAR1 - 0.3);
    roof.hip(xb0, xb1, zb0, zb1, ye, RISE);
    roof.color(0x5f6467); roof.hip(-121.0, -101.6, 151.7, 171.0, ye, RISE * 0.9);
    // skylight strip down the main ridge (inferred): glass on both slopes near the ridge
    {
      glass.frame(0, 0, 0, 1, 0);
      const xm = (xb0 + xb1) / 2, half = (xb1 - xb0) / 2, s = RISE / half, d = 3.2, zs0 = zb0 + half + 1, zs1 = zb1 - half - 1;
      for (const sg of [-1, 1]) {
        const xa = xm, xc = xm + sg * d, ya = ye + RISE + 0.06, yc = ye + RISE - s * d + 0.06;
        const qd = sg > 0 ? [[xc, yc, zs0], [xa, ya, zs0], [xa, ya, zs1], [xc, yc, zs1]] : [[xa, ya, zs0], [xc, yc, zs0], [xc, yc, zs1], [xa, ya, zs1]];
        const r = AR.sky, n = 6;
        for (let k = 0; k < n; k++) {
          const z0 = zs0 + (zs1 - zs0) * k / n, z1 = zs0 + (zs1 - zs0) * (k + 1) / n;
          const Q = qd.map((p) => [p[0], p[1], p[2] === zs0 ? z0 : z1]);
          glass.lit(0.12, () => glass.quad(Q[0], Q[1], Q[2], Q[3], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]));
        }
      }
    }

    // ---------------------------------------------------------------- materials
    const brickMat = makeLit({ map: brickTex(THREE), vcol: true, gradient: { bottom: 0xddd6cc, top: 0xffffff, y: [P - 2, P + 8] } });
    const terraMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const roofMat = makeLit({ vcol: true });
    const plainMat = makeLit({ vcol: true });
    const atlas = archAtlas(THREE);
    const detMat = makeLit({ map: atlas, vcol: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const glassMat = makeLit({ map: atlas, vcol: true, emit: true });
    for (const [k, mat] of [[brick, brickMat], [terra, terraMat], [roof, roofMat], [plain, plainMat], [det, detMat], [glass, glassMat]]) {
      if (!k.count()) continue;
      const m = new THREE.Mesh(k.geo(), mat); m.matrixAutoUpdate = false; m.updateMatrix();
      if (k === det || k === glass || k === roof) m.userData.noCollide = true;
      group.add(m); tris += k.count(); calls++;
    }
    return { tris, calls };
  },
};
