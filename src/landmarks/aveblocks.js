// The Ave (University Way NE): the most-seen storefront buildings between NE 40th and NE 45th St, hand-modelled from
// photos instead of the generic window-grid shader. All of them share one set of kits, so the whole module is a
// handful of draw calls (brick, stucco, terra-cotta, trim, roofs, glass/details, two neon colours).
//
// Photos used (labs/ref/ave, all Wikimedia Commons):
//  College Inn (1909, NE corner of NE 40th St, w222830382): "Seattle - College Inn 01/02/03/04/05/06.jpg". Tudor
//    Revival: cream stucco over a red-brick and dark-green storefront base, four cross gables on the NE 40th front
//    (small, big, small, big from the Ave) with dark half-timber fretwork in the big ones, two-storey oriel bays with
//    rounded corbelled bottoms under them, dark-brown 3-light casements, multi-pane transoms over the shopfronts, red
//    doors, the round-arched stone hotel entrance, steep dark shingle roofs, a gable end facing the Ave.
//  Neptune Theatre (1921, SE corner NE 45th & Brooklyn, w98531485 + its part w98531494): "Neptune Theater (Seattle,
//    Washington).jpg", "Seattle - April 13, 2024 - 01.jpg" (current marquee: teal rounded ends, LED board, NEPTUNE
//    neon letters on top), "Seattle - Neptune Records 01.jpg" (cream brick with tan toothed brick round the window
//    panels, white tile base), "Neptune Theater on the southeast corner ... ca 1925 (SEATTLE 3682).jpg" (massing:
//    3-storey front block, paired windows, the auditorium behind along Brooklyn).
//  University Book Store (4326, w98531519): "Seattle - University Book Store 01/02.jpg" (tan vertical fins over two
//    upper floors of glass, purple fascia, brick piers, a lower two-storey part at the south end).
//  Varsity Theatre / Meister Building (4329, w98531433): "Seattle - Varsity Theater 01.jpg" (white terra-cotta,
//    stepped Deco parapet lines between two end pylons, dentil cornice, MEISTER BUILDING frieze, white tile base,
//    gold VARSITY panel with red neon between two angled readerboards).
//  Davis Eye Clinic building (4323, w98531408): "Davis Eye Clinic Bldg, University District, Seattle.jpg" (one storey,
//    white Gothic terra-cotta parapet: blind lancet arcade, corner pinnacles, raised centre panel).
//  Masonic Building (4338, w98531546): "Seattle - U. Dist Masonic 01/02.jpg" (tan tapestry brick, diamond tiles,
//    corbelled dentil band, stepped centre parapet, leaded windows on the 2nd floor, MASONIC BUILDING plaque).
//  4336 University Way (w98531526): "4336 University Way, University District, Seattle.jpg" (white-painted brick,
//    five 6-over-1 windows under raised panels, modillion cornice).
//  NE corner block at 45th (w98531503, the Bartell Drugs building): "University Way (The Ave) southbound from NE 45th
//    Street.jpg", "Seattle - University Way NE seen from University National Bank building 01.jpg" (four storeys,
//    light grey paint, paired sash windows, fire escape on the 45th St face by the corner, the BARTELL DRUGS blade
//    sign on the Ave face by the corner, dark storefronts under a black canopy).
//  1924 block at 4212 (w223362701): "Seattle - 42xx University Way.jpg" (olive-green stucco with white trim, stepped
//    parapet with a medallion and "1924" over the centre pavilion, lattice panel on the north pylon, fan-arched end
//    windows, paired sash windows).
//  4215 University Way (w442484296): "Seattle - 4215 University Way.jpg" (three-storey frame building, lap siding,
//    toothed corner boards, two two-storey bay windows with coloured panels, deep bracketed eaves).
//  Nichols Block (w442484298): "Seattle - U. Dist. - Nichols Block 01.jpg" (two storeys, pale brick, six sash windows,
//    NICHOLS BLK frieze, bracketed cornice, green standing-seam canopy).
//  Street context: "Seattle - 42xx University Way.jpg" (Subway / Pho Tran reflected = 4215 opposite 4212).
//
// Which footprint is which: Davis Optical (OSM poi) sits in w98531408 and the Varsity's marquee is traced into the
// outline of w98531433 (a 2 m trapezoid on the front), so those are the Davis and the Varsity; OSM's "Davis Eye Clinic
// Building" name on w98531442 is the teal neighbour seen at the left of the Davis photo.
// prep() takes the traced marquees out of the Neptune and Varsity outlines (they made walls on the sidewalk).
//
// Heights: lidar (b.y + b.h) everywhere except the Masonic Building, whose lidar top (9.1 m above the street) cannot
// hold its three storeys; 10.4 m comes from its parapet height relative to 4336 next door in "4336 University Way".
// The College Inn's eave sits just over its third-floor windows (photos 03/04); gables and ridge rise above it.
// Inferred (not in any photo): all rear and alley walls (plain, a few windows), the College Inn's north
// face and east gable end, the Neptune auditorium's walls and its Brooklyn-side storefront layout, the Book Store's
// split between fin block and low south part (~3/4 : 1/4 from photo 02) and its pier spacing (every 4 fins), the
// Bartell building's window count on each face (photos show only part of it), the 4212 north narrow piece, storefront
// door positions where cars hide them, the Masonic and 4336 shop bays (changed over the years).
// Simplified: the College Inn's Ave gable spans the whole west face (in photo 06 it leaves a lower bay at the north end);
// half-timber fretwork, tracery, dentils, lettering and windows are atlas cards, not geometry.
// Left out on purpose: shop awnings and canopies at sign height (College Inn, Davis, 4336): ave.js mounts the shop
// signs there, so the awnings would hide them. Canopies that sit above the signs (Masonic, Nichols) are kept.
import { Kit, ashlarTex, slateTex } from './suzzallo.js';
import { edgeFrame, wallQ, GlassKit, tapestryTex } from './hub.js';

const ID = {
  inn: 'w222830382', nep: 'w98531485', nepPart: 'w98531494', book: 'w98531519', varsity: 'w98531433', davis: 'w98531408',
  masonic: 'w98531546', b4336: 'w98531526', bartell: 'w98531503', b4212: 'w223362701', b4215: 'w442484296', nichols: 'w442484298',
};
const NEAR = (p, x, z) => Math.abs(p[0] - x) < 0.6 && Math.abs(p[1] - z) < 0.6;

