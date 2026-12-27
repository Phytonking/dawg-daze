// The Liberal Arts Quadrangle's Collegiate Gothic halls: Savery (1917-20), Raitt (1916), Miller (1922), Gowen (1932)
// and Smith (1939). One parameterized hall builder (brick walls over a cast-stone base, stone window columns between
// piers, spandrel panels, cornice / parapet, truncated slate hips with copper ridges, wall gables, pinnacles) plus a
// per-hall spec for the parts that make each one look like itself.
//
// Footprints are the OSM outlines; wall heights are world.buildings[].h (lidar). Lidar roof forms: Miller hip from
// 16.5 m, rise 4.6 m, pitch 0.79; Gowen hip from 16.3 m, rise 6.6 m, pitch 1.04; Smith and Raitt read as "flat"
// (p75 20.1 / 18.4 m), i.e. steep slopes up to a broad flat deck, which is how all five are drawn (truncated hips).
//
// Photos used (Wikimedia Commons, saved in labs/ref/quad/):
//   Savery: "University of Washington - Savery Hall seen from diagonally across the Quad" (domed octagonal stone turret
//     at the inner corner where the main range meets the cross wing, steep green slate roofs with copper ridges,
//     stone-coped wall gables), "U Wash Quad cherry blossoms 09" (the turret rises full height from the ground in that
//     corner: tall lancets, open belfry, ribbed dome, finial), "University of Washington Savery Hall 01" and
//     "Philosophy Hall, University of Washington campus, Seattle, 1922 (COBB 345)" (the 1917 cross wing: grey-brown
//     brick, stone basement storey, grouped triple windows between stone pilasters, gablets on the parapet, the SE end
//     gable with diaper brickwork over a two-storey stone bay, a gabled entrance pavilion on the SW side),
//     "University of Washington Quad cherry blossoms 2014 - 01" (that SE end from the steps).
//   Raitt: "UDub Raitt Hall", "Unidentified building, The Quad, ..." and "Seattle - April 13, 2024 - 11" (GPS
//     47.657611 -122.307703, heading 58 deg: the SW end) - dark chocolate brick, pink-cream terracotta, basement + two
//     tall storeys of three-light transomed windows with carved diamond spandrels, a panelled parapet, green slate hip,
//     and the canted terracotta entrance bay with a Tudor arch and a small gable centred on the SW end.
//   Smith: "Smith Hall, University of Washington", "U Wash Quad cherry blossoms 02", "Seattle UW Neidkopf" - warm
//     red-orange brick with heavy quoined stone piers, tracery-headed windows, the big gabled pavilion with a canted
//     two-storey oriel at the NE end of the Quad front, stone-coped wall gables with pinnacles, green slate.
//   Miller: "U. of Wash Miller Hall 01/02", "Miller Hall 2004", "Seattle - April 13, 2024 - 12" (from the Quad):
//     same vocabulary as Smith, grey stone basement, diaper-patterned corner bay, gabled bay and gabled entrance bay
//     with an oriel over a Tudor arch near the NE end, gables along the front, gabled pavilion with oriel at the SW end.
//   Gowen: "U. of Wash Quad 04" and "Liberal Arts Quadrangle, University of Washington" (the big ornate stone gable
//     with a tall traceried window on the NE front, closing the SW end of the Quad), "20251022 144522 Gowen Hall, Smith
//     Hall - squirrel" (brown brick, multi-pane windows, round-arched basement windows).
// Inferred (not verifiable from the photos): the exact turret centre (fitted to the notch in the OSM outline), the
// count/positions of the small wall gables on Savery, Smith and Miller, Raitt's and Gowen's long-side window rhythm,
// Gowen's rear and pavilion roofs, window counts on the back sides, all interior-facing walls.
import { Kit, extrudeRing, capRing, brickTex, ashlarTex, slateTex } from './suzzallo.js';

