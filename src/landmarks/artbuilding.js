// Art Building, the School of Art + Art History + Design at the north-east corner of the Quad: Collegiate
// Gothic in tan-brown tapestry brick with pinkish cast-stone / terra-cotta trim, flat-topped slate roofs, a big
// cross gable facing the Quad, and a tall stone belfry tower with a green copper cap beside the entrance pavilion.
// Photos used (labs/ref/artbuilding): Commons "University of Washington Art Building IMG8206 photo by Jeanette-Mills"
// (the SW gable end from the Quad: stone-coped gable with a finial and pinnacled buttresses at the shoulders, a big
// pointed traceried window over the top storey, rows of stone-framed multi-pane windows with carved shield panels
// between the storeys, a lower flat-topped wing with stone trim to its right and the tower behind), "U. of Wash
// School of Art 01" (the entrance pavilion: a deep pointed arch in a stone frontispiece with a crenellated top, three
// storeys of windows, brick with stone quoins, the tower rising behind at the left: brick shaft, stone belfry stage
// with lancets, small pinnacles, copper dome), "U. of Wash School of Art 02" / "05" / "06" (the arch: carved band
// with "School of Art" lettering, foliage spandrels, three oak doors, steps), "U. of Wash School of Art 03" (a second,
// plainer arched entrance with steps and railings), "U. of Wash School of Art 04" and "University of Washington
// School of Art + Art History + Design" (carved easel / palette / torch panels between three-light windows),
// Flickr 2367620161 / 4406009856 (the courtyard side: tall multi-pane windows in stone surrounds, stone plinth).
// Heights: USGS 3DEP lidar (King County 2021, 0.5 m DSM sampled for this file): walls to ~22.0 m (absolute; ground
// 6.5-9.5), slate slopes up to flat decks at 24.6 on both long ranges; the cross block at the SE end has a gable roof
// with its ridge at 27.1 running NE-SW; the entrance pavilion is flat at ~21.6; the tower's copper cap peaks at 32.4.
// Plan (local frame: u along the ranges toward SE, w toward SW, origin at the west range's NW corner): NE range
// u -1.5..63.7 x w -66.8..-49.9, connector u -1.6..27.7, west range u 0..46.4 x w -20.8..0, cross block u 46.4..59.5
// x w -28.2..2.4 (its SW gable is the one in IMG8206), entrance pavilion u 59.4..68.5, tower centred u 60.7 w -6.0.
// Inferred: window counts on faces without a photo (bays of ~3.4 m), the NE gable of the cross block, the position of
// the second entrance (put on the west range's NW end), the tower's shaft size (~5 m; lidar only sees the cap), the
// floor heights (4.4 m), basement windows where the ground falls away.
import { Kit, capRing, ashlarTex, slateTex } from './suzzallo.js';
import { GlowKit, bx } from './kane.js';
import { edgeFrame, tapestryTex, cardNW } from './hub.js';

const ID = 'w26447635';
const BRICK = 0x957359, BRICK2 = 0x8c6b52, STONE = 0xdcc0aa, STONE_D = 0xcdb19c, SLATE = 0x606a6c, COPPER = 0x5f9a86, DECKC = 0x6e706e;
const EAVE = 22.0, DECK = 24.6, RIDGE = 27.1, PAV = 21.6, INSET = 2.6;
const FLOORS = [8.7, 13.1, 17.5]; // window sill = floor + 0.9, head = floor + 3.6
// plan frame (fitted to the outline's edges: 45.15 deg)
const O = [198.2, -256.8], TH = 45.15 * Math.PI / 180, CS = Math.cos(TH), SN = Math.sin(TH);
const toW = (u, w) => [O[0] + u * CS - w * SN, O[1] + u * SN + w * CS];
const toL = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * CS + dz * SN, -dx * SN + dz * CS]; };
const CROSS = { u0: 46.8, u1: 59.5, w0: -28.2, w1: 2.4 }, RIDGE_U = (46.8 + 59.5) / 2;
const TOWER = { u: 60.7, w: -6.0, h: 2.5 };
// the two ranges + connector under the truncated-hip roofs (local u, w); the edge from the last vertex back to the
// first meets the cross block and gets no slope
const RANGE = [[0, 0], [0, -13.9], [5.0, -13.9], [5.0, -19.0], [3.0, -19.0], [3.0, -49.0], [-1.5, -49.0], [-1.5, -66.8],
  [63.7, -66.8], [63.7, -49.9], [27.7, -49.9], [27.7, -20.8], [46.8, -20.8], [46.8, 0]];