// ------------------------------------------------------------------ atlas (1024 x 1024), rects [u0, v0, u1, v1], v0 at the bottom
const ap = (x0, y0, x1, y1) => [x0 / 1024, 1 - y1 / 1024, x1 / 1024, 1 - y0 / 1024];
const A = {
  shop: ap(0, 0, 256, 256), door: ap(258, 2, 318, 254), red: ap(322, 2, 382, 254), transom: ap(384, 0, 640, 64),
  cas3: ap(384, 64, 640, 192), cas2: ap(640, 64, 768, 192), cas1: ap(768, 64, 832, 192), dh: ap(832, 0, 896, 128),
  dh6: ap(896, 0, 960, 128), diam: ap(960, 0, 1024, 128), pair: ap(0, 768, 128, 896), ribbon: ap(768, 192, 1024, 256),
  timber: ap(0, 256, 512, 512), tracery: ap(512, 256, 1024, 320), neptune: ap(512, 320, 1024, 384), varsity: ap(512, 384, 1024, 448),
  reader: ap(0, 512, 256, 640), led: ap(256, 512, 512, 640), tile: ap(512, 512, 640, 640), pMasonic: ap(640, 512, 1024, 544),
  pNichols: ap(640, 544, 1024, 576), pMeister: ap(640, 576, 1024, 608), dentil: ap(640, 608, 1024, 640), arch: ap(0, 640, 128, 768),
  y1924: ap(128, 640, 256, 704), bartell: ap(256, 640, 384, 768), lattice: ap(384, 640, 448, 704), medal: ap(448, 640, 512, 704),
  fan: ap(512, 640, 576, 704), dark: ap(580, 644, 636, 700), white: ap(644, 644, 700, 700), poster: ap(704, 640, 768, 768),
  ticket: ap(768, 640, 832, 768), studs: ap(832, 640, 1024, 768),
};
const cache = {};
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function mkTex(THREE, c, repeat) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
// stucco / painted render: near-white with a fine trowel mottle (tinted by vertex colour)
function stuccoTex(THREE) {
  if (cache.stucco) return cache.stucco;
  const T = 128, c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'), r = prng(611);
  x.fillStyle = '#f2f0ec'; x.fillRect(0, 0, T, T);
  for (let i = 0; i < 2600; i++) { const v = r() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${r() * 0.06})`; x.fillRect(r() * T | 0, r() * T | 0, 1 + (r() * 3 | 0), 1 + (r() * 2 | 0)); }
  return (cache.stucco = mkTex(THREE, c, true));
}
// horizontal lap siding (4215): 0.2 m boards, 1 tile = 1 m
function sidingTex(THREE) {
  if (cache.siding) return cache.siding;
  const T = 64, c = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'), r = prng(5);
  x.fillStyle = '#f0eeee'; x.fillRect(0, 0, T, T);
  for (let j = 0; j < 5; j++) { x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, j * 12.8 + 11, T, 2); x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(0, j * 12.8, T, 1); }
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.04})`; x.fillRect(r() * T | 0, r() * T | 0, 6, 1); }
  return (cache.siding = mkTex(THREE, c, true));
}
function aveAtlas(THREE) {
  if (cache.atlas) return cache.atlas;
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), r = prng(4326);
  x.clearRect(0, 0, 1024, 1024);
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const glass = (X, Y, W, H, warm = 0.1) => {
    const g = x.createLinearGradient(X, Y, X + W * 0.6, Y + H); g.addColorStop(0, '#6a7e90'); g.addColorStop(0.45, '#2c3844'); g.addColorStop(1, '#34404a'); x.fillStyle = g; x.fillRect(X, Y, W, H);
    for (let i = 0; i < W * H / 900; i++) R(`rgba(255,${190 + r() * 40 | 0},120,${r() * warm})`, X + r() * W, Y + H * 0.35 + r() * H * 0.6, 4 + r() * 18, 3 + r() * 10);
    const s = x.createLinearGradient(X, Y, X + W, Y + H * 0.5); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.45, 'rgba(220,235,245,0.18)'); s.addColorStop(0.55, 'rgba(255,255,255,0)'); x.fillStyle = s; x.fillRect(X, Y, W, H);
  };
  const frame = (X, Y, W, H, t) => { R('#f4f2ee', X, Y, W, t); R('#f4f2ee', X, Y + H - t, W, t); R('#f4f2ee', X, Y, t, H); R('#f4f2ee', X + W - t, Y, t, H); };
  const grid = (X, Y, W, H, nx, ny, t) => { for (let i = 1; i < nx; i++) R('#f4f2ee', X + i * W / nx - t / 2, Y, t, H); for (let j = 1; j < ny; j++) R('#f4f2ee', X, Y + j * H / ny - t / 2, W, t); };
  // storefront: big plate glass, white (tinted) frame, transom bar, bulkhead
  glass(0, 0, 256, 256, 0.25); frame(0, 0, 256, 256, 7); R('#f4f2ee', 0, 206, 256, 50); R('rgba(0,0,0,0.12)', 0, 206, 256, 4); R('#f4f2ee', 0, 34, 256, 6); R('#f4f2ee', 126, 34, 5, 172);
  // glazed door
  glass(258, 2, 60, 252, 0.3); frame(258, 2, 60, 252, 8); R('#f4f2ee', 258, 130, 60, 6); R('#c0c0c0', 304, 130, 4, 30);
  // College Inn red door: 4 x 3 lites over two panels
  R('#b31f1c', 322, 2, 60, 252); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { R('#26303a', 330 + i * 15.5, 14 + j * 26, 12, 22); R('rgba(200,220,230,0.18)', 330 + i * 15.5, 14 + j * 13 + j * 13, 12, 6); }
  R('#8e1512', 330, 130, 44, 50); R('#8e1512', 330, 190, 44, 54); R('#d8b860', 368, 150, 4, 10);
  // multi-pane transom (curtained)
  glass(384, 0, 256, 64, 0.1); R('rgba(236,232,220,0.7)', 384, 6, 256, 52); grid(384, 0, 256, 64, 10, 2, 3); frame(384, 0, 256, 64, 4);
  // casements: 3, 2, 1 lights, each light 2 x 3 panes
  const cas = (X, n, W) => { glass(X, 64, W, 128); const lw = W / n; for (let l = 0; l < n; l++) grid(X + l * lw, 64, lw, 128, 2, 3, 3); for (let l = 1; l < n; l++) R('#f4f2ee', X + l * lw - 4, 64, 8, 128); frame(X, 64, W, 128, 7); };
  cas(384, 3, 256); cas(640, 2, 128); cas(768, 1, 64);
  // 1/1 double-hung, 6-over-1, leaded diamonds
  glass(832, 0, 64, 128); frame(832, 0, 64, 128, 6); R('#f4f2ee', 832, 60, 64, 7);
  glass(896, 0, 64, 128); frame(896, 0, 64, 128, 6); R('#f4f2ee', 896, 60, 64, 7); grid(896, 0, 64, 64, 3, 2, 3);
  glass(960, 0, 64, 128); x.save(); x.beginPath(); x.rect(960, 0, 64, 128); x.clip(); x.strokeStyle = 'rgba(230,226,214,0.6)'; x.lineWidth = 1.5;
  for (let k = -128; k < 128; k += 12) { x.beginPath(); x.moveTo(960 + k, 0); x.lineTo(960 + k + 128, 128); x.stroke(); x.beginPath(); x.moveTo(960 + k + 128, 0); x.lineTo(960 + k, 128); x.stroke(); }
  x.restore(); frame(960, 0, 64, 128, 6); R('#f4f2ee', 990, 0, 4, 128);
  // Neptune pair: two sashes with 3-pane uppers
  glass(0, 768, 128, 128); frame(0, 768, 128, 128, 6); R('#f4f2ee', 60, 768, 8, 128); R('#f4f2ee', 0, 814, 128, 6); grid(0, 768, 64, 46, 3, 1, 3); grid(64, 768, 64, 46, 3, 1, 3);
  // ribbon glazing (Book Store)
  glass(768, 192, 256, 64, 0.2); for (let i = 0; i <= 8; i++) R('#c9c4ba', 768 + i * 32 - 2, 192, 4, 64); R('#c9c4ba', 768, 192, 256, 3); R('#c9c4ba', 768, 253, 256, 3);
  // half-timber fretwork for a big gable (transparent between the timbers), after "College Inn 04": sill beam, a low
  // band of round openings each pierced by a four-point star, a collar beam under the gable window, and big curved
  // leaf-shaped braces sweeping up from it, all in dark brown
  {
    const X = 0, Y = 256, T = '#3b332d';
    x.save(); x.beginPath(); x.rect(X, Y, 512, 256); x.clip();
    x.fillStyle = T; x.strokeStyle = T;
    R(T, X, Y + 236, 512, 20); R(T, X, Y + 176, 512, 10); R(T, X, Y + 120, 512, 10);
    for (let i = 0; i < 10; i++) { // lower band: dark field with round cream openings, a dark star in each
      const cx = X + 26 + i * 51.5, cy = Y + 206;
      x.fillStyle = T; x.fillRect(cx - 26, Y + 186, 52, 50);
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx, cy, 20, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over';
      x.fillStyle = T; x.beginPath(); x.moveTo(cx, cy - 15); x.lineTo(cx + 4, cy - 4); x.lineTo(cx + 15, cy); x.lineTo(cx + 4, cy + 4); x.lineTo(cx, cy + 15); x.lineTo(cx - 4, cy + 4); x.lineTo(cx - 15, cy); x.lineTo(cx - 4, cy - 4); x.closePath(); x.fill();
    }
    x.lineWidth = 12; x.lineCap = 'round';
    for (const sd of [-1, 1]) {
      // middle band: S-curves between the beams
      for (let k = 0; k < 4; k++) { const x0 = X + 256 + sd * (60 + k * 52); x.beginPath(); x.moveTo(x0, Y + 176); x.bezierCurveTo(x0 + sd * 30, Y + 160, x0 - sd * 6, Y + 138, x0 + sd * 24, Y + 128); x.stroke(); }
      // upper band: leaf braces fanning from the window (the gable window sits at the centre, Y 70-118)
      for (let k = 0; k < 3; k++) { const x0 = X + 256 + sd * (50 + k * 26); x.beginPath(); x.moveTo(x0, Y + 120); x.bezierCurveTo(x0 + sd * 70, Y + 100, x0 + sd * 10, Y + 50, x0 + sd * 60, Y + 20 + k * 22); x.stroke(); }
      x.beginPath(); x.moveTo(X + 256 + sd * 40, Y + 66); x.bezierCurveTo(X + 256 + sd * 20, Y + 40, X + 256 + sd * 30, Y + 20, X + 256, Y + 4); x.stroke();
    }
    R(T, X + 250, Y, 12, 60);
    x.restore();
  }
  // small gables: plain vertical studs on a collar beam (photo 03, the middle gable)
  { const X = 832, Y = 640, T = '#3b332d'; R(T, X, Y + 112, 192, 16); for (let i = 0; i < 9; i++) R(T, X + 8 + i * 22, Y, 9, 112); R(T, X, Y + 60, 192, 7); }
  // Davis: Gothic blind arcade (stone tint), groups of five lancets
  {
    R('#f2eee6', 512, 256, 512, 64);
    const lan = (cx, w, y0, y1) => { x.beginPath(); x.moveTo(cx - w, y1); x.lineTo(cx - w, y0 + w * 1.6); x.quadraticCurveTo(cx - w, y0 + w * 0.4, cx, y0); x.quadraticCurveTo(cx + w, y0 + w * 0.4, cx + w, y0 + w * 1.6); x.lineTo(cx + w, y1); x.closePath(); };
    for (let g = 0; g < 4; g++) for (let i = 0; i < 5; i++) {
      const cx = 512 + g * 128 + 16 + i * 24; lan(cx, 9, 262, 312); x.fillStyle = '#cfc8ba'; x.fill(); x.strokeStyle = '#9e978a'; x.lineWidth = 1.5; x.stroke();
    }
    for (let g = 0; g <= 4; g++) R('#e8e2d6', 512 + g * 128 - 4, 256, 8, 64);
    R('rgba(0,0,0,0.12)', 512, 314, 512, 6);
  }
  // marquee lettering (transparent background; drawn in white, coloured by the neon material)
  const letters = (Y, txt, font) => { x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.fillStyle = '#ffffff'; x.strokeText(txt, 768, Y + 33); x.fillText(txt, 768, Y + 33); };
  letters(320, 'NEPTUNE', 'bold 58px Georgia, "Times New Roman", serif');
  letters(384, 'VARSITY', 'bold 62px "Arial Narrow", Arial, sans-serif');
  // readerboard and LED board
  R('#f4f0e2', 0, 512, 256, 128); for (let j = 0; j < 4; j++) { let u = 18; while (u < 236) { const w = 8 + r() * 10; if (r() < 0.85) R('#1c1c22', u, 526 + j * 28, w, 16); u += w + 4 + (r() < 0.15 ? 14 : 0); } }
  R('#101014', 256, 512, 256, 128); for (let j = 0; j < 22; j++) for (let i = 0; i < 84; i++) { const on = r() < 0.32; R(on ? ['#e04a3a', '#f0c040', '#40d0b0', '#f4f0e4'][(j / 6 | 0) % 4] : '#24242a', 258 + i * 3, 514 + j * 5.6, 2, 2.5); }
  // white glazed tile
  R('#f2f0ea', 512, 512, 128, 128); for (let i = 0; i <= 8; i++) { R('#bdbab2', 512 + i * 16 - 1, 512, 2, 128); R('#bdbab2', 512, 512 + i * 16 - 1, 128, 2); }
  // plaques / friezes
  const plaque = (Y, txt, bg, fg, font) => { if (bg) R(bg, 640, Y, 384, 32); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg; x.fillText(txt, 832, Y + 17); };
  plaque(512, 'MASONIC BUILDING', '#3d5a66', '#eef0e6', 'bold 22px Georgia, serif'); R('#c8c2a8', 640, 512, 384, 3); R('#c8c2a8', 640, 541, 384, 3);
  plaque(544, 'NICHOLS  BLK', '#e8e4da', '#6a645a', 'bold 24px Georgia, serif');
  plaque(576, 'MEISTER  BUILDING', '#ece8de', '#77706a', 'bold 22px Georgia, serif');
  R('#efebe2', 640, 608, 384, 32); for (let i = 0; i < 48; i++) R('#77716a', 640 + i * 8 + 5, 622, 3, 14); R('rgba(0,0,0,0.15)', 640, 608, 384, 4);
  // College Inn entrance arch: cast-stone ring on transparent, dark lobby with a lantern
  x.beginPath(); x.moveTo(0, 768); x.lineTo(0, 704); x.arc(64, 704, 64, Math.PI, 0); x.lineTo(128, 768); x.closePath(); x.fillStyle = '#e6dcc4'; x.fill();
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(14, 768); x.lineTo(14, 706); x.arc(64, 706, 50, Math.PI, 0); x.lineTo(114, 768); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over';
  // 1924 numerals, medallion, lattice, fan (white on transparent)
  x.font = 'bold 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f4f2ee'; x.fillText('1924', 192, 673);
  x.strokeStyle = '#f4f2ee'; x.lineWidth = 6; x.beginPath(); x.ellipse(480, 672, 26, 28, 0, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.ellipse(480, 672, 14, 16, 0, 0, Math.PI * 2); x.fill();
  x.lineWidth = 4; x.save(); x.beginPath(); x.rect(384, 640, 64, 64); x.clip(); for (let k = -64; k < 64; k += 12) { x.beginPath(); x.moveTo(384 + k, 640); x.lineTo(448 + k, 704); x.stroke(); x.beginPath(); x.moveTo(448 - k, 640); x.lineTo(384 - k, 704); x.stroke(); } x.restore(); x.strokeRect(386, 642, 60, 60);
  x.beginPath(); x.moveTo(512, 704); x.arc(544, 704, 32, Math.PI, 0); x.closePath(); x.fill(); x.strokeStyle = '#b8b4aa'; x.lineWidth = 2; for (let k = 1; k < 8; k++) { const a = Math.PI + k * Math.PI / 8; x.beginPath(); x.moveTo(544, 704); x.lineTo(544 + Math.cos(a) * 30, 704 + Math.sin(a) * 30); x.stroke(); }
  // Bartell Drugs blade sign
  R('#c8231e', 256, 640, 128, 60); R('#f4f2ee', 256, 700, 128, 68); R('#202024', 262, 738, 116, 26);
  x.font = 'bold 28px Arial, sans-serif'; x.fillStyle = '#ffffff'; x.fillText('BARTELL', 320, 672); x.fillStyle = '#c8231e'; x.font = 'bold 26px Arial, sans-serif'; x.fillText('DRUGS', 320, 720);
  x.fillStyle = '#ff5a30'; x.font = 'bold 20px monospace'; x.fillText('56', 320, 752);
  R('#1a1a1e', 580, 644, 56, 56); R('#f4f2ee', 644, 644, 56, 56);
  // movie posters in cases, tiled ticket booth front
  R('#2a2a2e', 704, 640, 64, 128); R('#b03a30', 710, 648, 52, 76); R('#e8c050', 714, 700, 44, 8); R('#3a4a7a', 710, 728, 52, 34);
  R('#8a4a38', 768, 640, 64, 128); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) R((i + j) % 2 ? '#7a3e2e' : '#94523e', 768 + i * 8, 640 + j * 8, 7, 7); R('#26303a', 776, 650, 48, 40); frame(776, 650, 48, 40, 3);
  return (cache.atlas = mkTex(THREE, c, false));
}