// ---------------------------------------------------------------- atlas (windows + carved stone), 512 x 512
const AS = 512, ap = (x0, y0, x1, y1) => [x0 / AS, 1 - y1 / AS, x1 / AS, 1 - y0 / AS];
const AR = {
  win3: ap(0, 0, 128, 128), win1: ap(128, 0, 176, 128), trac: ap(176, 0, 224, 64), blind: ap(176, 64, 240, 128),
  lanc: ap(240, 0, 272, 128), door: ap(272, 0, 368, 128), bigw: ap(368, 0, 496, 256), diam: ap(0, 128, 128, 176),
  base: ap(128, 128, 192, 176), shield: ap(192, 128, 240, 192), rnd: ap(240, 128, 272, 192), diaper: ap(0, 256, 256, 512),
  loggia: ap(256, 256, 368, 512),
};
let atlasCache = null;
function quadAtlas(THREE) {
  if (atlasCache) return atlasCache;
  const c = document.createElement('canvas'); c.width = c.height = AS; const x = c.getContext('2d');
  let s = 77; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const ST = '#efebe4', STD = '#cfc9bf', FR = '#e6e2da';
  const glass = (x0, y0, w, h) => {
    const g = x.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, '#4a5a6a'); g.addColorStop(0.5, '#2a3440'); g.addColorStop(1, '#222a33');
    x.fillStyle = g; x.fillRect(x0, y0, w, h);
    x.fillStyle = 'rgba(190,205,220,0.18)'; x.fillRect(x0, y0, w * 0.45, h);
  };
  const muntins = (x0, y0, w, h, nx, ny, lw = 1.5) => { x.fillStyle = FR; for (let i = 1; i < nx; i++) x.fillRect(x0 + i * w / nx - lw / 2, y0, lw, h); for (let i = 1; i < ny; i++) x.fillRect(x0, y0 + i * h / ny - lw / 2, w, lw); };
  const arch = (x0, x1, ys, ya, y1) => { const cx = (x0 + x1) / 2; x.beginPath(); x.moveTo(x0, y1); x.lineTo(x0, ys); x.quadraticCurveTo(x0, ya + (ys - ya) * 0.2, cx, ya); x.quadraticCurveTo(x1, ya + (ys - ya) * 0.2, x1, ys); x.lineTo(x1, y1); x.closePath(); };
  // win3: three transomed lights in a stone frame
  x.fillStyle = ST; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 3; i++) { const lx = 5 + i * 40; glass(lx, 5, 38, 118); muntins(lx, 5, 38, 30, 3, 2); muntins(lx, 39, 38, 84, 3, 5); }
  x.fillStyle = ST; x.fillRect(4, 34, 120, 5);
  // win1: one tall light
  x.fillStyle = ST; x.fillRect(128, 0, 48, 128); glass(132, 4, 40, 120); muntins(132, 4, 40, 28, 2, 2); muntins(132, 36, 40, 88, 3, 6); x.fillStyle = ST; x.fillRect(132, 31, 40, 5);
  // trac: cusped pointed head over a light (stone with glazed openings)
  x.fillStyle = ST; x.fillRect(176, 0, 48, 64);
  arch(181, 219, 26, 4, 64); x.fillStyle = '#2a3440'; x.fill();
  x.fillStyle = ST; x.fillRect(198, 18, 4, 46); x.beginPath(); x.arc(200, 18, 7, 0, 7); x.lineWidth = 3; x.strokeStyle = ST; x.stroke();
  x.fillStyle = STD; x.fillRect(176, 60, 48, 4);
  // blind: stone spandrel with blind tracery arcading
  x.fillStyle = ST; x.fillRect(176, 64, 64, 64);
  for (let i = 0; i < 4; i++) { arch(179 + i * 15, 191 + i * 15, 84, 70, 124); x.strokeStyle = '#b9b2a6'; x.lineWidth = 2; x.stroke(); }
  x.fillStyle = '#d6d0c6'; x.fillRect(176, 64, 64, 3); x.fillRect(176, 125, 64, 3);
  // lanc: open belfry lancet (dark void, stone reveal)
  x.fillStyle = ST; x.fillRect(240, 0, 32, 128); arch(244, 268, 30, 4, 128); x.fillStyle = '#15171a'; x.fill();
  x.fillStyle = '#3a3a3a'; for (let y = 40; y < 128; y += 8) x.fillRect(246, y, 20, 3);
  // door: Tudor arch with a dark vestibule and lit doors
  x.fillStyle = ST; x.fillRect(272, 0, 96, 128);
  x.beginPath(); x.moveTo(280, 128); x.lineTo(280, 46); x.quadraticCurveTo(282, 22, 320, 12); x.quadraticCurveTo(358, 22, 360, 46); x.lineTo(360, 128); x.closePath();
  { const g = x.createLinearGradient(0, 12, 0, 128); g.addColorStop(0, '#0e0f12'); g.addColorStop(1, '#2a2622'); x.fillStyle = g; x.fill(); }
  x.fillStyle = '#5a4430'; x.fillRect(296, 70, 48, 58); x.fillStyle = '#c9b98a'; x.fillRect(300, 76, 18, 26); x.fillRect(322, 76, 18, 26);
  x.strokeStyle = '#d9d3c8'; x.lineWidth = 3; x.beginPath(); x.moveTo(276, 128); x.lineTo(276, 44); x.quadraticCurveTo(278, 16, 320, 6); x.quadraticCurveTo(362, 16, 364, 44); x.lineTo(364, 128); x.stroke();
  // bigw: tall pointed traceried window (Gowen's gable)
  x.fillStyle = ST; x.fillRect(368, 0, 128, 256);
  arch(374, 490, 80, 6, 250); x.fillStyle = '#28323d'; x.fill();
  x.save(); arch(374, 490, 80, 6, 250); x.clip();
  for (let yy = 6; yy < 250; yy += 9) for (let xx = 374; xx < 490; xx += 8) { const p = r(); x.fillStyle = p < 0.2 ? '#4a5868' : p < 0.3 ? '#5d5a66' : '#34404c'; x.fillRect(xx, yy, 7, 8); }
  x.restore();
  x.fillStyle = ST; for (const xx of [400, 428, 456]) x.fillRect(xx - 2, 70, 5, 180); x.fillRect(374, 150, 116, 5); x.fillRect(374, 200, 116, 4);
  x.strokeStyle = ST; x.lineWidth = 4; x.beginPath(); x.arc(432, 46, 16, 0, 7); x.stroke(); for (const xx of [414, 450]) { arch(xx - 14, xx + 14, 86, 62, 100); x.stroke(); }
  // diam: stone band with three carved diamonds (Raitt / Savery spandrels, parapet panels)
  x.fillStyle = ST; x.fillRect(0, 128, 128, 48);
  for (let i = 0; i < 3; i++) {
    const cx = 21 + i * 43, cy = 152; x.fillStyle = '#c4bdb2'; x.fillRect(cx - 19, 134, 38, 36);
    x.fillStyle = ST; x.beginPath(); x.moveTo(cx, 136); x.lineTo(cx + 16, cy); x.lineTo(cx, 168); x.lineTo(cx - 16, cy); x.closePath(); x.fill();
    x.fillStyle = '#b5ad9f'; x.beginPath(); x.moveTo(cx, 143); x.lineTo(cx + 8, cy); x.lineTo(cx, 161); x.lineTo(cx - 8, cy); x.closePath(); x.fill();
  }
  // base: basement window, four panes
  x.fillStyle = ST; x.fillRect(128, 128, 64, 48); glass(132, 132, 56, 40); muntins(132, 132, 56, 40, 4, 2);
  // shield: carved crest on a stone panel
  x.fillStyle = ST; x.fillRect(192, 128, 48, 64); x.fillStyle = '#c9c2b6'; x.beginPath(); x.moveTo(198, 136); x.lineTo(234, 136); x.lineTo(234, 160); x.quadraticCurveTo(232, 182, 216, 188); x.quadraticCurveTo(200, 182, 198, 160); x.closePath(); x.fill();
  x.fillStyle = '#ddd7cc'; x.fillRect(214, 140, 4, 40); x.fillRect(202, 156, 28, 4);
  // rnd: round-arched basement window
  x.fillStyle = ST; x.fillRect(240, 128, 32, 64); x.beginPath(); x.moveTo(244, 190); x.lineTo(244, 146); x.arc(256, 146, 12, Math.PI, 0); x.lineTo(268, 190); x.closePath(); x.save(); x.clip(); glass(244, 134, 24, 56); muntins(244, 140, 24, 50, 2, 4); x.restore();
  // diaper: lighter brick diamonds on transparent ground (alpha-tested overlay on a brick wall)
  x.clearRect(0, 256, 256, 256);
  x.strokeStyle = 'rgba(236,226,214,1)'; x.lineWidth = 11;
  for (let k = -4; k <= 4; k++) { x.beginPath(); x.moveTo(k * 64, 256); x.lineTo(k * 64 + 256, 512); x.stroke(); x.beginPath(); x.moveTo(k * 64 + 256, 256); x.lineTo(k * 64, 512); x.stroke(); }
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
  for (let yy = 256; yy < 512; yy += 8) for (let xx = 0; xx < 256; xx += 16) x.fillRect(xx + ((yy >> 3) % 2) * 8, yy + 6, 16, 2); // mortar joints cut through the bands
  x.globalCompositeOperation = 'source-over';
  // loggia: Savery's two-storey stone bay: tall mullioned lights with cusped heads over a carved base
  x.fillStyle = ST; x.fillRect(256, 256, 112, 256);
  for (let i = 0; i < 5; i++) {
    const lx = 262 + i * 20;
    arch(lx, lx + 16, 290, 274, 380); x.fillStyle = '#2a3440'; x.fill(); glass(lx, 290, 16, 90); muntins(lx, 290, 16, 90, 2, 5, 1);
    arch(lx, lx + 16, 404, 388, 478); x.fillStyle = '#2a3440'; x.fill(); glass(lx, 404, 16, 74); muntins(lx, 404, 16, 74, 2, 4, 1);
  }
  x.fillStyle = STD; x.fillRect(256, 382, 112, 4); x.fillRect(256, 480, 112, 4);
  for (let i = 0; i < 6; i++) x.fillRect(262 + i * 20 - 4, 486, 3, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return (atlasCache = t);
}
const DIAPER = 0xb8a496; // pale headers of the diaper brickwork (tints the overlay)
const EMIT = { win3: 1, win1: 1, trac: 0.7, blind: 0, lanc: 0, door: 0.8, bigw: 0.8, diam: 0, base: 1, shield: 0, rnd: 1, diaper: 0, loggia: 1 };