const PAVL = [[59.5, -17.3], [68.5, -17.3], [68.5, -13.3], [64.2, -13.3], [64.2, -3.8], [59.5, -3.8]];

// ---------------------------------------------------------------- atlas 512 x 512
const cache = {};
const ap = (x0, y0, x1, y1) => [x0 / 512, 1 - y1 / 512, x1 / 512, 1 - y0 / 512];
const AR = {
  win3: ap(0, 0, 96, 128), win2: ap(96, 0, 160, 128), base: ap(160, 0, 224, 48), panel: ap(160, 56, 288, 104),
  gwin: ap(288, 0, 384, 192), door: ap(384, 0, 512, 160), quoin: ap(224, 112, 256, 240), lanc: ap(256, 112, 288, 240),
  stone: ap(4, 196, 60, 252), plain: ap(96, 140, 160, 188),
};
function atlas(THREE) {
  if (cache.atlas) return cache.atlas;
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  let s = 4711; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const ST = '#efe4da', STD = '#d4c5b8', FR = '#e8e4dc';
  x.clearRect(0, 0, 512, 512);
  const glass = (x0, y0, w, h) => {
    const g = x.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, '#56636f'); g.addColorStop(0.55, '#2c3640'); g.addColorStop(1, '#242c34');
    x.fillStyle = g; x.fillRect(x0, y0, w, h); x.fillStyle = 'rgba(200,212,225,0.16)'; x.fillRect(x0, y0, w * 0.4, h);
    for (let i = 0; i < 3; i++) { x.fillStyle = `rgba(240,220,170,${0.04 + r() * 0.07})`; x.fillRect(x0 + r() * w * 0.8, y0 + r() * h * 0.8, w * 0.2, h * 0.12); }
  };
  const grid = (x0, y0, w, h, nx, ny) => { x.fillStyle = FR; for (let i = 1; i < nx; i++) x.fillRect(x0 + i * w / nx - 0.75, y0, 1.5, h); for (let j = 1; j < ny; j++) x.fillRect(x0, y0 + j * h / ny - 0.75, w, 1.5); };
  const arch = (x0, x1, ys, ya, y1) => { const cx = (x0 + x1) / 2; x.beginPath(); x.moveTo(x0, y1); x.lineTo(x0, ys); x.quadraticCurveTo(x0, ya + (ys - ya) * 0.25, cx, ya); x.quadraticCurveTo(x1, ya + (ys - ya) * 0.25, x1, ys); x.lineTo(x1, y1); x.closePath(); };
  // multi-light window in a stone surround: n lights, stone mullions, transom, steel grids
  const win = (X, W, n) => {
    x.fillStyle = ST; x.fillRect(X, 0, W, 128);
    const lw = (W - 8 - (n - 1) * 5) / n;
    for (let i = 0; i < n; i++) { const lx = X + 4 + i * (lw + 5); glass(lx, 5, lw, 118); grid(lx, 5, lw, 34, 2, 2); grid(lx, 43, lw, 80, 3, 5); }
    x.fillStyle = ST; x.fillRect(X + 3, 38, W - 6, 5); x.fillStyle = STD; x.fillRect(X, 122, W, 6);
  };
  win(0, 96, 3); win(96, 64, 2);
  // basement window: two lights
  x.fillStyle = ST; x.fillRect(160, 0, 64, 48); glass(164, 4, 26, 40); glass(194, 4, 26, 40); grid(164, 4, 26, 40, 2, 3); grid(194, 4, 26, 40, 2, 3);
  // carved spandrel panel: three shields / emblems in foliage
  x.fillStyle = ST; x.fillRect(160, 56, 128, 48);
  for (let i = 0; i < 3; i++) {
    const cx = 181 + i * 43; x.fillStyle = STD; x.fillRect(cx - 19, 60, 38, 40);
    for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(150,128,112,${0.25 + r() * 0.3})`; x.beginPath(); x.arc(cx - 16 + r() * 32, 62 + r() * 36, 2 + r() * 2, 0, 7); x.fill(); }
    x.fillStyle = '#e6d8cc'; x.beginPath(); x.moveTo(cx - 10, 66); x.lineTo(cx + 10, 66); x.lineTo(cx + 10, 82); x.quadraticCurveTo(cx + 8, 94, cx, 97); x.quadraticCurveTo(cx - 8, 94, cx - 10, 82); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(120,100,86,0.6)'; x.lineWidth = 1.5; x.stroke();
  }
  // big gable window: pointed arch with tracery over four lights
  x.fillStyle = ST; x.fillRect(288, 0, 96, 192);
  arch(294, 378, 60, 4, 188); x.fillStyle = '#26303a'; x.fill();
  x.save(); arch(294, 378, 60, 4, 188); x.clip(); glass(294, 4, 84, 184);
  for (let i = 0; i < 4; i++) grid(296 + i * 21, 64, 18, 124, 3, 8);
  x.restore();
  x.fillStyle = ST; for (const xx of [315, 336, 357]) x.fillRect(xx - 2, 40, 4, 148); x.fillRect(294, 120, 84, 4);
  x.strokeStyle = ST; x.lineWidth = 3;
  for (const [a, b] of [[294, 336], [336, 378]]) { arch(a + 3, b - 3, 62, 30, 64); x.stroke(); }
  x.beginPath(); x.arc(336, 26, 9, 0, 7); x.stroke();
  // entrance: pointed arch in a stone frontispiece with the "School of Art" band and foliage spandrels, oak doors
  x.fillStyle = ST; x.fillRect(384, 0, 128, 160);
  x.fillStyle = STD; x.fillRect(392, 6, 112, 22); x.fillStyle = '#7c6a5c'; x.font = 'italic bold 15px serif'; x.textAlign = 'center'; x.fillText('School of Art', 448, 23);
  for (let k = 0; k < 90; k++) { x.fillStyle = `rgba(150,128,112,${0.2 + r() * 0.3})`; const yy = 34 + r() * 50, xx = r() < 0.5 ? 392 + r() * 26 : 478 + r() * 26; x.beginPath(); x.arc(xx, yy, 1.5 + r() * 2, 0, 7); x.fill(); }
  arch(404, 492, 84, 32, 160); x.fillStyle = STD; x.fill();
  arch(412, 484, 88, 42, 160); { const g = x.createLinearGradient(0, 42, 0, 160); g.addColorStop(0, '#16120e'); g.addColorStop(1, '#2c241c'); x.fillStyle = g; x.fill(); }
  x.fillStyle = '#e8c88a'; x.beginPath(); x.arc(448, 70, 4, 0, 7); x.fill();
  for (let i = 0; i < 3; i++) { const dx = 418 + i * 20; x.fillStyle = '#b88a4c'; x.fillRect(dx, 104, 18, 56); x.fillStyle = '#7a5a30'; x.fillRect(dx + 2, 108, 14, 2); x.fillStyle = '#2a3036'; x.fillRect(dx + 5, 112, 8, 12); }
  // quoins: long and short stone blocks on transparent (alpha-tested)
  for (let j = 0; j < 8; j++) { const long = j % 2 === 0; x.fillStyle = j % 3 ? ST : '#e7dacd'; x.fillRect(224, 112 + j * 16 + 1, long ? 32 : 20, 14); }
  // belfry lancet: stone reveal, dark louvres
  x.fillStyle = ST; x.fillRect(256, 112, 32, 128); arch(261, 283, 140, 116, 240); x.fillStyle = '#17181a'; x.fill();
  x.fillStyle = '#3c3a38'; for (let yy = 150; yy < 238; yy += 7) x.fillRect(263, yy, 18, 3);
  // stone and plain swatches
  x.fillStyle = ST; x.fillRect(0, 192, 64, 64); x.fillStyle = ST; x.fillRect(96, 136, 64, 56);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return (cache.atlas = t);
}

// orthogonal inset of a rectilinear polygon (local coords) by D per edge (edge i = p[i] -> p[i+1])
function inset(P, D) {
  const n = P.length; let A = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
  const sg = A > 0 ? 1 : -1, nrm = [];
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); nrm.push([-(b[1] - a[1]) / L * sg, (b[0] - a[0]) / L * sg]); } // inward
  return P.map((p, i) => { const j = (i - 1 + n) % n; return [p[0] + nrm[j][0] * D[j] + nrm[i][0] * D[i], p[1] + nrm[j][1] * D[j] + nrm[i][1] * D[i]]; });
}

export default {
  name: 'Art Building',
  replaces: [ID],
  build(ctx) {
    const { THREE, group, makeLit, ground, building } = ctx;
    const b = building(ID); if (!b) throw new Error('Art Building footprint missing');
    const ring = b.ring, n = ring.length;
    const brick = Kit(THREE), stone = Kit(THREE), roof = Kit(THREE), det = GlowKit(THREE);
    brick.uvs = 1 / 1.2; stone.uvs = 1 / 1.6; roof.uvs = 1 / 1.4;
    const H = (a, c) => ctx.hash2(a * 97 + 5, c * 31 + 11);
    const lit = (a, c) => { const h = H(a, c); return h < 0.6 ? 0.12 + 0.3 * h : 0.02; };
    const zone = (u, w) => (u > 59.45 && w > -17.5 ? 'pav' : u > 46.3 && u < 59.6 && w > -28.3 && w < 2.5 ? 'cross' : 'range');
    const quoinW = 0.62, conv = []; // convex corners for quoins
    { let A = 0; for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
      for (let i = 0; i < n; i++) { const a = ring[(i - 1 + n) % n], p = ring[i], q = ring[(i + 1) % n]; const cr = (p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0]); conv.push(cr * A > 0); } }
    const lenOf = (i) => { const p = ring[i], q = ring[(i + 1) % n]; return Math.hypot(q[0] - p[0], q[1] - p[1]); };
    const ENT = [{ edge: [252.9, -220.6], main: true }, { edge: [198.2, -256.8], main: false }]; // SE pavilion face (13->14); west range NW end (21->22)
    const entIdx = ENT.map((e) => ring.findIndex((p) => Math.abs(p[0] - e.edge[0]) < 0.3 && Math.abs(p[1] - e.edge[1]) < 0.3));
    let win = 0;

    for (let i = 0; i < n; i++) {
      const p = ring[i], q = ring[(i + 1) % n];
      const F = edgeFrame(brick, ring, p, q); edgeFrame(stone, ring, p, q); edgeFrame(det, ring, p, q);
      const L = F.L; if (L < 0.2) continue;
      const [mu, mw] = toL((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), Z = zone(mu, mw);
      const gAt = (u) => { const [x, z] = F.at(u); return ground(x + F.nx * 1.2, z + F.nz * 1.2); };
      let gmin = 1e9, gmax = -1e9; for (let k = 0; k <= 4; k++) { const g = gAt(L * k / 4); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g); }
      const yb = gmin - 1.0, top = Z === 'pav' ? PAV + 0.6 : EAVE;
      // gable end of the cross block (SW = photo IMG8206, NE inferred)
      const gable = Z === 'cross' && L > 10 && Math.abs(mw - CROSS.w1) < 0.5 ? 'sw' : Z === 'cross' && L > 10 && Math.abs(mw - CROSS.w0) < 0.5 ? 'ne' : null;
      brick.color(H(i, 2) < 0.5 ? BRICK : BRICK2);
      brick.quad([0, yb, 0], [L, yb, 0], [L, top, 0], [0, top, 0], [[0, yb / 1.2], [L / 1.2, yb / 1.2], [L / 1.2, top / 1.2], [0, top / 1.2]]);
      // stone plinth, a string course at the first-floor sills and the cornice / parapet coping
      stone.color(STONE_D); bx(stone, -0.06, L + 0.06, yb, Math.max(gmax, FLOORS[0]) + 0.35, 0, 0.12, 'ftrl');
      stone.color(STONE); bx(stone, -0.04, L + 0.04, FLOORS[1] + 0.75, FLOORS[1] + 0.95, 0, 0.1, 'ftb');
      if (Z === 'pav') {
        bx(stone, -0.08, L + 0.08, top - 0.35, top, -0.1, 0.16, 'ftb');
        // battlements
        const m = Math.max(1, Math.round(L / 1.3));
        for (let k = 0; k < m; k++) { const c = (k + 0.5) * L / m; bx(stone, c - 0.32, c + 0.32, top, top + 0.7, -0.3, 0.12, 'fkrlt'); }
      } else if (!gable) bx(stone, -0.15, L + 0.15, top - 0.45, top + 0.05, 0, 0.28, 'ftb');
      // quoins at convex corners (both faces)
      if (L > 1.5) for (const [end, cv] of [[0, conv[i]], [1, conv[(i + 1) % n]]]) {
        if (!cv) continue; const u0 = end ? L - quoinW : 0, u1 = end ? L : quoinW;
        const r = end ? [AR.quoin[2], AR.quoin[1], AR.quoin[0], AR.quoin[3]] : AR.quoin; // blocks hug the corner
        for (let v = Math.max(gmax, FLOORS[0]) + 0.35; v < top - 0.6; v += 2.0) det.glow(0).card(u0, u1, v, Math.min(v + 2.0, top - 0.45), 0.02, r);
      }
      // ---------------- entrances
      const ei = entIdx.indexOf(i);
      let skip = null;
      if (ei >= 0) {
        const main = ENT[ei].main, c = L / 2, hw = main ? 1.9 : 2.0, sill = gmax + (main ? 0.55 : 0.45);
        const ftop = main ? FLOORS[1] + 0.8 : sill + 5.2;
        skip = [c - hw - 1.0, c + hw + 1.0, ftop];
        // stone frontispiece standing proud of the wall, crenellated on the main pavilion (photos 01, 02)
        stone.color(STONE); bx(stone, c - hw - 0.9, c + hw + 0.9, yb, ftop, 0, 0.35, 'ftrl');
        det.glow(0.2).card(c - hw, c + hw, sill, ftop - 0.15, 0.37, AR.door);
        // steps down to the walk
        const nS = Math.max(2, Math.round((sill - gmin + 0.1) / 0.17)), rise = (sill - gmin + 0.1) / nS;
        stone.color(0xc9bcae);
        for (let s = 0; s < nS; s++) bx(stone, c - hw - 0.4 - s * 0.05, c + hw + 0.4 + s * 0.05, sill - (s + 1) * rise - 0.4, sill - s * rise, 0.35, 0.35 + (s + 1) * 0.36, 'fkrlt');
      }
      // ---------------- windows
      if (gable === 'sw') {
        // IMG8206: a pinnacled buttress at each shoulder, the big traceried window, shield panels between storeys
        const c = F.uOf(...toW(RIDGE_U, CROSS.w1)), wv = [[c - 4.3, c - 2.6, 1], [c - 2.4, c + 2.4, 4], [c + 2.6, c + 4.3, 1]];
        for (const [a, e, k] of wv) {
          for (let f = 0; f < 2; f++) {
            const fl = FLOORS[f]; if (fl + 3.6 < gmin + 0.6) continue;
            det.glow(lit(i * 7 + f, a | 0)).card(a, e, Math.max(fl + 0.9, gmin + 0.5), fl + 3.6, 0.03, k > 1 ? AR.win3 : AR.win2);
            det.glow(0).card(a, e, fl + 3.6, fl + 4.4 + 0.9 - 0.4, 0.03, AR.panel);
          }
        }
        det.glow(0.35).card(c - 2.6, c + 2.6, FLOORS[2] + 0.5, 25.0, 0.03, AR.gwin);
        det.glow(lit(i, 9)).card(c - 4.3, c - 2.8, FLOORS[2] + 0.9, FLOORS[2] + 3.6, 0.03, AR.win2); det.glow(lit(i, 8)).card(c + 2.8, c + 4.3, FLOORS[2] + 0.9, FLOORS[2] + 3.6, 0.03, AR.win2);
        stone.color(STONE);
        for (const u of [0.0, L]) { // buttresses with stepped offsets rising into pinnacles
          const a = u === 0 ? -0.2 : L - 1.0, e = u === 0 ? 1.0 : L + 0.2;
          bx(stone, a, e, yb, EAVE + 0.4, 0, 0.55, 'ftrl');
          bx(stone, a + 0.15, e - 0.15, EAVE + 0.4, EAVE + 2.6, 0.05, 0.45, 'fkrl');
          stone.frustum((a + e) / 2, 0.25, (e - a) / 2 - 0.15, 0.2, 0.0, 0.0, EAVE + 2.6, EAVE + 3.6);
        }
      } else {
        const bayW = Z === 'pav' ? 2.9 : 3.4, m = 1.3;
        const nb = Math.max(0, Math.floor((L - 2 * m) / bayW));
        if (L >= 3.2 && nb > 0) {
          const sp = (L - 2 * m) / nb;
          for (let j = 0; j < nb; j++) {
            const c = m + sp * (j + 0.5), inSkip = skip && c > skip[0] && c < skip[1];
            const w3 = sp > 2.9, hw = w3 ? 1.15 : 0.75, g = gAt(c);
            for (let f = 0; f < 3; f++) {
              const fl = FLOORS[f], v0 = fl + 0.9, v1 = fl + 3.6;
              if (v1 > top - 0.3) continue;
              if (v0 < g + 0.4 || (inSkip && v0 < skip[2] - 0.2)) continue;
              det.glow(lit(i * 11 + j, f)).card(c - hw, c + hw, v0, v1, 0.03, w3 ? AR.win3 : AR.win2); win++;
              if (Z !== 'range' && f < 2) det.glow(0).card(c - hw, c + hw, v1, v1 + 1.0, 0.03, AR.panel);
            }
            if (g < FLOORS[0] - 0.6 && !inSkip) { det.glow(lit(i * 3 + j, 5)).card(c - 0.8, c + 0.8, Math.max(g + 0.15, FLOORS[0] - 1.6), FLOORS[0] + 0.2, 0.03, AR.base); }
          }
        }
      }
      // ---------------- gable triangle (brick) with a stone coping, finial
      if (gable) {
        const [x0, z0] = toW(CROSS.u0, gable === 'sw' ? CROSS.w1 : CROSS.w0), [x1, z1] = toW(CROSS.u1, gable === 'sw' ? CROSS.w1 : CROSS.w0);
        let ua = F.uOf(x0, z0), ue = F.uOf(x1, z1); if (ua > ue) [ua, ue] = [ue, ua];
        const uc = F.uOf(...toW(RIDGE_U, gable === 'sw' ? CROSS.w1 : CROSS.w0));
        brick.tri([ua, EAVE, 0], [ue, EAVE, 0], [uc, RIDGE, 0], [ua / 1.2, EAVE / 1.2], [ue / 1.2, EAVE / 1.2], [uc / 1.2, RIDGE / 1.2]);
        // coping: a slab along each rake
        stone.color(STONE);
        const d0 = -0.55, d1 = 0.25;
        for (const [a, e] of [[ua - 0.3, uc], [ue + 0.3, uc]]) {
          const ya = EAVE - 0.15, ye = RIDGE + 0.35, [l, r] = a < e ? [[a, ya], [e, ye]] : [[e, ye], [a, ya]];
          stone.quad([l[0], l[1], d1], [r[0], r[1], d1], [r[0], r[1], d0], [l[0], l[1], d0]); // top of the slab
          stone.quad([l[0], l[1] - 0.4, d1], [r[0], r[1] - 0.4, d1], [r[0], r[1], d1], [l[0], l[1], d1]); // its face
        }
        bx(stone, uc - 0.3, uc + 0.3, RIDGE + 0.2, RIDGE + 1.1, -0.4, 0.2, 'fkrl'); stone.frustum(uc, -0.1, 0.3, 0.3, 0.0, 0.0, RIDGE + 1.1, RIDGE + 1.7);
      }
    }

    // ---------------- roofs
    roof.frame(0, 0, 0, 1, 0); stone.frame(0, 0, 0, 1, 0); brick.frame(0, 0, 0, 1, 0);
    const W3 = (u, w, y) => { const [x, z] = toW(u, w); return [x, y, z]; };
    // truncated hips over the ranges: slate slopes from the eave to the deck, deck cap; no slope at the cross block
    {
      const D = RANGE.map((_, i) => (i === RANGE.length - 1 ? 0 : INSET)), I = inset(RANGE, D);
      roof.color(SLATE);
      for (let i = 0; i < RANGE.length; i++) {
        const j = (i + 1) % RANGE.length, a = RANGE[i], c = RANGE[j], a2 = I[i], c2 = I[j];
        if (D[i] === 0) { // vertical filler toward the cross block's roof
          brick.color(BRICK); const P = [W3(a[0], a[1], EAVE), W3(a2[0], a2[1], DECK), W3(c2[0], c2[1], DECK), W3(c[0], c[1], EAVE)];
          brick.quad(P[3], P[2], P[1], P[0]); brick.quad(P[0], P[1], P[2], P[3]); continue;
        }
        const P = [W3(a[0], a[1], EAVE), W3(c[0], c[1], EAVE), W3(c2[0], c2[1], DECK), W3(a2[0], a2[1], DECK)];
        // make it face up/out: check the normal's y
        const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
        const ny = e1[2] * e2[0] - e1[0] * e2[2];
        if (ny > 0) roof.quad(P[0], P[1], P[2], P[3]); else roof.quad(P[3], P[2], P[1], P[0]);
      }
      roof.color(DECKC); capRing(THREE, roof, I.map(([u, w]) => toW(u, w)), DECK);
    }
    // cross block: gable roof, ridge along w
    {
      const { u0, u1, w0, w1 } = CROSS, ov = 0.3;
      roof.color(SLATE);
      const A = W3(u0 - ov, w0, EAVE - 0.15), B = W3(u0 - ov, w1, EAVE - 0.15), Cc = W3(RIDGE_U, w1, RIDGE), Dd = W3(RIDGE_U, w0, RIDGE);
      const E = W3(u1 + ov, w0, EAVE - 0.15), Fq = W3(u1 + ov, w1, EAVE - 0.15);
      const up = (P) => { const e1 = [P[1][0] - P[0][0], 0, P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], 0, P[2][2] - P[0][2]]; return e1[2] * e2[0] - e1[0] * e2[2] > 0; };
      for (const P of [[A, B, Cc, Dd], [Fq, E, Dd, Cc]]) { if (up(P)) roof.quad(...P); else roof.quad(P[3], P[2], P[1], P[0]); }
    }
    // entrance pavilion: flat roof behind the battlements
    roof.color(DECKC); capRing(THREE, roof, PAVL.map(([u, w]) => toW(u, w)), PAV + 0.2);

    // ---------------- tower: brick shaft, stone belfry with lancets and pinnacles, octagonal drum, copper cap
    {
      const { u, w, h } = TOWER, [cx, cz] = toW(u, w), g = Math.min(ground(cx, cz), ground(...toW(u + h + 1, w))) - 1.0;
      for (const k of [brick, stone, roof, det]) k.frame(cx, 0, cz, CS, SN);
      const S1 = 25.0, S2 = 29.0, S3 = 30.8;
      brick.color(BRICK);
      bx(brick, -h, h, g, S1, -h, h, 'fkrl');
      stone.color(STONE);
      bx(stone, -h - 0.1, h + 0.1, EAVE - 0.4, EAVE + 0.1, -h - 0.1, h + 0.1, 'fkrlb');
      bx(stone, -h - 0.15, h + 0.15, S1 - 0.4, S1, -h - 0.15, h + 0.15, 'fkrlb');
      bx(stone, -h + 0.2, h - 0.2, S1, S2, -h + 0.2, h - 0.2, 'fkrl');
      bx(stone, -h, h, S2 - 0.3, S2, -h, h, 'fkrltb');
      // two lancets per face of the belfry
      const hb = h - 0.2;
      det.glow(0.05);
      for (const o of [-0.85, 0.85]) { det.card(o - 0.55, o + 0.55, S1 + 0.5, S2 - 0.6, hb + 0.02, AR.lanc); cardNW(det, o - 0.55, o + 0.55, S1 + 0.5, S2 - 0.6, -hb - 0.02, AR.lanc); }
      for (const o of [-0.85, 0.85]) { det.cardU(hb + 0.02, o - 0.55, o + 0.55, S1 + 0.5, S2 - 0.6, AR.lanc); det.cardNU(-hb - 0.02, o - 0.55, o + 0.55, S1 + 0.5, S2 - 0.6, AR.lanc); }
      // corner pinnacles
      for (const a of [-1, 1]) for (const c of [-1, 1]) { const pu = a * (h - 0.25), pw = c * (h - 0.25); bx(stone, pu - 0.25, pu + 0.25, S2, S2 + 0.8, pw - 0.25, pw + 0.25, 'fkrl'); stone.frustum(pu, pw, 0.25, 0.25, 0, 0, S2 + 0.8, S2 + 1.9); }
      stone.cyl(0, 0, 1.9, 1.9, S2, S3, 8, false); stone.cyl(0, 0, 2.05, 2.05, S3 - 0.25, S3, 8, true);
      roof.color(COPPER);
      // copper dome: a few rings of a cone-ish ogee
      const prof = [[1.95, S3], [1.85, S3 + 0.5], [1.55, S3 + 1.0], [1.0, S3 + 1.4], [0.35, S3 + 1.65], [0.0, S3 + 1.7]];
      for (let k = 0; k < prof.length - 1; k++) roof.cyl(0, 0, prof[k][0], prof[k + 1][0], prof[k][1], prof[k + 1][1], 8, false);
      stone.color(0x4a5a52); stone.cyl(0, 0, 0.08, 0.02, S3 + 1.7, S3 + 2.6, 6, false);
    }

    const brickMat = makeLit({ map: tapestryTex(THREE), vcol: true, gradient: { bottom: 0xddd5cc, top: 0xffffff, y: [b.y - 1, b.y + 8] } });
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true });
    const detMat = makeLit({ map: atlas(THREE), vcol: true, emit: true, alphaTest: 0.5 });
    const dm = new THREE.Mesh(det.geo(), detMat); dm.userData.noCollide = true;
    const rm = new THREE.Mesh(roof.geo(), roofMat); rm.userData.noCollide = true;
    const meshes = [new THREE.Mesh(brick.geo(), brickMat), new THREE.Mesh(stone.geo(), stoneMat), rm, dm];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    const tris = brick.count() + stone.count() + roof.count() + det.count();
    if (location.search.includes('debug')) console.log('artbuilding tris', tris, 'windows', win);
    return { tris, calls: 4 };
  },
};