// ------------------------------------------------------------------ the module
export default {
  name: 'The Ave storefront blocks',
  replaces: Object.values(ID),
  prep(world) {
    const fix = (id, drop) => {
      const b = world.buildings.find((q) => q.id === id); if (!b) { console.error('aveblocks prep: building ' + id + ' missing'); return; }
      const ring = []; for (let i = 0; i < b.r.length; i += 2) ring.push([b.r[i] / 10, b.r[i + 1] / 10]);
      const keep = ring.filter((p) => !drop.some((d) => NEAR(p, ...d)));
      if (keep.length !== ring.length - drop.length) { console.error('aveblocks prep: outline of ' + id + ' changed; re-check the marquee fix'); return; }
      b.r = keep.flatMap((p) => [Math.round(p[0] * 10), Math.round(p[1] * 10)]);
    };
    // the Neptune's old V marquee and the Varsity's trapezoid marquee were traced as part of the ground outline
    const nepV = [[-333.0, -568.4], [-333.1, -567.3], [-329.1, -569.7], [-324.2, -566.6]];
    fix(ID.nep, nepV); fix(ID.nepPart, nepV);
    fix(ID.varsity, [[-270.2, -517.4], [-270.3, -511.7]]);
  },
  build(ctx) {
    const { THREE, group, makeLit, building, ground } = ctx;
    // ---------------- kits (all buildings share them; frames are set per wall)
    const brick = Kit(THREE), stucco = Kit(THREE), stone = Kit(THREE), plain = Kit(THREE), roof = Kit(THREE), siding = Kit(THREE);
    const glass = GlassKit(THREE), det = GlassKit(THREE), neonT = Kit(THREE), neonR = Kit(THREE);
    brick.uvs = 1 / 2.4; stucco.uvs = 1 / 3; stone.uvs = 1 / 2.4; roof.uvs = 1 / 1.6; siding.uvs = 1;
    const KITS = [brick, stucco, stone, plain, roof, siding, glass, det, neonT, neonR];
    const rnd = prng(45);
    const lit = () => (rnd() < 0.6 ? 0.1 + rnd() * 0.2 : 0.02);
    const shopLit = () => 0.12 + rnd() * 0.1;
    // set every kit on the wall p->q of `ring` (u along the wall, +w out, v = world y)
    const wall = (ring, p, q) => { let ef; for (const k of KITS) ef = edgeFrame(k, ring, p, q, 0); return ef; };
    const setFrame = (ox, oz, tx, tz) => { for (const k of KITS) k.frame(ox, 0, oz, tx, tz); };
    const gAt = (ef, u, out = 1.2) => { const [x, z] = ef.at(u); return ground(x + ef.nx * out, z + ef.nz * out); };
    const gMin = (ef) => { let g = 1e9; for (let i = 0; i <= 8; i++) g = Math.min(g, gAt(ef, ef.L * i / 8, 0.3)); return g; };
    const gMax = (ef) => { let g = -1e9; for (let i = 0; i <= 8; i++) g = Math.max(g, gAt(ef, ef.L * i / 8, 1.2)); return g; };
    // primitives on the current frame
    const Q = (k, col, u0, u1, v0, v1, w = 0) => { k.color(col); wallQ(k, u0, u1, v0, v1, w); };
    const B = (k, col, u0, u1, v0, v1, w0, w1, skip = 'k') => { k.color(col); k.box(u0, u1, v0, v1, w0, w1, { skip }); };
    // wall u0..u1 x v0..v1 at depth w with rectangular holes [a0, a1, b0, b1]
    const holed = (k, col, u0, u1, v0, v1, holes, w = 0) => {
      k.color(col);
      const hs = holes.filter((h) => h[1] > u0 && h[0] < u1 && h[3] > v0 && h[2] < v1);
      const vs = [...new Set([v0, v1, ...hs.flatMap((h) => [Math.max(v0, h[2]), Math.min(v1, h[3])])])].sort((a, b) => a - b);
      for (let i = 0; i + 1 < vs.length; i++) {
        const a = vs[i], b = vs[i + 1]; if (b - a < 1e-3) continue;
        const cut = hs.filter((h) => h[2] <= a + 1e-4 && h[3] >= b - 1e-4).map((h) => [Math.max(u0, h[0]), Math.min(u1, h[1])]).sort((p, q) => p[0] - q[0]);
        let u = u0;
        for (const [c0, c1] of cut) { if (c0 - u > 1e-3) wallQ(k, u, c0, a, b, w); u = Math.max(u, c1); }
        if (u1 - u > 1e-3) wallQ(k, u, u1, a, b, w);
      }
    };
    // an opening: reveals in kit k (colour col) to depth d, glass card (atlas cell, frame colour fc) at the back
    const opening = (k, col, u0, u1, v0, v1, d, cell, fc = 0xffffff, e = lit(), w = 0) => {
      k.color(col);
      fq(k, [u0, v0, w - d], [u0, v0, w], [u0, v1, w], [u0, v1, w - d], [1, 0, 0]); fq(k, [u1, v0, w], [u1, v0, w - d], [u1, v1, w - d], [u1, v1, w], [-1, 0, 0]);
      fq(k, [u0, v1, w], [u1, v1, w], [u1, v1, w - d], [u0, v1, w - d], [0, -1, 0]); fq(k, [u0, v0, w - d], [u1, v0, w - d], [u1, v0, w], [u0, v0, w], [0, 1, 0]);
      glass.color(fc); glass.lit(e, () => glass.card(u0, u1, v0, v1, w - d, A[cell]));
    };
    const card = (k, cell, col, u0, u1, v0, v1, w, e = 0) => { k.color(col); if (k.lit) k.lit(e, () => k.card(u0, u1, v0, v1, w, A[cell])); else k.card(u0, u1, v0, v1, w, A[cell]); };
    // a flat roof over a ring at y (plain grey membrane) and a ring of plain walls from the ground up to `top`
    const flatRoof = (ring, y, col = 0x6e6e6a) => {
      plain.frame(0, 0, 0, 1, 0); plain.color(col);
      const tris = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of tris) {
        const P0 = [ring[i0][0], y, ring[i0][1]], P1 = [ring[i1][0], y, ring[i1][1]], P2 = [ring[i2][0], y, ring[i2][1]];
        if ((P1[0] - P0[0]) * (P2[2] - P0[2]) - (P1[2] - P0[2]) * (P2[0] - P0[0]) < 0) plain.tri(P0, P1, P2); else plain.tri(P0, P2, P1);
      }
    };
    // quad / tri with winding picked so the face normal points along local n (for roofs)
    const fq = (k, a, b, c, d, n) => { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) k.quad(a, d, c, b); else k.quad(a, b, c, d); };
    const ft = (k, a, b, c, n) => { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) k.tri(a, c, b); else k.tri(a, b, c); };
    const ringOf = (id) => { const b = building(id); if (!b) { console.warn('aveblocks: missing ' + id); return null; } return { b, ring: b.ring.map((p) => [p[0], p[1]]) }; };
    const edgesOf = (ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]).filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.3);
    // plain back / party walls: everything that isn't a modelled front
    const backWalls = (ring, top, k, col, isFront, winCell, winStep = 0) => {
      for (const [p, q] of edgesOf(ring)) {
        const ef = wall(ring, p, q); if (isFront(ef)) continue;
        const g0 = gMin(ef) - 0.6;
        Q(k, col, 0, ef.L, g0, top, 0);
        if (winCell && winStep && ef.L > 4) { // a few windows on exposed side / alley walls (inferred)
          const n = Math.floor((ef.L - 2) / winStep);
          for (let i = 0; i < n; i++) { const u = 1 + (i + 0.5) * (ef.L - 2) / n; for (let v = gMax(ef) + 4.6; v + 1.6 < top - 0.5; v += 3.3) card(glass, winCell, 0x5a5048, u - 0.5, u + 0.5, v, v + 1.5, 0.03, lit()); }
        }
      }
    };
    const facing = (ef, nx, nz) => ef.nx * nx + ef.nz * nz > 0.9;
    const counts = {};
    const mark = (name, t0) => { counts[name] = KITS.reduce((s, k) => s + k.count(), 0) - t0; };
    const total = () => KITS.reduce((s, k) => s + k.count(), 0);

    // ===================================================================== College Inn
    // footprint ~33 m along NE 40th (south front, z 69) x 13.5 m along the Ave (west front, x -265)
    {
      const t0 = total(); const R0 = ringOf(ID.inn);
      if (R0) {
        const { b, ring } = R0;
        const STUC = 0xe6d29a, TRIM = 0x4a3a30, BRK = 0x8c4a3a, GRN = 0x263a30, SHG = 0x4c4f50;
        const WTRIM = 0x7a6454, WGRN = 0x5e7e6a; // window tints: frames read dark brown / green, glass stays light
        const x0 = -265.4, x1 = -232.3, zS = 69.0, zN = 55.6, zR = (zS + zN) / 2;
        const gSW = ground(x0 - 1.5, zS + 1.5);
        const lv = { beam: gSW + 4.4, s2: gSW + 5.4, h2: gSW + 7.1, s3: gSW + 8.3, h3: gSW + 10.0 };
        const E = lv.h3 + 0.7, RISE = 5.6; // eave just over the 3rd-floor windows (photos); main ridge E-W
        // ---- walls of the outline: south (NE 40th) and west (Ave) are the fronts
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q), L = ef.L, g0 = gMin(ef) - 0.6;
          const south = facing(ef, 0, 1), west = facing(ef, -1, 0), east = facing(ef, 1, 0);
          if (!south && !west) {
            // back and east walls: stucco over a brick base; east is a gable end (built with the roof)
            Q(brick, BRK, 0, L, g0, gAt(ef, L / 2, 0.5) + 1.0); Q(stucco, STUC, 0, L, gAt(ef, L / 2, 0.5) + 1.0, E);
            if (!east && L > 6) for (const u of [3, 7.5, 12, 16.5, 21, 25.5, 30].filter((u) => u < L - 1.5)) for (const [s, h] of [[lv.s2, lv.h2], [lv.s3, lv.h3]]) card(glass, 'cas2', WTRIM, u - 0.7, u + 0.7, s, h, 0.03, lit());
            continue;
          }
          // ground floor: brick piers, shop glass + transom, dark-green beam; stucco above with oriels
          const bays = south ? [[0.3, 4.7], [5.5, 9.8], [10.6, 14.8], [17.6, 21.6], [22.4, 26.6], [27.4, 32.4]] : [[0.4, 5.6], [6.4, 12.6]];
          const entry = south ? [15.0, 17.4] : null;
          const holes = bays.map(([a, c]) => [a, c, -50, lv.beam - 0.5]);
          if (entry) holes.push([entry[0], entry[1], -50, lv.beam - 0.5]);
          holed(brick, BRK, 0, L, g0, lv.beam - 0.5, holes);
          for (const [a, c] of bays) {
            const gb = gAt(ef, (a + c) / 2);
            Q(brick, BRK, a, c, g0, gb + 0.45, -0.25); // brick sill wall under the glass
            const door = rnd() < 0.5 && c - a > 3.5;
            opening(brick, BRK, a, c, gb + 0.45, lv.beam - 0.5, 0.25, 'transom', WGRN, shopLit(), 0); // reveals; the card is replaced below
            glass.color(WGRN);
            // split the opening: shop glass (lower) + multi-pane transom (upper ~0.9 m)
            const tY = lv.beam - 1.45;
            glass.lit(shopLit(), () => glass.card(a, door ? c - 1.2 : c, gb + 0.45, tY, -0.22, A.shop));
            if (door) { glass.color(0xffffff); glass.lit(0.06, () => glass.card(c - 1.1, c - 0.1, gb, gb + 2.3, -0.22, A.red)); glass.color(GRN); glass.lit(0.2, () => glass.card(c - 1.2, c, gb + 2.3, tY, -0.22, A.dark)); }
            plain.color(GRN); plain.box(a, c, tY - 0.06, tY + 0.06, -0.25, -0.18, { skip: 'k' });
          }
          if (entry) { // round-arched stone entrance with the red hotel door
            const [a, c] = entry, gb = gAt(ef, (a + c) / 2);
            Q(brick, BRK, a, c, gb + 3.7, lv.beam - 0.5, 0);
            card(det, 'arch', 0xffffff, a - 0.2, c + 0.2, gb + 0.0, gb + 3.9, 0.04, 0.2);
            card(glass, 'red', 0xffffff, (a + c) / 2 - 0.55, (a + c) / 2 + 0.55, gb, gb + 2.4, -0.3, 0.06);
            Q(plain, 0x2a2624, a, c, gb, gb + 3.7, -0.32); card(glass, 'transom', 0x263a30, (a + c) / 2 - 0.6, (a + c) / 2 + 0.6, gb + 2.5, gb + 3.2, -0.29, 0.4);
            stone.color(0xe6dcc4); for (const [s2, n] of [[a, 1], [c, -1]]) fq(stone, [s2, gb, -0.32], [s2, gb, 0], [s2, gb + 3.7, 0], [s2, gb + 3.7, -0.32], [n, 0, 0]);
          }
          B(plain, GRN, -0.05, L + 0.05, lv.beam - 0.5, lv.beam, -0.02, 0.06); // the green beam over the shopfronts
          // upper floors
          const oriels = south ? [[2.6, 2.4, 3], [6.2, 2.4, 3], [10.6, 2.9, 3], [16.4, 2.9, 3], [21.4, 2.1, 2], [26.4, 2.9, 3], [31.0, 2.6, 3]]
            : [[3.0, 2.9, 3], [8.0, 2.9, 3]];
          const singles = south ? [13.5, 18.9, 23.9, 28.7] : [5.5, 11.4];
          const up = []; for (const [c, w] of oriels) up.push([c - w / 2 - 0.15, c + w / 2 + 0.15, -50, 50]);
          for (const c of singles) for (const [s, h] of [[lv.s2, lv.h2], [lv.s3, lv.h3]]) up.push([c - 0.42, c + 0.42, s, h]);
          // stucco wall between the beam and the eave, with holes for single windows (oriels sit proud of it)
          holed(stucco, STUC, 0, L, lv.beam, E, up.filter((h) => h[2] > -50));
          for (const c of singles) for (const [s, h] of [[lv.s2, lv.h2], [lv.s3, lv.h3]]) { opening(stucco, STUC, c - 0.42, c + 0.42, s, h, 0.15, 'cas1', WTRIM); B(plain, TRIM, c - 0.55, c + 0.55, s - 0.12, s, -0.02, 0.12); }
          for (const [c, w, n] of oriels) {
            const a = c - w / 2, e = c + w / 2, D = 0.6, cb = lv.s2 - 0.75; // corbel bottom
            stucco.color(STUC);
            holed(stucco, STUC, a, e, lv.s2 - 0.25, lv.h3 + 0.35, [[a + 0.15, e - 0.15, lv.s2, lv.h2], [a + 0.15, e - 0.15, lv.s3, lv.h3]], D);
            stucco.box(a, e, lv.s2 - 0.25, lv.h3 + 0.35, 0, D, { skip: 'fk' });
            for (const [s, h] of [[lv.s2, lv.h2], [lv.s3, lv.h3]]) { opening(stucco, STUC, a + 0.15, e - 0.15, s, h, 0.08, n === 3 ? 'cas3' : 'cas2', WTRIM, lit(), D); B(plain, TRIM, a - 0.05, e + 0.05, s - 0.12, s, D - 0.02, D + 0.1); }
            // rounded corbel: three facets from the oriel bottom back to the wall
            const pr = [[D, lv.s2 - 0.25], [D * 0.92, cb + 0.28], [D * 0.62, cb + 0.05], [0, cb]];
            for (let i = 0; i < 3; i++) {
              const [w0, v0] = pr[i], [w1, v1] = pr[i + 1];
              fq(stucco, [a, v0, w0], [e, v0, w0], [e, v1, w1], [a, v1, w1], [0, -0.5, 1]);
              ft(stucco, [a, v0, w0], [a, v1, w1], [a, lv.s2 - 0.25, 0], [-1, 0, 0]); ft(stucco, [e, v0, w0], [e, v1, w1], [e, lv.s2 - 0.25, 0], [1, 0, 0]);
            }
            B(plain, TRIM, a - 0.05, e + 0.05, lv.h3 + 0.35, lv.h3 + 0.5, -0.02, D + 0.12, ''); // oriel cap
          }
        }
        // ---- roofs: main gable (ridge E-W), cross gables on the 40th St front, gable ends west (Ave) and east
        setFrame(x0, zS, 1, 0); // u = x - x0 (0..33.1), w = z - zS (0 at the south front, -13.4 at the back)
        const Wn = zN - zS, Wm = (zR - zS), Lx = x1 - x0, TOP = E + RISE, OV = 0.55;
        roof.color(SHG);
        fq(roof, [-OV, E - 0.35, OV], [Lx + OV, E - 0.35, OV], [Lx + OV, TOP, Wm], [-OV, TOP, Wm], [0, 1, 1]);
        fq(roof, [-OV, E - 0.35, Wn - OV], [Lx + OV, E - 0.35, Wn - OV], [Lx + OV, TOP, Wm], [-OV, TOP, Wm], [0, 1, -1]);
        // gable ends (west = Ave front: half-timber over two casements; east plain)
        for (const [u, sgn] of [[0, -1], [Lx, 1]]) {
          stucco.color(STUC); ft(stucco, [u, E, 0], [u, E, Wn], [u, TOP, Wm], [sgn, 0, 0]);
          if (sgn < 0) { // fretwork card on the west gable: u-plane, map the atlas triangle onto it
            det.color(0xffffff); det.lit(0, () => det.tri([u - 0.03, E + 0.05, Wn + 0.4], [u - 0.03, E + 0.05, -0.4], [u - 0.03, TOP - 0.2, Wm], [A.timber[0], A.timber[1]], [A.timber[2], A.timber[1]], [(A.timber[0] + A.timber[2]) / 2, A.timber[3]]));
            glass.color(WTRIM); glass.lit(lit(), () => glass.cardNU(u - 0.05, Wm - 1.0, Wm + 1.0, E + 2.85, E + 3.8, A.cas2));
          }
          plain.color(TRIM); // bargeboards
          for (const [wa, wb] of [[OV, Wm], [Wn - OV, Wm]]) fq(plain, [u + sgn * 0.6, E - 0.4, wa], [u + sgn * 0.6, TOP + 0.05, wb], [u + sgn * 0.6, TOP + 0.4, wb], [u + sgn * 0.6, E - 0.05, wa], [sgn, 0, 0]);
        }
        // cross gables: [centre u, width, rise above the eave, fretwork?]
        for (const [cu, w, rise, fret] of [[6.2, 5.0, 3.4, false], [13.5, 9.8, 5.9, true], [21.4, 5.0, 3.4, false], [28.7, 8.6, 5.6, true]]) {
          const a = cu - w / 2, e = cu + w / 2, ap2 = E + rise, back = Wm * Math.min(1, rise / RISE) - 0.2;
          stucco.color(STUC); ft(stucco, [a, E - 0.05, 0], [e, E - 0.05, 0], [cu, ap2, 0], [0, 0, 1]);
          if (fret) { det.color(0xffffff); det.lit(0, () => det.tri([a + 0.2, E + 0.1, 0.04], [e - 0.2, E + 0.1, 0.04], [cu, ap2 - 0.25, 0.04], [A.timber[0], A.timber[1]], [A.timber[2], A.timber[1]], [(A.timber[0] + A.timber[2]) / 2, A.timber[3]])); card(glass, 'cas2', WTRIM, cu - 1.0, cu + 1.0, E + 3.0, E + 3.95, 0.06, lit()); }
          else { det.color(0xffffff); det.lit(0, () => det.tri([a + 0.2, E + 0.1, 0.04], [e - 0.2, E + 0.1, 0.04], [cu, ap2 - 0.2, 0.04], [A.studs[0], A.studs[1]], [A.studs[2], A.studs[1]], [(A.studs[0] + A.studs[2]) / 2, A.studs[3]])); card(glass, 'cas2', WTRIM, cu - 0.75, cu + 0.75, E + 0.5, E + 1.6, 0.06, lit()); }
          roof.color(SHG);
          fq(roof, [a - 0.4, E - 0.35, OV], [cu, ap2 + 0.1, OV], [cu, ap2 + 0.1, back], [a - 0.4, E - 0.35, back], [-1, 1, 0]);
          fq(roof, [e + 0.4, E - 0.35, OV], [cu, ap2 + 0.1, OV], [cu, ap2 + 0.1, back], [e + 0.4, E - 0.35, back], [1, 1, 0]);
          if (rise > RISE) { stucco.color(STUC); ft(stucco, [a + (cu - a) * 0.4, E + RISE * 0.4, back], [e - (e - cu) * 0.4, E + RISE * 0.4, back], [cu, ap2, back], [0, 0, -1]); }
          plain.color(TRIM);
          fq(plain, [a - 0.4, E - 0.4, OV + 0.02], [cu, ap2 + 0.05, OV + 0.02], [cu, ap2 + 0.45, OV + 0.02], [a - 0.4, E - 0.05, OV + 0.02], [0, 0, 1]);
          fq(plain, [cu, ap2 + 0.05, OV + 0.02], [e + 0.4, E - 0.4, OV + 0.02], [e + 0.4, E - 0.05, OV + 0.02], [cu, ap2 + 0.45, OV + 0.02], [0, 0, 1]);
          B(plain, TRIM, a - 0.2, e + 0.2, E - 0.25, E + 0.05, -0.02, 0.35, ''); // gable sill beam
          for (const u of [a + 0.3, e - 0.3]) B(plain, TRIM, u - 0.15, u + 0.15, E - 0.9, E - 0.25, 0, 0.35, ''); // brackets
        }
        // eave fascia along the south front between the gables, gutters
        B(plain, TRIM, -OV, Lx + OV, E - 0.5, E - 0.3, 0, OV, '');
        // brick chimney at the NW (photo 06, left)
        B(brick, BRK, 0.6, 2.2, E - 1, TOP + 0.4, Wn + 0.5, Wn + 2.2, '');
        mark('College Inn', t0);
      }
    }

    // ===================================================================== Neptune Theatre
    {
      const t0 = total(); const RO = ringOf(ID.nep), RP = ringOf(ID.nepPart);
      if (RO && RP) {
        const CREAM = 0xe6dcc4, TC = 0xefe7d4;
        const topF = RP.b.y + RP.b.h, topA = RO.b.y + RO.b.h;
        const zSplit = (x) => -555.5 + (x + 339.8) * (0.5 / 32.7);
        for (const [p, q] of edgesOf(RO.ring)) {
          const ef = wall(RO.ring, p, q), L = ef.L, g0 = gMin(ef) - 0.6;
          const north = facing(ef, 0, -1), west = facing(ef, -1, 0);
          // the front block (13 m deep) is 3 storeys; the auditorium behind rises to the outline's lidar top
          if (north) { neptuneFront(ef, L, g0, topF, 9, true); continue; }
          // side walls: split at the back of the front block
          const [xa, za] = ef.at(0), [xb, zb] = ef.at(L);
          const zs = zSplit(xa), t = (zs - za) / ((zb - za) || 1);
          if (t > 0 && t < 1) {
            const us = t * L, front = za < zs ? [0, us] : [us, L], back = za < zs ? [us, L] : [0, us];
            if (west) neptuneSide(ef, front[0], front[1], g0, topF); // Brooklyn side of the front block, 4 bays
            else Q(brick, CREAM, front[0], front[1], g0, topF);
            Q(brick, CREAM, back[0], back[1], g0, topA);
            B(stone, TC, back[0], back[1], topA - 0.5, topA, 0, 0.15);
          } else Q(brick, CREAM, 0, L, g0, topA);
        }
        // the auditorium's north wall above the front block, roofs
        {
          const xa = -339.8, xb = -307.1, za = -555.5, zb = -555.0, L = Math.hypot(xb - xa, zb - za);
          setFrame(xb, zb, (xa - xb) / L, (za - zb) / L); // u runs west so +w faces north
          Q(brick, CREAM, 0, L, topF - 0.5, topA);
          B(stone, TC, 0, L, topA - 0.5, topA, 0, 0.15);
        }
        flatRoof(RP.ring, topF - 0.6);
        flatRoof([[-339.8, -555.5], [-307.1, -555.0], [-307.7, -535.3], [-340.0, -535.7]], topA - 0.1);
        mark('Neptune', t0);
      }
      // front along NE 45th: paired windows in toothed panels, storefronts, the marquee
      function neptuneFront(ef, L, g0, top, nb, marquee) {
        const CREAM = 0xe6dcc4, TAN = 0xc2a27a, TC = 0xefe7d4;
        const gs = Math.max(...[0.2, 0.5, 0.8].map((t) => gAt(ef, L * t)));
        const v = { gf: gs + 4.6, s2: gs + 5.6, h2: gs + 7.6, s3: gs + 9.0, h3: gs + 11.0 };
        const bw = L / nb, holes = [];
        for (let i = 0; i < nb; i++) { const c = (i + 0.5) * bw; for (const [s, h] of [[v.s2, v.h2], [v.s3, v.h3]]) holes.push([c - 1.15, c + 1.15, s, h]); }
        // storefront openings in the ground floor (one per bay; the marquee bay is the theatre entrance)
        const muu = Math.min(Math.max(ef.uOf(-329.1, -568.0), 4.5), L - 4.5);
        for (let i = 0; i < nb; i++) { const a = i * bw + 0.45, c = (i + 1) * bw - 0.45; holes.push([a, c, -50, v.gf - 0.35]); }
        holed(brick, CREAM, 0, L, g0, top, holes);
        // tan toothed brick frames round each window panel (photo "Neptune Records")
        for (let i = 0; i < nb; i++) {
          const c = (i + 0.5) * bw;
          for (const [s, h] of [[v.s2, v.h2], [v.s3, v.h3]]) {
            opening(brick, CREAM, c - 1.15, c + 1.15, s, h, 0.18, 'pair', 0xe8e4da);
            let t = 0; for (let y = s - 0.3; y < h + 0.25; y += 0.3, t++) { const ext = t % 2 ? 0.2 : 0.38; B(brick, TAN, c - 1.15 - ext, c - 1.15, y, y + 0.3, 0, 0.03, 'k'); B(brick, TAN, c + 1.15, c + 1.15 + ext, y, y + 0.3, 0, 0.03, 'k'); }
            B(stone, TC, c - 1.3, c + 1.3, s - 0.15, s, 0, 0.1);
          }
        }
        // belt course over the storefronts, cornice and parapet coping
        B(stone, TC, -0.1, L + 0.1, v.gf - 0.35, v.gf + 0.1, 0, 0.12);
        B(stone, TC, -0.2, L + 0.2, top - 0.9, top - 0.6, 0, 0.35);
        B(stone, TC, -0.1, L + 0.1, top - 0.15, top, -0.1, 0.12);
        // storefronts: white-tile bulkheads, plate glass, sign band (signs from ave.js mount here)
        for (let i = 0; i < nb; i++) {
          const a = i * bw + 0.45, c = (i + 1) * bw - 0.45, gb = gAt(ef, (a + c) / 2);
          const isEntry = marquee && Math.abs((a + c) / 2 - muu) < bw * 0.6;
          if (isEntry) { // recessed lobby: doors at the back, poster cases, tiled ticket booth in the middle
            opening(brick, CREAM, a, c, gb, v.gf - 0.35, 2.3, 'dark', 0xffffff, 0.15);
            for (let k = 0; k < 3; k++) card(glass, 'door', 0x3a3430, a + 0.3 + k * 0.85, a + 1.1 + k * 0.85, gb, gb + 2.4, -2.25, 0.35);
            card(glass, 'poster', 0xffffff, c - 0.9, c - 0.2, gb + 0.6, gb + 2.2, -2.25, 0.6);
            const mc = (a + c) / 2; B(plain, 0x8a4a38, mc - 0.6, mc + 0.6, gb - 0.1, gb + 1.2, -1.6, -0.5, 'k');
            card(glass, 'ticket', 0xffffff, mc - 0.6, mc + 0.6, gb, gb + 2.3, -0.49, 0.4);
            Q(plain, 0x8a4a38, mc - 0.6, mc + 0.6, gb + 2.3, gb + 2.4, -0.49); B(plain, 0x8a4a38, mc - 0.65, mc + 0.65, gb + 2.3, gb + 2.45, -1.65, -0.45, '');
          } else {
            opening(brick, CREAM, a, c, gb, v.gf - 0.35, 0.35, 'dark', 0xffffff, 0.05);
            card(glass, 'shop', 0xd8d4cc, a, c, gb + 0.55, gb + 3.0, -0.32, shopLit());
            card(det, 'tile', 0xffffff, a, c, gb, gb + 0.55, -0.3);
            Q(stone, TC, a, c, gb + 3.0, v.gf - 0.35, -0.3);
          }
        }
        // the marquee (2024): box with rounded teal ends, LED face, NEPTUNE neon letters on top
        if (marquee) {
          const m0 = muu - 4.3, m1 = muu + 4.3, y0 = v.gf - 0.2, y1 = y0 + 3.3, D = 1.7, TEAL = 0x6fcdb4, BLUE = 0x2f4f9a;
          B(plain, BLUE, m0, m1, y0, y0 + 0.4, 0, D + 0.1, '');
          B(plain, 0x2a2c34, m0 + 0.2, m1 - 0.2, y0 + 0.4, y1, 0.2, D, '');
          card(glass, 'led', 0xffffff, m0 + 0.9, m1 - 0.9, y0 + 0.6, y1 - 0.3, D + 0.02, 0.25);
          B(plain, 0xe8d8a8, m0 + 0.2, m1 - 0.2, y0 + 0.4, y0 + 0.6, 0.2, D + 0.04, ''); // ribbed light trough
          for (const [s0, s1] of [[m0, m0 + 0.9], [m1 - 0.9, m1]]) for (let k = 0; k < 4; k++) { const ya = y0 + 0.5 + k * 0.72; plain.color(TEAL); plain.cyl((s0 + s1) / 2, D * 0.55, 0.45, 0.45, ya, ya + 0.55, 8, true); }
          B(plain, BLUE, m0, m1, y1, y1 + 0.25, 0, D + 0.1, '');
          // NEPTUNE letters standing on top, facing the street
          neonT.color(0xffffff); neonT.card(m0 + 0.6, m1 - 0.6, y1 + 0.25, y1 + 1.35, D * 0.6, A.neptune);
          B(plain, 0x2f6f60, m0 + 0.6, m1 - 0.6, y1 + 0.25, y1 + 0.35, D * 0.5, D * 0.6, '');
        }
      }
      function neptuneSide(ef, u0, u1, g0, top) {
        const CREAM = 0xe6dcc4, TC = 0xefe7d4;
        const gs = Math.max(gAt(ef, u0 + 1), gAt(ef, u1 - 1));
        const v = { gf: gs + 4.6, s2: gs + 5.6, h2: gs + 7.6, s3: gs + 9.0, h3: gs + 11.0 };
        const n = 4, bw = (u1 - u0) / n, holes = [];
        for (let i = 0; i < n; i++) { const c = u0 + (i + 0.5) * bw; for (const [s, h] of [[v.s2, v.h2], [v.s3, v.h3]]) holes.push([c - 1.1, c + 1.1, s, h]); }
        // corner storefront (deli) in the bay at the 45th St corner, the rest blank with one door
        const corner = ef.uOf(-339.5, -568.5) < (u0 + u1) / 2 ? [u0 + 0.5, u0 + bw * 1.6] : [u1 - bw * 1.6, u1 - 0.5];
        holes.push([corner[0], corner[1], -50, v.gf - 0.35]);
        holed(brick, CREAM, u0, u1, g0, top, holes);
        for (let i = 0; i < n; i++) { const c = u0 + (i + 0.5) * bw; for (const [s, h] of [[v.s2, v.h2], [v.s3, v.h3]]) { opening(brick, CREAM, c - 1.1, c + 1.1, s, h, 0.18, 'pair', 0xe8e4da); B(stone, TC, c - 1.25, c + 1.25, s - 0.15, s, 0, 0.1); } }
        const gb = gAt(ef, (corner[0] + corner[1]) / 2);
        opening(brick, CREAM, corner[0], corner[1], gb, v.gf - 0.35, 0.3, 'shop', 0xd8d4cc, shopLit());
        B(stone, TC, u0 - 0.1, u1 + 0.1, v.gf - 0.35, v.gf + 0.1, 0, 0.12);
        B(stone, TC, u0 - 0.2, u1 + 0.2, top - 0.9, top - 0.6, 0, 0.35);
        B(stone, TC, u0 - 0.1, u1 + 0.1, top - 0.15, top, -0.1, 0.12);
      }
    }

    // ===================================================================== University Book Store
    {
      const t0 = total(); const R0 = ringOf(ID.book);
      if (R0) {
        const { b, ring } = R0;
        const TANP = 0xbba582, FIN = 0xcab592, BRK = 0xa88a6c, PURP = 0x4b2e83, top = b.y + b.h;
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q), L = ef.L, g0 = gMin(ef) - 0.6;
          if (!facing(ef, -1, 0)) {
            const lowSouth = ef.at(0)[1] > -470 && ef.at(L)[1] > -470; // the south wall belongs to the low part
            Q(stucco, TANP, 0, L, g0, lowSouth ? gMax(ef) + 8.6 : top); continue;
          }
          // the Ave front: u runs from one end to the other; find u of the split between fins and the low part
          const uN = ef.uOf(-253.4, -519.5) < L / 2 ? 0 : L, dirN = uN === 0 ? 1 : -1;
          const uSplit = uN + dirN * 53.5; // fin block ~3/4 of the front (photo 02)
          const [fa, fb] = [Math.min(uN, uSplit), Math.max(uN, uSplit)], [la, lb] = [Math.min(uSplit, L - uN), Math.max(uSplit, L - uN)];
          const gN = gAt(ef, Math.abs(uN - 1)), lowTop = gAt(ef, (la + lb) / 2) + 8.6;
          // ground floor: tan brick piers every 4 fins, recessed glass, purple fascia; follows the slope bay by bay
          const step = 1.6, nB = Math.round(L / (step * 4)), bw = L / nB;
          for (let i = 0; i < nB; i++) {
            const a = i * bw, c = (i + 1) * bw, gb = gAt(ef, (a + c) / 2), fz = gb + 4.0;
            B(brick, BRK, a, a + 0.8, g0, fz, -0.05, 0.12, 'k');
            Q(stucco, TANP, a + 0.8, c, gb + 3.3, fz, 0);
            Q(stucco, TANP, a + 0.8, c, g0, gb + 0.35, -0.3);
            const door = i % 3 === 1;
            card(glass, 'shop', 0x8a8478, a + 0.8, door ? c - 1.9 : c, gb + 0.35, gb + 3.3, -0.3, shopLit());
            if (door) card(glass, 'door', 0x8a8478, c - 1.9, c, gb, gb + 3.3, -0.3, 0.4);
            stucco.color(TANP); for (const [s, n] of [[a + 0.8, 1], [c, -1]]) fq(stucco, [s, g0, -0.3], [s, g0, 0], [s, gb + 3.3, 0], [s, gb + 3.3, -0.3], [n, 0, 0]);
            fq(stucco, [a + 0.8, gb + 3.3, -0.3], [c, gb + 3.3, -0.3], [c, gb + 3.3, 0], [a + 0.8, gb + 3.3, 0], [0, -1, 0]);
            Q(plain, PURP, a, c, fz, fz + 0.45, 0.16); B(plain, PURP, a, c, fz - 0.02, fz, 0, 0.16, 'fk'); B(plain, PURP, a, c, fz + 0.45, fz + 0.47, 0, 0.16, 'fk');
            Q(stucco, TANP, a, c, fz, Math.max(fz + 0.5, gN + 4.6), 0);
          }
          // fin block: two floors of ribbon glazing behind tan fins
          const v2 = [gN + 4.9, gN + 7.2], v3 = [gN + 8.0, gN + 10.3];
          Q(stucco, TANP, fa, fb, gN + 4.4, v2[0], -0.05); Q(stucco, TANP, fa, fb, v2[1], v3[0], -0.05); Q(stucco, TANP, fa, fb, v3[1], top, -0.05);
          for (let u = fa; u < fb - 0.1; u += 3.2) { const e = Math.min(fb, u + 3.2); card(glass, 'ribbon', 0xffffff, u, e, v2[0], v2[1], -0.06, lit()); card(glass, 'ribbon', 0xffffff, u, e, v3[0], v3[1], -0.06, lit()); }
          for (let u = fa; u <= fb + 0.01; u += step) B(plain, FIN, u - 0.09, u + 0.09, gN + 4.4, top + 0.15, -0.05, 0.5, 'k');
          B(plain, FIN, fa - 0.1, fb + 0.1, top, top + 0.25, -0.05, 0.55, 'k');
          // low south part: plain tan, two bands of windows
          Q(stucco, TANP, la, lb, gN + 4.4, lowTop, 0);
          for (let u = la + 0.8; u + 2.4 < lb; u += 3.2) card(glass, 'ribbon', 0xffffff, u, u + 2.4, lowTop - 3.3, lowTop - 1.2, 0.02, lit());
        }
        // roofs
        flatRoof(ring.map((p) => p), top - 0.05);
        mark('Book Store', t0);
      }
    }

    // ===================================================================== Varsity Theatre (Meister Building)
    {
      const t0 = total(); const R0 = ringOf(ID.varsity);
      if (R0) {
        const { b, ring } = R0;
        const WT = 0xebe7dc, GREY = 0xb4b2ac, topF = b.y + 10.0, topA = b.y + 13.1;
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q), L = ef.L, g0 = gMin(ef) - 0.6;
          if (!facing(ef, 1, 0)) {
            // side walls: the front 5 m at the front height, then the auditorium
            const [xa] = ef.at(0), [xb] = ef.at(L);
            if (Math.abs(xa - xb) > 3) { // north / south walls: the 5 m front strip is lower than the auditorium
              const uc = Math.abs(-277.4 - xa) / Math.abs(xb - xa) * L, fr = xa > xb ? [0, uc] : [uc, L], bk = xa > xb ? [uc, L] : [0, uc];
              Q(stone, WT, fr[0], fr[1], g0, topF); Q(stucco, GREY, bk[0], bk[1], g0, topA);
            } else Q(stucco, GREY, 0, L, g0, topA);
            continue;
          }
          const gs = gAt(ef, L / 2), F = (y) => gs + y;
          const y = { base: F(3.5), cor: F(7.0), frz: F(7.6), top: topF };
          // white tile ground floor: three dark entrance doors, poster cases at the sides
          holed(stone, WT, 0, L, y.base, y.top, []);
          card(det, 'tile', 0xffffff, 0, 3.0, g0, y.base, 0.01); card(det, 'tile', 0xffffff, L - 3.0, L, g0, y.base, 0.01);
          card(det, 'tile', 0xffffff, 3.0, L - 3.0, gs + 2.5, y.base, 0.01);
          for (const u of [1.6, L - 2.4]) card(glass, 'poster', 0xffffff, u, u + 0.8, gs + 0.7, gs + 2.2, 0.03, 0.6);
          Q(plain, 0x1e1c1c, 3.0, L - 3.0, gs, gs + 2.5, -0.3);
          for (let k = 0; k < 4; k++) { const u = 3.4 + k * (L - 6.8) / 4; card(glass, 'door', 0x2a2420, u + 0.1, u + (L - 6.8) / 4 - 0.1, gs, gs + 2.4, -0.28, 0.35); }
          stone.color(WT); fq(stone, [3.0, gs, -0.3], [3.0, gs, 0.02], [3.0, gs + 2.5, 0.02], [3.0, gs + 2.5, -0.3], [1, 0, 0]); fq(stone, [L - 3.0, gs, 0.02], [L - 3.0, gs, -0.3], [L - 3.0, gs + 2.5, -0.3], [L - 3.0, gs + 2.5, 0.02], [-1, 0, 0]); fq(stone, [3.0, gs + 2.5, -0.3], [L - 3.0, gs + 2.5, -0.3], [L - 3.0, gs + 2.5, 0.02], [3.0, gs + 2.5, 0.02], [0, -1, 0]);
          // dentil cornice + MEISTER BUILDING frieze
          B(stone, WT, -0.1, L + 0.1, y.cor - 0.05, y.cor + 0.35, 0, 0.3, '');
          card(det, 'dentil', 0xffffff, -0.1, L + 0.1, y.cor - 0.35, y.cor - 0.05, 0.2);
          B(stone, WT, -0.1, L + 0.1, y.cor - 0.35, y.cor - 0.05, 0, 0.18, 'f');
          card(det, 'pMeister', 0xffffff, L / 2 - 2.3, L / 2 + 2.3, y.frz, y.frz + 0.3, 0.05);
          // stepped Deco parapet: end pylons to the top, horizontal grooves stepping up to the middle
          for (const [a, c] of [[0, 1.3], [L - 1.3, L]]) B(stone, WT, a, c, y.cor + 0.35, y.top + 0.4, 0, 0.25, '');
          for (let k = 0; k < 4; k++) { const yy = y.frz + 0.7 + k * 0.55, ins = 1.3 + (3 - k) * 0.8; B(stone, 0xd6d2c8, ins, L - ins, yy, yy + 0.06, 0, 0.06, ''); }
          B(stone, WT, 1.3, L - 1.3, y.top - 0.15, y.top + 0.1, -0.05, 0.12, '');
          // the marquee (its plan is the trapezoid OSM traced): green canopy band with a bulb soffit, two readerboards
          // angled back from the flat centre to the wall, the gold VARSITY panel with red neon on the flat front
          const my = gs + 3.6, D = 2.05, GOLD = 0xd0a848, vc = L / 2, cw = 2.85;
          const plan = [[0.25, 0.3], [vc - cw, D], [vc + cw, D], [L - 0.25, 0.3]];
          for (let i = 0; i < 3; i++) {
            const [u0, w0] = plan[i], [u1, w1] = plan[i + 1], n = [w1 - w0, 0, -(u1 - u0)].map((x) => -x);
            plain.color(0x2b5a3a); fq(plain, [u0, my, w0], [u1, my, w1], [u1, my + 0.55, w1], [u0, my + 0.55, w0], n);
            plain.color(0xf4e6b0); fq(plain, [u0, my, w0], [u1, my, w1], [u1, my, 0], [u0, my, 0], [0, -1, 0]);
            plain.color(0x24282a); fq(plain, [u0, my + 0.55, w0], [u1, my + 0.55, w1], [u1, my + 0.55, 0], [u0, my + 0.55, 0], [0, 1, 0]);
            if (i === 1) continue;
            // readerboard on this angled side: [left, right] as seen from the street
            const Lp = i === 0 ? plan[0] : plan[2], Rp = i === 0 ? plan[1] : plan[3], r = A.reader;
            glass.color(0xffffff);
            glass.lit(0.45, () => glass.quad([Lp[0], my + 0.6, Lp[1]], [Rp[0], my + 0.6, Rp[1]], [Rp[0], my + 3.0, Rp[1]], [Lp[0], my + 3.0, Lp[1]], [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]));
            plain.color(GOLD); fq(plain, [Lp[0], my + 3.0, Lp[1]], [Rp[0], my + 3.0, Rp[1]], [Rp[0], my + 3.3, Rp[1]], [Lp[0], my + 3.3, Lp[1]], n);
            plain.color(0x9a8040); fq(plain, [Lp[0], my + 0.55, Lp[1] - 0.08], [Rp[0], my + 0.55, Rp[1] - 0.08], [Rp[0], my + 3.3, Rp[1] - 0.08], [Lp[0], my + 3.3, Lp[1] - 0.08], n.map((x) => -x));
          }
          B(plain, GOLD, vc - cw + 0.1, vc + cw - 0.1, my + 0.55, my + 2.1, D - 0.35, D - 0.05, '');
          neonR.color(0xffffff); neonR.card(vc - cw + 0.3, vc + cw - 0.3, my + 0.7, my + 1.95, D - 0.03, A.varsity);
        }
        // roofs: front strip and auditorium
        flatRoof([[-277.3, -520.9], [-277.5, -508.7], [-272.4, -508.6], [-272.3, -520.8]], topF - 0.4);
        flatRoof([[-303.5, -521.2], [-303.7, -509.0], [-277.5, -508.7], [-277.3, -520.9]], topA);
        // front wall of the auditorium above the front strip
        setFrame(-277.5, -508.7, (-277.3 + 277.5) / 12.2, (-520.9 + 508.7) / 12.2);
        Q(stucco, GREY, 0, 12.2, topF - 0.6, topA, 0);
        mark('Varsity', t0);
      }
    }

    // ===================================================================== Davis Eye Clinic (4323)
    {
      const t0 = total(); const R0 = ringOf(ID.davis);
      if (R0) {
        const { b, ring } = R0;
        const WT = 0xefebe2, top = b.y + b.h;
        backWalls(ring, top, stucco, 0xc8c4bc, (ef) => facing(ef, 1, 0));
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q); if (!facing(ef, 1, 0)) continue;
          const L = ef.L, g0 = gMin(ef) - 0.6, gs = gAt(ef, L / 2);
          // granite base, three plate-glass bays with the door in the middle, plain band (where the awning hangs)
          Q(plain, 0x6a6866, 0, L, g0, gs + 0.45, 0);
          const bays = [[0.5, 4.6], [4.6, 7.5], [7.5, L - 0.5]];
          holed(stone, WT, 0, L, gs + 0.45, top, bays.map(([a, c]) => [a, c, -50, gs + 3.4]));
          bays.forEach(([a, c], i) => {
            if (i === 1) { opening(stone, WT, a, c, gs + 0.45, gs + 3.4, 0.6, 'shop', 0x9a9894, shopLit()); card(glass, 'door', 0x9a9894, a + 0.6, c - 0.6, gs, gs + 2.4, -0.58, 0.4); Q(plain, 0x6a6866, a, c, gs, gs + 0.45, -0.6); }
            else opening(stone, WT, a, c, gs + 0.45, gs + 3.4, 0.12, 'shop', 0x9a9894, shopLit());
          });
          // Gothic parapet frieze: blind arcade in groups, corner pinnacles, raised centre panel with a gabled top
          const fy = gs + 4.2, fh = 1.35;
          B(stone, WT, -0.05, L + 0.05, fy - 0.2, fy, 0, 0.2, '');
          { const tw = (L - 1.2) / 2; for (let k = 0; k < 2; k++) card(det, 'tracery', 0xffffff, 0.6 + k * tw, 0.6 + (k + 1) * tw, fy, fy + fh, 0.03); }
          B(stone, WT, -0.1, L + 0.1, fy + fh, fy + fh + 0.25, 0, 0.3, '');
          for (const u of [0.25, L - 0.25]) { B(stone, WT, u - 0.3, u + 0.3, gs + 0.45, fy + fh + 0.6, 0, 0.3, ''); stone.color(WT); stone.frustum(u, 0.15, 0.3, 0.15, 0.02, 0.02, fy + fh + 0.6, top + 0.9); }
          const cu = L / 2 - 0.5;
          B(stone, WT, cu - 1.5, cu + 1.5, fy + fh, top, 0, 0.18, '');
          fq(stone, [cu - 1.6, top, 0.2], [cu + 1.6, top, 0.2], [cu + 1.6, top + 0.25, 0.2], [cu - 1.6, top + 0.25, 0.2], [0, 0, 1]);
          stone.color(WT); ft(stone, [cu - 1.6, top + 0.25, 0.2], [cu + 1.6, top + 0.25, 0.2], [cu, top + 0.75, 0.2], [0, 0, 1]);
          card(det, 'white', 0xf4f2ee, cu - 1.2, cu + 1.2, fy + fh + 0.15, top - 0.15, 0.2);
        }
        flatRoof(ring, top - 0.3);
        mark('Davis', t0);
      }
    }

    // ===================================================================== Masonic Building (4338)
    {
      const t0 = total(); const R0 = ringOf(ID.masonic);
      if (R0) {
        const { b, ring } = R0;
        const BR = 0xc29c80, BR2 = 0xae8a6e, TRIM = 0xdcc0a2, TC = 0xd8ccb4;
        let top = b.y + b.h;
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q); if (!facing(ef, -1, 0)) continue;
          const L = ef.L, g0 = gMin(ef) - 0.6, gs = gAt(ef, L / 2);
          top = Math.max(top, gs + 10.4); // see header: 3 storeys
          const F = (y) => gs + y;
          // storefronts (photo 02): tan stone piers, plate glass, a dark canopy above the sign band
          const shops = [[0.9, 5.8], [5.8, 8.6], [8.6, L - 0.9]];
          holed(stone, TC, 0, L, g0, F(4.0), shops.map(([a, c]) => [a + 0.1, c - 0.1, -50, F(3.0)]));
          shops.forEach(([a, c], i) => { opening(stone, TC, a + 0.1, c - 0.1, gs + 0.4, F(3.0), 0.25, i === 2 ? 'dark' : 'shop', 0x3a3632, shopLit()); Q(plain, 0x2c2a28, a + 0.1, c - 0.1, g0, gs + 0.4, -0.25); });
          B(plain, 0x2a2a2c, -0.1, L + 0.1, F(4.0), F(4.25), 0, 1.1, '');
          // brick upper floors with window holes
          const w2 = [[1.9, 3.5], [3.7, 5.3], [6.0, 7.4], [8.0, 9.5], [9.7, 11.3]], w3 = [[2.5, 3.6], [5.3, 6.3], [6.5, 7.5], [7.7, 8.7], [10.2, 11.3]];
          const s2 = [F(4.8), F(6.4)], s3 = [F(7.3), F(8.4)];
          const holes = [...w2.map(([a, c]) => [a, c, ...s2]), ...w3.map(([a, c]) => [a, c, ...s3])];
          holed(brick, BR, 0, L, F(4.0), top, holes);
          for (const [a, c] of w2) { opening(brick, BR, a, c, ...s2, 0.15, 'diam', 0xd8b89a); B(stone, TRIM, a - 0.1, c + 0.1, s2[0] - 0.12, s2[0], 0, 0.1); }
          for (const [a, c] of w3) { opening(brick, BR, a, c, ...s3, 0.15, 'dh6', 0xd8b89a); }
          // brick panels framing the window groups (raised headers / pilasters) and the diamond tiles
          for (const u of [0.3, 1.5, 5.6, 7.8, 11.6, L - 0.3]) B(brick, BR2, u - 0.18, u + 0.18, F(4.0), F(8.9), 0, 0.06, 'k');
          for (const u of [0.3, 1.5, 3.95, 5.6, 7.8, 9.6, 11.6, L - 0.3]) for (const yy of [F(6.95), F(8.75)]) { stone.color(TRIM); stone.box(u - 0.11, u + 0.11, yy - 0.11, yy + 0.11, 0, 0.09); }
          card(det, 'pMasonic', 0xffffff, L / 2 - 1.6, L / 2 + 1.6, F(6.75), F(7.05), 0.08);
          // corbelled dentil band, parapet, stepped centre
          card(det, 'dentil', 0xb8987a, 0, L, F(8.95), F(9.3), 0.1); B(brick, BR2, 0, L, F(8.95), F(9.3), 0, 0.08, 'f');
          B(brick, BR2, -0.05, L + 0.05, F(9.3), F(9.5), 0, 0.15, '');
          B(stone, 0x9a9690, -0.05, L + 0.05, top - 0.05, top + 0.08, -0.2, 0.1, '');
          B(brick, BR, L / 2 - 2.6, L / 2 + 2.6, top, top + 0.55, -0.2, 0, 't'); B(stone, 0x9a9690, L / 2 - 2.65, L / 2 + 2.65, top + 0.55, top + 0.65, -0.25, 0.05, '');
          card(det, 'white', BR2, L / 2 - 2.2, L / 2 + 2.2, top + 0.1, top + 0.45, 0.01);
        }
        backWalls(ring, top, brick, BR2, (ef) => facing(ef, -1, 0));
        flatRoof(ring, top - 0.4);
        mark('Masonic', t0);
      }
    }

    // ===================================================================== 4336 University Way
    {
      const t0 = total(); const R0 = ringOf(ID.b4336);
      if (R0) {
        const { b, ring } = R0;
        const WP = 0xeeece4, top = b.y + b.h;
        backWalls(ring, top, brick, 0xd8d4ca, (ef) => facing(ef, -1, 0));
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q); if (!facing(ef, -1, 0)) continue;
          const L = ef.L, g0 = gMin(ef) - 0.6, gs = gAt(ef, L / 2), F = (y) => gs + y;
          const shops = [[0.6, 5.2], [5.6, L - 0.6]];
          const ws = [[1.7, 2.4], [3.6, 4.6], [5.8, 6.8], [8.0, 9.0], [10.0, 11.0]].map(([a, c]) => [a * L / 11.6, c * L / 11.6]);
          const sw = [F(4.6), F(6.2)];
          holed(brick, WP, 0, L, g0, top, [...shops.map(([a, c]) => [a, c, -50, F(3.2)]), ...ws.map(([a, c]) => [a, c, ...sw])]);
          for (const [a, c] of shops) { opening(brick, WP, a, c, gs + 0.4, F(3.2), 0.2, 'shop', 0x5aa8a8, shopLit()); Q(plain, 0x5aa8a8, a, c, g0, gs + 0.4, -0.2); }
          for (const [a, c] of ws) { opening(brick, WP, a, c, ...sw, 0.15, 'dh6', 0xf4f2ee); B(stone, WP, a - 0.1, c + 0.1, sw[0] - 0.12, sw[0], 0, 0.1); B(brick, WP, a + 0.05, c - 0.05, F(6.55), F(6.95), 0, 0.06, 'k'); }
          // modillion cornice
          B(stone, 0xf2f0ea, -0.2, L + 0.2, top - 0.35, top, 0, 0.55, '');
          card(det, 'dentil', 0xe8e4da, -0.1, L + 0.1, top - 0.75, top - 0.35, 0.25); B(stone, 0xf2f0ea, -0.1, L + 0.1, top - 0.75, top - 0.35, 0, 0.24, 'f');
          B(stone, 0xf2f0ea, -0.05, L + 0.05, F(3.2), F(3.4), 0, 0.08, '');
        }
        flatRoof(ring, top - 0.3);
        mark('4336', t0);
      }
    }

    // ===================================================================== NE 45th corner block (Bartell Drugs)
    {
      const t0 = total(); const R0 = ringOf(ID.bartell);
      if (R0) {
        const { b, ring } = R0;
        const PT = 0xc9c9c4, TRIM = 0xe8e8e2, top = b.y + b.h;
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q), L = ef.L, g0 = gMin(ef) - 0.6;
          const west = facing(ef, -1, 0), north = facing(ef, 0, -1);
          if (!west && !north) { Q(stucco, PT, 0, L, g0, top); continue; }
          const gs = Math.max(gAt(ef, 1), gAt(ef, L - 1)), F = (y) => gs + y;
          const nb = Math.max(2, Math.round(L / 3.4)), bw = L / nb, holes = [];
          const rows = [[F(5.0), F(6.7)], [F(8.4), F(10.1)], [F(11.7), F(13.4)]];
          for (let i = 0; i < nb; i++) { const c = (i + 0.5) * bw; for (const [s, h] of rows) holes.push([c - 0.95, c + 0.95, s, h]); }
          holes.push([0.65, L - 0.65, -50, F(3.6)]);
          holed(stucco, PT, 0, L, g0, top, holes);
          for (let i = 0; i < nb; i++) { const c = (i + 0.5) * bw; for (const [s, h] of rows) { opening(stucco, PT, c - 0.95, c - 0.03, s, h, 0.14, 'dh', TRIM); opening(stucco, PT, c + 0.03, c + 0.95, s, h, 0.14, 'dh', TRIM); Q(stucco, PT, c - 0.03, c + 0.03, s, h, -0.14); B(stucco, TRIM, c - 1.05, c + 1.05, s - 0.12, s, 0, 0.1); } }
          // dark storefront band with a black canopy (photo "southbound from 45th")
          const nS = Math.max(1, Math.round((L - 1) / 6)), sw2 = (L - 1) / nS;
          for (let i = 0; i < nS; i++) { const a = 0.5 + i * sw2, c = a + sw2, gb = gAt(ef, (a + c) / 2); opening(stucco, PT, a + 0.15, c - 0.15, gb + 0.4, F(3.6), 0.25, 'shop', 0x2c2c2e, shopLit()); Q(plain, 0x2c2c2e, a + 0.15, c - 0.15, g0, gb + 0.4, -0.25); if (i < nS - 1) B(stucco, 0x9a9a96, c - 0.15, c + 0.15, g0, F(3.6), 0, 0.05, 'k'); }
          B(plain, 0x222224, -0.05, L + 0.05, F(3.9), F(4.3), 0, 1.0, '');
          B(stucco, TRIM, -0.15, L + 0.15, top - 0.45, top, 0, 0.3, '');
          const wEnd = ef.uOf(-253.0, -567.0) < L / 2 ? 0 : L, dW = wEnd === 0 ? 1 : -1; // u of the Ave / 45th corner
          if (north) { // fire escape on the 45th St face, close to the Ave corner (both photos)
            const fe = [Math.min(wEnd + dW * 2.2, wEnd + dW * 7.2), Math.max(wEnd + dW * 2.2, wEnd + dW * 7.2)];
            for (const [s] of rows) { B(plain, 0x2a2a2a, fe[0], fe[1], s - 0.6, s - 0.5, 0, 1.0, ''); for (let u = fe[0]; u <= fe[1] + 0.01; u += 0.5) B(plain, 0x2a2a2a, u - 0.02, u + 0.02, s - 0.5, s + 0.4, 0.96, 1.0, ''); B(plain, 0x2a2a2a, fe[0], fe[1], s + 0.38, s + 0.42, 0.95, 1.0, ''); }
          }
          if (west) { // the BARTELL DRUGS blade sign on the Ave face near the corner, faces north and south
            const su = wEnd + dW * 2.0;
            B(plain, 0x26262a, su - 0.08, su + 0.08, F(4.6), F(8.0), 0, 1.6, '');
            glass.color(0xffffff); glass.lit(0.6, () => { glass.cardU(su + 0.09, 0.15, 1.55, F(4.8), F(7.8), A.bartell); glass.cardNU(su - 0.09, 0.15, 1.55, F(4.8), F(7.8), A.bartell); });
          }
        }
        flatRoof(ring, top - 0.2);
        mark('Bartell corner', t0);
      }
    }

    // ===================================================================== 4212 (1924) between NE 42nd and 43rd, east side
    {
      const t0 = total(); const R0 = ringOf(ID.b4212);
      if (R0) {
        const { b, ring } = R0;
        const GR = 0x5d6656, WT = 0xeeece4, top = b.y + 7.6;
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q), L = ef.L, g0 = gMin(ef) - 0.6;
          if (!facing(ef, -1, 0)) { Q(stucco, 0xbab6ac, 0, L, g0, top); continue; }
          const gs = gAt(ef, L / 2), F = (y) => gs + y;
          if (L < 5) { Q(stucco, GR, 0, L, g0, top - 0.3); opening(stucco, GR, 0.3, L - 0.3, gs, F(2.5), 0.15, 'door', 0x3a3a38, 0.3); continue; }
          const s0 = ef.uOf(-258.0, -308.5) < L / 2 ? 0 : L, d = s0 === 0 ? 1 : -1, U = (x) => s0 + d * x; // u measured from the south end
          const span = (a, c) => [Math.min(U(a), U(c)), Math.max(U(a), U(c))];
          const sw = [F(4.6), F(6.2)];
          const wins = [[4.6, 5.4], [5.6, 6.4], [10.6, 11.4], [11.6, 12.4], [15.3, 16.1], [16.3, 17.1], [18.3, 19.1], [19.3, 20.1]].map(([a, c]) => span(a, c));
          const fans = [span(1.0, 2.0), span(L - 1.75, L - 0.85)];
          const shops = [[0.4, 5.4], [5.9, 11.2], [11.7, 16.6], [17.1, L - 0.4]].map(([a, c]) => span(a, c));
          holed(stucco, GR, 0, L, g0, F(7.0), [...shops.map(([a, c]) => [a, c, -50, F(3.3)]), ...wins.map(([a, c]) => [a, c, ...sw]), ...fans.map(([a, c]) => [a, c, F(4.4), F(6.4)])]);
          for (const [a, c] of shops) { opening(stucco, GR, a, c, gs + 0.45, F(3.3), 0.2, 'shop', 0x2e3430, shopLit()); Q(stone, 0x9a8a74, a, c, g0, gs + 0.45, -0.2); }
          for (const [a, c] of wins) { opening(stucco, GR, a, c, ...sw, 0.12, 'dh', WT); B(stucco, WT, a - 0.08, c + 0.08, sw[0] - 0.12, sw[0], 0, 0.1); }
          for (const [a, c] of fans) { opening(stucco, GR, a, c, F(4.4), F(5.9), 0.12, 'dh', WT); card(det, 'fan', 0xffffff, a, c, F(5.9), F(6.4), 0.02); B(stucco, WT, a - 0.1, a, F(4.3), F(6.45), 0, 0.06, ''); B(stucco, WT, c, c + 0.1, F(4.3), F(6.45), 0, 0.06, ''); }
          // stone shop piers, white belt course, pilasters
          for (const u of [0, 5.65, 11.45, 16.85, L]) { const [a, c] = span(Math.max(0, u - 0.25), Math.min(L, u + 0.25)); B(stone, 0xa89a84, a, c, g0, F(3.4), 0, 0.06, 'k'); }
          B(stucco, WT, -0.05, L + 0.05, F(3.9), F(4.1), 0, 0.1, '');
          for (const [u, h] of [[0.1, 7.1], [9.9, 8.0], [13.3, 8.0], [L - 0.1, 7.7], [L - 2.6, 7.7]]) { const [a, c] = span(u - 0.13, u + 0.13); B(stucco, WT, a, c, F(4.1), F(h), 0, 0.08, 'k'); }
          // stepped parapet: base, centre pavilion stepping up to a crown with the medallion and 1924, raised north pylon
          // with a lattice panel
          const parts = [[0, 9.9, 7.0], [9.9, 13.3, 7.85], [10.9, 12.3, 8.45], [13.3, L - 2.6, 7.25], [L - 2.6, L, 7.6]];
          for (const [a0, c0, h] of parts) { const [a, c] = span(a0, c0); Q(stucco, GR, a, c, F(7.0), F(h), h > 8 ? 0.02 : 0); B(stucco, WT, a - 0.04, c + 0.04, F(h), F(h) + 0.12, -0.15, 0.1, ''); }
          { const [a, c] = span(9.9, 13.3); const m = (a + c) / 2; card(det, 'medal', 0xffffff, m - 0.28, m + 0.28, F(7.85), F(8.4), 0.04); card(det, 'y1924', 0xffffff, m - 0.55, m + 0.55, F(7.25), F(7.7), 0.02); B(stucco, WT, m - 1.4, m + 1.4, F(6.35), F(6.55), 0, 0.12, ''); B(stucco, WT, m - 0.25, m + 0.25, F(6.55), F(7.1), 0, 0.1, ''); }
          { const [a, c] = span(L - 2.4, L - 0.3); card(det, 'lattice', 0xffffff, a, c, F(7.0), F(7.5), 0.02); }
        }
        flatRoof(ring, top - 0.3);
        mark('4212', t0);
      }
    }

    // ===================================================================== 4215 University Way (west side)
    {
      const t0 = total(); const R0 = ringOf(ID.b4215);
      if (R0) {
        const { b, ring } = R0;
        const SID = 0xc9b8c4, PINK = 0xe0b0a8, CRN = 0xd8c08a, TEAL = 0x3c8a84, YEL = 0xd8c060, RED = 0xb84a3a, top = b.y + b.h;
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q), L = ef.L, g0 = gMin(ef) - 0.6;
          if (!facing(ef, 1, 0)) { Q(siding, 0xb0a8b0, 0, L, g0, top - 1.2); continue; }
          if (L < 3) { Q(siding, SID, 0, L, g0, top - 1.2); continue; }
          const gs = gAt(ef, L / 2), F = (y) => gs + y, E = top - 1.2;
          const s0 = ef.uOf(-276.5, -308.0) < L / 2 ? 0 : L, d = s0 === 0 ? 1 : -1, U = (x) => s0 + d * x;
          // pink storefront storey (two shops and a door), lap-sided upper storeys, toothed corner boards
          const shops = [[0.4, 6.0], [7.4, L - 0.4]].map(([a, c]) => [Math.min(U(a), U(c)), Math.max(U(a), U(c))]);
          holed(stucco, PINK, 0, L, g0, F(3.8), shops.map(([a, c]) => [a, c, -50, F(3.0)]));
          for (const [a, c] of shops) { opening(stucco, PINK, a, c, gs + 0.4, F(3.0), 0.2, 'shop', 0xf4f2ee, shopLit()); Q(plain, 0xd8d4cc, a, c, g0, gs + 0.4, -0.2); }
          { const [a, c] = [Math.min(U(6.1), U(7.3)), Math.max(U(6.1), U(7.3))]; card(glass, 'door', 0xb88a8a, a, c, gs, gs + 2.5, 0.02, 0.3); }
          const mid = L / 2, bays = [U(3.3), U(L - 3.3)];
          const holes = [[mid - 0.5, mid + 0.5, F(4.5), F(6.3)], [mid - 0.5, mid + 0.5, F(7.6), F(9.2)]];
          holed(siding, SID, 0, L, F(3.8), E, holes);
          for (const [, , s, h] of holes) opening(siding, SID, mid - 0.5, mid + 0.5, s, h, 0.1, 'cas1', CRN);
          for (const u of [0.15, L - 0.15]) for (let y = F(3.9); y < E - 0.3; y += 0.6) B(plain, CRN, u - 0.15 - (y * 7 % 2 > 1 ? 0.1 : 0), u + 0.15 + (y * 7 % 2 > 1 ? 0.1 : 0), y, y + 0.32, 0, 0.04, 'k');
          // the two-storey bay windows: 3 lights per floor (narrow, wide, narrow), coloured panels between floors
          for (const c of bays) {
            const a = c - 1.8, e = c + 1.8, D = 0.55, v0 = F(4.0), v1 = F(9.6);
            B(plain, CRN, a, e, v0, v1, 0, D, 'k');
            for (const [s, h] of [[F(4.6), F(6.5)], [F(7.6), F(9.4)]]) {
              glass.color(CRN); glass.lit(lit(), () => { glass.card(a + 0.15, a + 0.85, s, h, D + 0.01, A.cas1); glass.card(a + 0.95, e - 0.95, s, h, D + 0.01, A.dh); glass.card(e - 0.85, e - 0.15, s, h, D + 0.01, A.cas1); });
            }
            for (const [y0, y1] of [[F(6.6), F(7.5)], [F(9.4), F(9.6)], [F(4.0), F(4.5)]]) for (let k = 0; k < 5; k++) Q(plain, [TEAL, YEL, RED, YEL, TEAL][k], a + k * 0.72 + 0.04, a + (k + 1) * 0.72 - 0.04, y0 + 0.05, y1 - 0.05, D + 0.015);
            B(plain, 0x3a3a3c, a - 0.05, e + 0.05, v0 - 0.15, v0, 0, D + 0.08, '');
          }
          // deep bracketed eave with a painted board above
          B(plain, TEAL, -0.9, L + 0.9, E, E + 0.2, -0.2, 1.0, '');
          for (let u = 0.3; u < L; u += 1.1) B(plain, 0x2a2a2c, u - 0.08, u + 0.08, E - 0.5, E, 0, 0.8, '');
          B(siding, 0xd8ccd0, -0.9, L + 0.9, E + 0.2, top, -0.2, 0.95, '');
          for (let k = 0; k < 8; k++) Q(plain, [RED, YEL, TEAL, RED][k % 4], k * L / 8 + 0.3, (k + 1) * L / 8 - 0.3, E + 0.45, top - 0.25, 0.96);
        }
        flatRoof(ring, top - 1.25);
        mark('4215', t0);
      }
    }

    // ===================================================================== Nichols Block (west side, just north of 42nd)
    {
      const t0 = total(); const R0 = ringOf(ID.nichols);
      if (R0) {
        const { b, ring } = R0;
        const PB = 0xd4cdbc, GRN = 0x2f4a3a, TC = 0xd0ccc0, top = b.y + b.h;
        backWalls(ring, top, brick, 0xb8ae9c, (ef) => facing(ef, 1, 0));
        for (const [p, q] of edgesOf(ring)) {
          const ef = wall(ring, p, q); if (!facing(ef, 1, 0)) continue;
          const L = ef.L, g0 = gMin(ef) - 0.6, gs = gAt(ef, L / 2), F = (y) => gs + y;
          const shops = [[0.5, 6.2], [6.4, L - 0.5]];
          holed(stucco, GRN, 0, L, g0, F(4.4), shops.map(([a, c]) => [a, c, -50, F(3.2)]));
          for (const [a, c] of shops) { opening(stucco, GRN, a, c, gs + 0.45, F(3.2), 0.25, 'shop', 0x5e7a68, shopLit()); Q(plain, 0x8a4a38, a, c, g0, gs + 0.45, -0.25); }
          // green standing-seam canopy (kept above the sign band)
          plain.color(0x3e6a50); fq(plain, [-0.05, F(4.4), 0], [L + 0.05, F(4.4), 0], [L + 0.05, F(4.0), 1.1], [-0.05, F(4.0), 1.1], [0, 1, 0.3]);
          B(plain, 0x2c4a38, -0.05, L + 0.05, F(3.85), F(4.05), 1.05, 1.15, '');
          const n = 6, ws = [], sw = [F(4.9), F(6.4)];
          for (let i = 0; i < n; i++) { const c = 1.0 + (i + 0.5) * (L - 2.0) / n; ws.push([c - 0.5, c + 0.5]); }
          holed(brick, PB, 0, L, F(4.4), top, ws.map(([a, c]) => [a, c, ...sw]));
          for (const [a, c] of ws) { opening(brick, PB, a, c, ...sw, 0.15, 'dh', 0x6a8474); B(stone, TC, a - 0.08, c + 0.08, sw[0] - 0.12, sw[0], 0, 0.1); }
          card(det, 'pNichols', 0xffffff, L / 2 - 2.2, L / 2 + 2.2, F(6.75), F(7.1), 0.03);
          B(stone, TC, -0.1, L + 0.1, F(6.6), F(6.7), 0, 0.08, '');
          card(det, 'dentil', 0xdcd6c8, -0.2, L + 0.2, top - 0.65, top - 0.4, 0.3); B(stone, TC, -0.2, L + 0.2, top - 0.65, top - 0.4, 0, 0.29, 'f');
          B(stone, TC, -0.35, L + 0.35, top - 0.4, top, 0, 0.5, '');
          for (let u = 0.2; u < L; u += 0.9) B(stone, TC, u - 0.07, u + 0.07, top - 0.62, top - 0.4, 0.3, 0.45, '');
        }
        flatRoof(ring, top - 0.3);
        mark('Nichols', t0);
      }
    }

    // ---------------- meshes
    const brickMat = makeLit({ map: tapestryTex(THREE), vcol: true });
    const stuccoMat = makeLit({ map: stuccoTex(THREE), vcol: true });
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const sidingMat = makeLit({ map: sidingTex(THREE), vcol: true });
    const plainMat = makeLit({ vcol: true, side: THREE.DoubleSide });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true, side: THREE.DoubleSide });
    const atlas = aveAtlas(THREE);
    const glassMat = makeLit({ map: atlas, vcol: true, emit: true });
    const detMat = makeLit({ map: atlas, vcol: true, alphaTest: 0.5, emit: true, side: THREE.DoubleSide });
    const neonTMat = makeLit({ map: atlas, vcol: true, alphaTest: 0.5, color: 0x8ff0d8, emissive: 0x60e0c0, side: THREE.DoubleSide });
    const neonRMat = makeLit({ map: atlas, vcol: true, alphaTest: 0.5, color: 0xff4a3a, emissive: 0xff3020, side: THREE.DoubleSide });
    const parts = [[brick, brickMat], [stucco, stuccoMat], [stone, stoneMat], [siding, sidingMat], [plain, plainMat], [roof, roofMat], [glass, glassMat, true], [det, detMat, true], [neonT, neonTMat, true], [neonR, neonRMat, true]];
    let tris = 0, calls = 0;
    for (const [k, mat, nc] of parts) {
      if (!k.count()) continue;
      const m = new THREE.Mesh(k.geo(), mat); m.matrixAutoUpdate = false; m.updateMatrix();
      if (nc) m.userData.noCollide = true;
      group.add(m); tris += k.count(); calls++;
    }
    console.info('[aveblocks]', JSON.stringify(counts), 'tris', tris, 'calls', calls);
    return { tris, calls };
  },
};