// ---------------------------------------------------------------- per-hall specs
// Hall frame: origin O, long axis D; hall-local (u, w): world = O + u*U + w*(U.z, -U.x).
// Heights are relative to the hall's pad. win: 'rect' (grouped three-light windows) | 'goth' (tracery-headed lights).
const HALLS = [
  { id: 'w26447622', name: 'Savery', O: [139.6, -151.3], D: [-1, 1],
    brick: 0x988478, trim: 0xd2cabb, base: 0xbdb5a6, slate: 0x5e7871, copper: 0x6aa592,
    B: 3.4, floors: [[3.9, 7.7], [8.5, 12.3], [13.1, 16.6]], eave: 18.4, top: 19.2, parapet: 'gablets', win: 'rect', bay: 5.4,
    roofs: [[0, 76, -21.6, -0.3, 1.0, 6.5], [73.5, 90.8, -28.8, 23.3, 1.0, 7.0]] },
  { id: 'w26447626', name: 'Raitt', O: [209.6, -219.1], D: [-1, 1],
    brick: 0x6b4a3e, trim: 0xdccdbd, base: 0xcdbfae, slate: 0x6a877c, copper: 0x6aa592,
    B: 3.0, floors: [[3.4, 7.6], [8.6, 12.8]], frieze: [12.9, 14.0], eave: 15.3, top: 16.6, parapet: 'panels', win: 'rect', bay: 5.6,
    roofs: [[0, 61.9, -23.0, 0, 1.0, 5.4]] },
  { id: 'w160546650', name: 'Miller', O: [280.7, -143.6], D: [-1, 1],
    brick: 0x9a5a40, trim: 0xd5c9b8, base: 0xa7a59e, slate: 0x5f7b76, copper: 0x62a08c,
    B: 3.4, floors: [[4.0, 7.7], [8.5, 12.1], [12.9, 15.6]], eave: 16.5, top: 16.5, parapet: null, win: 'goth', bay: 4.4, quoins: true,
    roofs: [[0, 57.5, -21.0, 0, 0.79, 4.6]] },
  { id: 'w118781383', name: 'Smith', O: [153.7, -49.2], D: [1, -1],
    brick: 0x985a42, trim: 0xd8cbbb, base: 0xbdb3a5, slate: 0x5e7a76, copper: 0x62a08c,
    B: 3.6, floors: [[4.2, 7.8], [8.6, 12.2], [13.0, 16.0]], eave: 16.8, top: 16.8, parapet: null, win: 'goth', bay: 4.4, quoins: true,
    roofs: [[0, 60.5, -21.8, 0, 1.2, 3.6]] },
  { id: 'w118781382', name: 'Gowen', O: [153.3, -7.7], D: [-1, -1],
    brick: 0x7a5142, trim: 0xd8c8b6, base: 0xc4b6a6, slate: 0x617a74, copper: 0x62a08c,
    B: 3.2, floors: [[3.8, 7.3], [8.1, 11.6], [12.4, 15.4]], eave: 16.3, top: 16.3, parapet: null, win: 'rect', bay: 5.0, baseWin: 'rnd',
    roofs: [[0, 54.2, -18.5, 0, 1.04, 6.6], [9.6, 25.2, -29.6, -17.0, 1.04, 5.0]] },
];

export default {
  name: 'Quad halls',
  replaces: HALLS.map((h) => h.id),
  build(ctx) {
    const { THREE, group, makeLit, building, ground } = ctx;
    const brk = Kit(THREE), stn = Kit(THREE), rf = Kit(THREE), win = Kit(THREE);
    brk.uvs = 1 / 1.2; stn.uvs = 1 / 2.4; rf.uvs = 1 / 1.3;
    const em = []; // per-vertex emission for the window kit
    const kits = [brk, stn, rf, win];
    const FR = (ox, oy, oz, tx, tz) => kits.forEach((k) => k.frame(ox, oy, oz, tx, tz));
    let litSeed = 1;
    const hsh = () => { litSeed = (litSeed * 16807) % 2147483647; return litSeed / 2147483647; };
    // a window/ornament card on the current frame (w = depth along the frame normal)
    const card = (u0, u1, v0, v1, w, rect, key, col = 0xf2eee8) => {
      win.color(col); win.card(u0, u1, v0, v1, w, rect);
      const e = EMIT[key] ? (hsh() < 0.55 ? EMIT[key] * (0.28 + hsh() * 0.14) : 0.03) : 0; // warm glow, about half the rooms lit
      for (let i = 0; i < 6; i++) em.push(e);
    };
    // pinnacle: square shaft + spire (stone)
    const pinn = (u, w, v0, h, s = 0.55) => { stn.box(u - s / 2, u + s / 2, v0, v0 + h * 0.45, w - s / 2, w + s / 2, { skip: 'B' }); stn.frustum(u, w, s * 0.62, s * 0.62, 0, 0, v0 + h * 0.45, v0 + h); };
    // truncated hip: slopes at pitch p from the eave rectangle up to rise hmax, flat deck on top, copper ridge trims
    const thip = (u0, u1, w0, w1, v0, p, hmax, copper) => {
      const du = u1 - u0, dw = w1 - w0, d = Math.min(hmax / p, du / 2, dw / 2), t = v0 + d * p;
      let a0 = u0 + d, a1 = u1 - d, b0 = w0 + d, b1 = w1 - d; if (a1 < a0) a0 = a1 = (u0 + u1) / 2; if (b1 < b0) b0 = b1 = (w0 + w1) / 2;
      rf.quad([u0, v0, w1], [u1, v0, w1], [a1, t, b1], [a0, t, b1]);
      rf.quad([u1, v0, w0], [u0, v0, w0], [a0, t, b0], [a1, t, b0]);
      rf.quad([u0, v0, w0], [u0, v0, w1], [a0, t, b1], [a0, t, b0]);
      rf.quad([u1, v0, w1], [u1, v0, w0], [a1, t, b0], [a1, t, b1]);
      if (a1 > a0 && b1 > b0) {
        const c = rf; c.color(0x6d716f); c.quad([a0, t, b1], [a1, t, b1], [a1, t, b0], [a0, t, b0]);
        c.color(copper); c.box(a0 - 0.12, a1 + 0.12, t - 0.05, t + 0.18, b1 - 0.12, b1 + 0.12); c.box(a0 - 0.12, a1 + 0.12, t - 0.05, t + 0.18, b0 - 0.12, b0 + 0.12);
        c.box(a0 - 0.12, a0 + 0.12, t - 0.05, t + 0.18, b0, b1); c.box(a1 - 0.12, a1 + 0.12, t - 0.05, t + 0.18, b0, b1);
      } else { rf.color(copper); if (a1 > a0) rf.box(a0 - 0.1, a1 + 0.1, t - 0.05, t + 0.2, b0 - 0.14, b0 + 0.14); else rf.box(a0 - 0.14, a0 + 0.14, t - 0.05, t + 0.2, b0 - 0.1, b1 + 0.1); }
      return t;
    };
    // gable roof with the ridge running along w (from w0 out to w1), eave at v0, rise h
    const gableW = (u0, u1, w0, w1, v0, h, copper) => {
      const um = (u0 + u1) / 2, t = v0 + h;
      rf.quad([u0, v0, w1], [u0, v0, w0], [um, t, w0], [um, t, w1]);
      rf.quad([u1, v0, w0], [u1, v0, w1], [um, t, w1], [um, t, w0]);
      rf.color(copper); rf.box(um - 0.12, um + 0.12, t - 0.12, t + 0.12, w0, w1);
    };

    let tris0 = 0;
    const stats = [];
    for (const H of HALLS) {
      const b = building(H.id); if (!b) { console.warn('quadhalls: missing', H.id); continue; }
      const ring = b.ring, pad = b.y, gl = Math.min(b.y0 ?? pad, pad) - 1.2 - pad; // base bottom (pad-relative), sunk into the slope
      const U = [H.D[0] / Math.hypot(...H.D), H.D[1] / Math.hypot(...H.D)];
      const at = (u, w) => [H.O[0] + u * U[0] + w * U[1], H.O[1] + u * U[1] - w * U[0]];
      let A = 0; for (let i = 0; i < ring.length; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length]; A += x0 * z1 - x1 * z0; }
      // outward-facing edge frames (u along the edge, +w out of the wall)
      const edges = ring.map((a, i) => {
        const c = ring[(i + 1) % ring.length]; const [p, q] = A > 0 ? [c, a] : [a, c];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]); return { i, p, q, L, tx: (q[0] - p[0]) / L, tz: (q[1] - p[1]) / L, res: [], blank: false };
      });
      // nearest edge to a hall-local point; returns the edge and the along-edge coordinate
      const E = (u, w) => {
        const [x, z] = at(u, w); let best = null, bd = 1e9;
        for (const e of edges) { const s = Math.max(0, Math.min(e.L, (x - e.p[0]) * e.tx + (z - e.p[1]) * e.tz)); const d = Math.hypot(e.p[0] + e.tx * s - x, e.p[1] + e.tz * s - z); if (d < bd) { bd = d; best = { e, t: s }; } }
        return best;
      };
      const onEdge = (e, y = pad) => FR(e.p[0], y, e.p[1], e.tx, e.tz);
      const eave = H.eave, top = H.top;
      // feature list (per hall); each reserves part of an edge so the generic bays leave room
      const feats = [];
      const reserve = (u, w, half) => { const r = E(u, w); r.e.res.push([r.t - half, r.t + half]); return r; };
      const blank = (u, w) => { E(u, w).e.blank = true; };
      const F = specFeatures(H.name);

      // ---------- body: stone base, brick walls, stone cornice, parapet, flat deck
      brk.color(H.brick); stn.color(H.base);
      extrudeRing(stn, ring, pad + gl, pad + H.B);
      extrudeRing(brk, ring, pad + H.B, pad + eave - 0.7);
      stn.color(H.trim); extrudeRing(stn, ring, pad + eave - 0.7, pad + top);
      stn.color(0x77736c); stn.uvs = 1 / 3; capRing(THREE, stn, ring, pad + eave - 0.05); stn.uvs = 1 / 2.4;
      // features first (they register reservations / blank walls)
      F.pre && F.pre({ E, reserve, blank, at });

      // ---------- generic facade bays on every edge
      for (const e of edges) {
        if (e.blank || e.L < 2.2) continue;
        onEdge(e, pad);
        const L = e.L;
        // corner quoins (alternating long / short stone blocks) at both ends
        stn.color(H.trim);
        for (let v = H.B, k = 0; v < eave - 1.0; v += 0.62, k++) {
          const wq = k % 2 ? 0.45 : 0.85;
          stn.box(0, Math.min(wq, L / 2), v, v + 0.56, 0, 0.05, { skip: 'klrtB' });
          stn.box(Math.max(L - wq, L / 2), L, v, v + 0.56, 0, 0.05, { skip: 'klrtB' });
        }
        if (L < 4.2) continue;
        const m = 1.2, n = Math.max(1, Math.round((L - 2 * m) / H.bay)), bw = (L - 2 * m) / n;
        for (let j = 0; j < n; j++) {
          const c = m + (j + 0.5) * bw;
          if (e.res.some(([r0, r1]) => c > r0 - bw * 0.35 && c < r1 + bw * 0.35)) continue;
          const gw = H.win === 'goth' ? Math.min(2.5, bw - 1.7) : Math.min(3.6, bw - 1.6); // window group width
          // stone window column, proud of the brick, basement to the top window head
          const ftop = H.floors[H.floors.length - 1][1] + 0.35;
          stn.color(H.trim); stn.box(c - gw / 2 - 0.2, c + gw / 2 + 0.2, H.B, ftop, 0, 0.08, { skip: 'kB' });
          // basement window
          if (H.B > 2.4) card(c - Math.min(1.3, gw / 2), c + Math.min(1.3, gw / 2), H.B - 2.2, H.B - 0.5, 0.06, AR[H.baseWin || 'base'], H.baseWin || 'base');
          H.floors.forEach(([v0, v1], fi) => {
            if (H.win === 'rect') card(c - gw / 2, c + gw / 2, v0, v1, 0.12, AR.win3, 'win3');
            else {
              const nl = gw > 2.7 ? 3 : 2, lw = gw / nl, top1 = fi === H.floors.length - 1;
              for (let l = 0; l < nl; l++) {
                const a = c - gw / 2 + l * lw;
                card(a + 0.04, a + lw - 0.04, v0, top1 ? v1 - 1.0 : v1, 0.12, AR.win1, 'win1');
                if (top1) card(a + 0.04, a + lw - 0.04, v1 - 1.0, v1, 0.12, AR.trac, 'trac');
              }
            }
            // spandrel panel up to the next floor
            const nx = H.floors[fi + 1];
            if (nx) card(c - gw / 2, c + gw / 2, v1, nx[0], 0.12, H.win === 'rect' ? AR.diam : AR.blind, H.win === 'rect' ? 'diam' : 'blind', H.trim);
          });
          if (H.frieze) card(c - gw / 2, c + gw / 2, H.frieze[0], H.frieze[1], 0.12, AR.diam, 'diam', H.trim);
          // piers between bays: quoined (Smith, Miller) - stone blocks on the brick
          if (H.quoins && j < n) {
            stn.color(H.trim);
            for (const pu of j === n - 1 ? [m + j * bw, m + (j + 1) * bw] : [m + j * bw]) {
              if (pu < 1.0 || pu > L - 1.0) continue;
              for (let v = H.B, k = 0; v < eave - 1.0; v += 0.62, k++) { const hw = k % 2 ? 0.28 : 0.5; stn.box(pu - hw, pu + hw, v, v + 0.56, 0, 0.07, { skip: 'kBt' }); }
            }
          }
          // parapet details
          if (H.parapet === 'panels') card(c - gw / 2, c + gw / 2, eave - 0.2, top - 0.05, 0.05, AR.diam, 'diam', H.trim);
          if (H.parapet === 'gablets') {
            for (const pu of [c - gw / 2 - 0.45, c + gw / 2 + 0.45]) { stn.color(H.trim); stn.tri([pu - 0.55, top, 0.0], [pu + 0.55, top, 0.0], [pu, top + 1.1, 0.0]); stn.tri([pu + 0.55, top, -0.3], [pu - 0.55, top, -0.3], [pu, top + 1.1, -0.3]); stn.quad([pu - 0.55, top, -0.3], [pu - 0.55, top, 0], [pu, top + 1.1, 0], [pu, top + 1.1, -0.3]); stn.quad([pu + 0.55, top, 0], [pu + 0.55, top, -0.3], [pu, top + 1.1, -0.3], [pu, top + 1.1, 0]); }
          }
        }
      }

      // ---------- roofs (hall frame: kit w = -hall w)
      const roofTops = [];
      for (const [u0, u1, w0, w1, p, hmax] of H.roofs) {
        FR(H.O[0], pad, H.O[1], U[0], U[1]); rf.color(H.slate);
        roofTops.push(thip(u0 - 0.3, u1 + 0.3, -w1 - 0.3, -w0 + 0.3, eave - 0.1, p, hmax, H.copper));
      }
      // ---------- hall-specific parts
      const api = {
        E, at, pad, H, eave, top, ground, onEdge, card, pinn, gableW, roofTops, gl,
        // wall gable rising from the eave on an edge: brick face, stone coping, finial, roof behind (ridge into the main roof)
        wallGable(u, w, wd, h, opt = {}) {
          const { e, t } = E(u, w); onEdge(e, pad); const v0 = opt.v0 ?? eave - 0.3, d0 = opt.d ?? 0;
          brk.color(H.brick); brk.tri([t - wd / 2, v0, d0], [t + wd / 2, v0, d0], [t, v0 + h, d0]);
          if (v0 > eave - 0.7) { const kk = opt.mat === 'stone' ? stn : brk; kk.color(opt.mat === 'stone' ? H.trim : H.brick); kk.box(t - wd / 2, t + wd / 2, eave - 0.7, v0, d0 - 0.3, d0, { skip: 'kB' }); }
          stn.color(H.trim);
          const cs = 0.45;
          for (const sg of [-1, 1]) {
            const O0 = [t + sg * (wd / 2 + 0.15), v0 - 0.1], Ap = [t, v0 + h + 0.2], [Lp, Rp] = sg < 0 ? [O0, Ap] : [Ap, O0], df = d0 + 0.12, db = d0 - 0.5;
            stn.quad([Lp[0], Lp[1], df], [Rp[0], Rp[1], df], [Rp[0], Rp[1] + cs, df], [Lp[0], Lp[1] + cs, df]);
            stn.quad([Lp[0], Lp[1] + cs, df], [Rp[0], Rp[1] + cs, df], [Rp[0], Rp[1] + cs, db], [Lp[0], Lp[1] + cs, db]);
            stn.box(O0[0] - 0.3, O0[0] + 0.3, v0 - 0.4, v0 + 0.25, d0 - 0.3, d0 + 0.2, { skip: 'k' }); // kneeler
          }
          stn.frustum(t, d0 - 0.1, 0.28, 0.28, 0, 0, v0 + h + 0.2, v0 + h + 1.4);
          if (opt.pinnacles) for (const sg of [-1, 1]) pinn(t + sg * (wd / 2 + 0.2), d0 - 0.1, v0 - 1.5, h * 0.7 + 1.5, 0.55);
          // roof behind
          rf.color(H.slate); const dep = opt.depth ?? (h / (opt.pitch ?? 1.0) + 1.2);
          gableW(t - wd / 2 - 0.1, t + wd / 2 + 0.1, d0 - dep, d0 - 0.1, v0, h - 0.15, H.copper);
          if (opt.win) opt.win(t, v0, d0, e);
          return { e, t };
        },
        // flat-fronted or canted bay (oriel / entrance bay) from v0 to v1, front width fw, depth dp; mat: 'stone' | 'brick'
        bay(u, w, fw, dp, v0, v1, opt = {}) {
          const { e, t } = E(u, w); onEdge(e, pad); const k = opt.mat === 'brick' ? brk : stn; if (v0 <= 0) v0 = gl; // down to the base bottom (no gap on sloping ground)
          k.color(opt.mat === 'brick' ? H.brick : H.trim);
          const c = opt.canted ? dp * 0.8 : 0; // canted sides
          const pL = [t - fw / 2 - c, 0], pFL = [t - fw / 2, dp], pFR = [t + fw / 2, dp], pR = [t + fw / 2 + c, 0];
          k.quad([pFL[0], v0, pFL[1]], [pFR[0], v0, pFR[1]], [pFR[0], v1, pFR[1]], [pFL[0], v1, pFL[1]]);
          k.quad([pL[0], v0, pL[1]], [pFL[0], v0, pFL[1]], [pFL[0], v1, pFL[1]], [pL[0], v1, pL[1]]);
          k.quad([pFR[0], v0, pFR[1]], [pR[0], v0, pR[1]], [pR[0], v1, pR[1]], [pFR[0], v1, pFR[1]]);
          // top cap and corbelled bottom
          k.quad([pL[0], v1, pL[1]], [pFL[0], v1, pFL[1]], [pFR[0], v1, pFR[1]], [pR[0], v1, pR[1]]);
          if (v0 > 0.5 && opt.corbel !== false) { stn.color(H.trim); stn.quad([pR[0], v0, pR[1]], [pFR[0], v0, pFR[1]], [pFL[0], v0, pFL[1]], [pL[0], v0, pL[1]]); stn.frustum(t, dp * 0.5, fw * 0.3, dp * 0.2, fw / 2, dp * 0.5, v0 - 0.9, v0, false); }
          if (opt.win) opt.win(t, dp, c, e);
          return { e, t, c };
        },
        steps(e, t, wd, dout, rise) {
          // steps from the local ground up to pad + rise in front of an entrance at along-edge t
          const P = (uu, ww) => [e.p[0] + e.tx * uu - e.tz * ww, e.p[1] + e.tz * uu + e.tx * ww];
          const [gx, gz] = P(t, dout + 2.2); const g = ground(gx, gz) - pad, topv = rise;
          if (topv - g < 0.15) return; const n = Math.max(2, Math.round((topv - g) / 0.17)), rs = (topv - g) / n;
          stn.color(0xc8c0b2); onEdge(e, pad);
          for (let s2 = 0; s2 < n; s2++) stn.box(t - wd / 2, t + wd / 2, g - 0.4, g + (s2 + 1) * rs, dout, dout + (n - s2) * 0.33, { skip: 'k' });
        },
      };
      F.post && F.post(api, { brk, stn, rf, win });
      const tr = brk.count() + stn.count() + rf.count() + win.count();
      stats.push(`${H.name} ${tr - tris0}`); tris0 = tr;
    }

    // ---------- meshes: 4 draw calls for all five halls
    const brickMat = makeLit({ map: brickTex(THREE), vcol: true, gradient: { bottom: 0xddd6ce, top: 0xffffff, y: [3, 16] } });
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true, side: THREE.DoubleSide }); // eaves overhang the stepped outlines: no see-through undersides
    const winMat = makeLit({ map: quadAtlas(THREE), vcol: true, alphaTest: 0.5, side: THREE.DoubleSide, emit: true });
    const wg = win.geo(); wg.setAttribute('aEmit', new THREE.Float32BufferAttribute(em, 1));
    const meshes = [new THREE.Mesh(brk.geo(), brickMat), new THREE.Mesh(stn.geo(), stoneMat), new THREE.Mesh(rf.geo(), roofMat), new THREE.Mesh(wg, winMat)];
    meshes[3].userData.noCollide = true; meshes[2].userData.noCollide = true;
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    if (location.search.includes('debug')) console.log('quadhalls tris', stats.join(', '));
    return { tris: brk.count() + stn.count() + rf.count() + win.count(), calls: 4 };
  },
};

// ---------------------------------------------------------------- hall-specific parts
function specFeatures(name) {
  if (name === 'Savery') return {
    pre({ reserve }) {
      reserve(82.2, 23.3, 9);        // SE end of the cross wing: gable + stone bay (whole end)
      reserve(95.5, -12.2, 4);       // SW entrance pavilion front
      reserve(64.5, -2.5, 4.5);      // turret notch
    },
    post(X, K) {
      const { stn, win } = K, { H, pad, eave, top, card } = X;
      // ---- SE end of the 1917 cross wing: big stone-coped gable, diaper brick, two-storey stone bay
      X.wallGable(82.2, 23.3, 17.6, 8.2, { v0: top - 0.2, depth: 9.5, win: (t, v0, d0) => card(t - 1.6, t + 1.6, v0 + 1.8, v0 + 5.0, d0 + 0.05, AR.win1, 'win1') });
      {
        const { e, t } = X.E(82.2, 23.3); X.onEdge(e, pad);
        card(t - 8.4, t - 4.6, 4.0, 18.0, 0.04, AR.diaper, 'diaper', DIAPER); card(t + 4.6, t + 8.4, 4.0, 18.0, 0.04, AR.diaper, 'diaper', DIAPER);
        card(t - 4.6, t + 4.6, 16.8, 23.0, 0.04, AR.diaper, 'diaper', DIAPER);
        X.bay(82.2, 23.3, 8.6, 0.7, 8.2, 16.6, { corbel: false, win: (tt, dp) => { card(tt - 4.2, tt + 4.2, 8.4, 16.4, dp + 0.03, AR.loggia, 'loggia', 0xf2eee8); } });
        stn.color(H.trim); stn.box(t - 4.6, t + 4.6, 16.6, 17.4, 0, 0.95);
        for (const s of [-1, 1]) { card(t + s * 6.5 - 1.3, t + s * 6.5 + 1.3, 3.9, 7.7, 0.06, AR.win3, 'win3'); card(t + s * 6.5 - 1.0, t + s * 6.5 + 1.0, 1.0, 2.8, 0.06, AR.base, 'base'); }
        card(t - 2.6, t + 2.6, 3.9, 7.7, 0.06, AR.win3, 'win3'); card(t - 2.0, t + 2.0, 1.0, 2.8, 0.06, AR.base, 'base');
      }
      // ---- SW entrance pavilion (projecting bay) with a gable and an arched entrance
      {
        const r = X.wallGable(95.5, -12.2, 7.6, 5.0, { v0: top - 0.2, depth: 6, win: (t, v0, d0) => card(t - 1.0, t + 1.0, v0 + 0.8, v0 + 3.4, d0 + 0.05, AR.win1, 'win1') });
        X.onEdge(r.e, pad); const t = r.t;
        stn.color(H.trim); stn.box(t - 3.8, t + 3.8, X.gl, 3.4, 0, 0.25, { skip: 'k' });
        card(t - 1.6, t + 1.6, 0, 4.4, 0.27, AR.door, 'door');
        for (const [v0, v1] of H.floors) card(t - 1.9, t + 1.9, v0, v1, 0.06, AR.win3, 'win3');
        card(t - 0.9, t + 0.9, 7.8, 8.4, 0.06, AR.shield, 'shield', H.trim);
        X.steps(r.e, t, 4.2, 0.25, 0.9);
      }
      // ---- NE face of the cross wing: central wall gable (cherry blossoms 09)
      X.wallGable(73.5, 11.6, 6.4, 4.6, { v0: top - 0.2, win: (t, v0, d0) => card(t - 1.5, t + 1.5, v0 + 0.5, v0 + 3.0, d0 + 0.05, AR.win3, 'win3') });
      // ---- Quad front of the main range: one big stone-coped gable + dormer gables (positions inferred)
      X.wallGable(30, 0, 7.2, 6.4, { v0: top - 0.2, win: (t, v0, d0) => card(t - 1.3, t + 1.3, v0 + 0.8, v0 + 4.0, d0 + 0.05, AR.win1, 'win1') });
      for (const u of [9, 19, 41, 51]) X.wallGable(u, 0, 3.4, 3.4, { v0: top - 0.2, win: (t, v0, d0) => card(t - 0.8, t + 0.8, v0 + 0.3, v0 + 2.3, d0 + 0.05, AR.win1, 'win1') });
      // ---- the domed octagonal stone turret in the inner corner (centre fitted to the outline notch: inferred)
      {
        const [cx, cz] = X.at(64.5, -1.6); stn.frame(cx, pad, cz, 1, 0); const R0 = 2.9, a0 = Math.PI / 8;
        stn.color(H.trim);
        stn.cyl(0, 0, R0, R0, -2, eave + 2.6, 8, false, a0, a0 + Math.PI * 2);
        stn.cyl(0, 0, R0 + 0.3, R0 + 0.3, eave + 2.6, eave + 3.2, 8, true, a0, a0 + Math.PI * 2);
        stn.cyl(0, 0, R0 - 0.25, R0 - 0.25, eave + 3.2, eave + 7.4, 8, false, a0, a0 + Math.PI * 2);
        stn.cyl(0, 0, R0 + 0.15, R0 + 0.15, eave + 7.4, eave + 8.3, 8, true, a0, a0 + Math.PI * 2);
        stn.color(0xb9b0a2); // ribbed stone dome + lantern finial
        stn.cyl(0, 0, R0 - 0.1, R0 - 0.7, eave + 8.3, eave + 9.6, 8, false, a0, a0 + Math.PI * 2);
        stn.cyl(0, 0, R0 - 0.7, 0.7, eave + 9.6, eave + 11.2, 8, false, a0, a0 + Math.PI * 2);
        stn.color(H.trim); stn.cyl(0, 0, 0.45, 0.45, eave + 11.2, eave + 12.0, 8, false); stn.cyl(0, 0, 0.5, 0.02, eave + 12.0, eave + 13.6, 8, false);
        for (let i = 0; i < 8; i++) { // corner pinnacles at the belfry base
          const an = a0 + i * Math.PI / 4, px = Math.sin(an) * R0, pz = Math.cos(an) * R0;
          stn.box(px - 0.2, px + 0.2, eave + 3.2, eave + 4.6, pz - 0.2, pz + 0.2, { skip: 'B' }); stn.frustum(px, pz, 0.24, 0.24, 0, 0, eave + 4.6, eave + 6.0);
        }
        // lancets: tall stair lights in the shaft and the open belfry, one per face; carved shields under the belfry
        const ap2 = Math.cos(Math.PI / 8);
        for (let i = 0; i < 8; i++) {
          const an = a0 + i * Math.PI / 4 + Math.PI / 8, fx = Math.sin(an), fz = Math.cos(an);
          const face = (rr) => win.frame(cx + fx * (rr * ap2 + 0.03), pad, cz + fz * (rr * ap2 + 0.03), fz, -fx);
          face(R0); card(-0.5, 0.5, 9.5, 14.5, 0, AR.lanc, 'lanc', 0xe8e4dc);
          if (i % 2 === 0) card(-0.8, 0.8, eave + 0.6, eave + 2.4, 0, AR.shield, 'shield', H.trim);
          face(R0 - 0.25); card(-0.65, 0.65, eave + 3.5, eave + 7.1, 0, AR.lanc, 'lanc', 0xe8e4dc);
        }
      }
    },
  };
  if (name === 'Raitt') return {
    pre({ reserve }) { reserve(61.9, -11.5, 3.6); },
    post(X, K) {
      const { stn } = K, { H, pad, card, top } = X;
      // canted terracotta entrance bay on the SW end: Tudor arch, three-light windows, small gable with a finial
      const B = X.bay(61.9, -11.5, 3.6, 1.1, 0, top + 0.6, { canted: true, win: (t, dp) => {
        card(t - 1.4, t + 1.4, 0.0, 4.9, dp + 0.03, AR.door, 'door');
        card(t - 1.6, t + 1.6, 6.0, 7.6, dp + 0.03, AR.diam, 'diam', H.trim);
        card(t - 1.5, t + 1.5, 8.6, 12.8, dp + 0.03, AR.win3, 'win3');
        card(t - 1.6, t + 1.6, 12.9, 14.2, dp + 0.03, AR.diam, 'diam', H.trim);
      } });
      X.onEdge(B.e, pad);
      X.onEdge(B.e, pad);
      X.wallGable(61.9, -11.5, 4.6, 3.6, { v0: top + 0.6, d: 1.1, depth: 4.5, mat: 'stone' });
      stn.color(H.trim); stn.box(B.t - 2.7, B.t + 2.7, top + 0.3, top + 0.7, -0.3, 1.25);
      X.steps(B.e, B.t, 4.6, 1.1, 0.8);
    },
  };
  if (name === 'Smith') return {
    pre({ reserve, blank }) { reserve(65.0, 2.3, 5.4); blank(0, -10.9); },
    post(X, K) {
      const { H, pad, card } = X;
      // NE pavilion: gable to the Quad over a canted two-storey oriel, pinnacled corners, cross-gabled roof
      X.wallGable(65.0, 2.3, 10.7, 6.6, { depth: 15, pitch: 1.2, pinnacles: true, win: (t, v0, d0) => { for (let l = 0; l < 5; l++) { const a = t - 2.6 + l * 1.04; card(a + 0.04, a + 1.0, v0 + 0.6, v0 + 2.4, d0 + 0.05, AR.win1, 'win1'); card(a + 0.04, a + 1.0, v0 + 2.4, v0 + 3.2, d0 + 0.05, AR.trac, 'trac'); } } });
      const B = X.bay(65.0, 2.3, 4.6, 1.0, 8.2, 16.2, { canted: true, win: (t, dp) => {
        for (let l = 0; l < 4; l++) { const a = t - 2.2 + l * 1.1; card(a + 0.04, a + 1.06, 8.8, 11.4, dp + 0.03, AR.win1, 'win1'); card(a + 0.04, a + 1.06, 11.4, 12.4, dp + 0.03, AR.blind, 'blind', H.trim); card(a + 0.04, a + 1.06, 12.6, 15.0, dp + 0.03, AR.win1, 'win1'); card(a + 0.04, a + 1.06, 15.0, 16.0, dp + 0.03, AR.trac, 'trac'); }
      } });
      X.onEdge(B.e, pad);
      for (const s of [-1, 1]) card(B.t + s * 4.0 - 0.9, B.t + s * 4.0 + 0.9, 4.2, 7.8, 0.06, AR.win1, 'win1');
      card(B.t - 2.0, B.t + 2.0, 4.2, 7.8, 0.06, AR.win3, 'win3');
      // wall gables with pinnacles along the Quad front (count/positions inferred from the cherry-blossom photos)
      for (const u of [9, 21, 33, 45]) X.wallGable(u, 0, 4.2, 4.0, { pitch: 1.2, pinnacles: true, win: (t, v0, d0) => { card(t - 1.0, t, v0 + 0.3, v0 + 2.6, d0 + 0.05, AR.win1, 'win1'); card(t, t + 1.0, v0 + 0.3, v0 + 2.6, d0 + 0.05, AR.win1, 'win1'); } });
    },
  };
  if (name === 'Miller') return {
    pre({ reserve }) { reserve(61.0, -26.4, 5.0); reserve(15.2, -21.0, 3.3); },
    post(X, K) {
      const { stn } = K, { H, pad, card } = X;
      // SW pavilion: gable to the Quad, canted oriel (Seattle - April 13, 2024 - 12)
      X.wallGable(61.0, -26.4, 9.7, 6.0, { depth: 12, pitch: 1.2, pinnacles: true, win: (t, v0, d0) => { for (let l = 0; l < 4; l++) { const a = t - 2.1 + l * 1.05; card(a + 0.04, a + 1.0, v0 + 0.6, v0 + 2.6, d0 + 0.05, AR.win1, 'win1'); card(a + 0.04, a + 1.0, v0 + 2.6, v0 + 3.4, d0 + 0.05, AR.trac, 'trac'); } } });
      const P = X.bay(61.0, -26.4, 4.2, 0.9, 8.4, 15.8, { canted: true, win: (t, dp) => { for (let l = 0; l < 3; l++) { const a = t - 1.8 + l * 1.2; card(a + 0.04, a + 1.16, 8.9, 11.6, dp + 0.03, AR.win1, 'win1'); card(a + 0.04, a + 1.16, 11.6, 12.5, dp + 0.03, AR.blind, 'blind', H.trim); card(a + 0.04, a + 1.16, 12.6, 14.8, dp + 0.03, AR.win1, 'win1'); card(a + 0.04, a + 1.16, 14.8, 15.6, dp + 0.03, AR.trac, 'trac'); } } });
      X.onEdge(P.e, pad); card(P.t - 1.6, P.t + 1.6, 4.0, 7.7, 0.06, AR.win3, 'win3');
      // entrance bay near the NE end: gable, oriel on a corbel, Tudor arch, steps (Miller Hall 01 / 2004)
      X.wallGable(15.2, -21.0, 6.4, 5.4, { pitch: 1.2, pinnacles: true, win: (t, v0, d0) => { for (let l = 0; l < 3; l++) { const a = t - 1.5 + l * 1.0; card(a + 0.04, a + 0.96, v0 + 0.5, v0 + 2.6, d0 + 0.05, AR.win1, 'win1'); } } });
      const O = X.bay(15.2, -21.0, 3.6, 0.8, 8.0, 14.4, { canted: true, win: (t, dp) => { for (let l = 0; l < 3; l++) { const a = t - 1.65 + l * 1.1; card(a + 0.04, a + 1.06, 8.6, 13.2, dp + 0.03, AR.win1, 'win1'); card(a + 0.04, a + 1.06, 13.2, 14.2, dp + 0.03, AR.trac, 'trac'); } } });
      X.onEdge(O.e, pad);
      stn.color(H.trim); stn.box(O.t - 2.5, O.t + 2.5, X.gl, 6.2, 0, 0.35, { skip: 'k' });
      card(O.t - 1.8, O.t + 1.8, 0.2, 5.6, 0.37, AR.door, 'door');
      X.steps(O.e, O.t, 4.4, 0.35, 0.8);
      // gabled bay between the entrance and the NE corner, with the diaper-patterned corner bay beyond it
      X.wallGable(8.6, -21.0, 5.2, 4.4, { pitch: 1.2, pinnacles: true, win: (t, v0, d0) => { card(t - 0.5, t + 0.5, v0 + 0.5, v0 + 2.6, d0 + 0.05, AR.win1, 'win1'); } });
      { const { e, t } = X.E(2.6, -21.0); X.onEdge(e, pad); card(t - 2.4, t + 1.0, 4.0, 15.4, 0.03, AR.diaper, 'diaper', DIAPER); }
      // more wall gables along the Quad front toward the SW pavilion (positions inferred)
      for (const u of [27, 37, 47]) X.wallGable(u, -21.0, 4.0, 3.8, { pitch: 1.2, pinnacles: true, win: (t, v0, d0) => { card(t - 1.0, t, v0 + 0.3, v0 + 2.4, d0 + 0.05, AR.win1, 'win1'); card(t, t + 1.0, v0 + 0.3, v0 + 2.4, d0 + 0.05, AR.win1, 'win1'); } });
    },
  };
  if (name === 'Gowen') return {
    pre({ reserve, blank }) { reserve(47.5, -18.4, 6.8); blank(17.4, -29.6); },
    post(X, K) {
      const { stn } = K, { H, pad, card } = X;
      // the big ornate gable on the NE front (closing the SW end of the Quad): stone frontispiece, tall traceried window
      const G = X.wallGable(47.5, -18.4, 13.0, 6.8, { depth: 12, pinnacles: true, win: (t, v0, d0) => card(t - 1.6, t + 1.6, v0 + 0.4, v0 + 4.2, d0 + 0.05, AR.win3, 'win3') });
      X.onEdge(G.e, pad); const t = G.t;
      stn.color(H.trim); stn.box(t - 3.6, t + 3.6, X.gl, 16.6, 0, 0.35, { skip: 'k' });
      card(t - 2.9, t + 2.9, 7.6, 16.2, 0.37, AR.bigw, 'bigw');
      card(t - 2.9, t + 2.9, 6.4, 7.5, 0.37, AR.blind, 'blind', H.trim);
      card(t - 2.6, t + 2.6, 3.4, 6.3, 0.37, AR.win3, 'win3');
      for (const s of [-1, 1]) { for (const [v0, v1] of H.floors) card(t + s * 5.0 - 1.3, t + s * 5.0 + 1.3, v0, v1, 0.06, AR.win3, 'win3'); card(t + s * 5.0 - 1.0, t + s * 5.0 + 1.0, 1.0, 2.8, 0.06, AR.rnd, 'rnd'); }
    },
  };
  return {};
}
