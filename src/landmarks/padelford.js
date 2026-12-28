// Padelford Hall, the humanities building on the north-campus slope above the Padelford
// garage: a chain of three tall wings (north, middle, south) joined by links, every face made of plain
// orange-red brick pylons with deep recessed window strips of exposed-aggregate concrete between them.
// Photos used (labs/ref/padelford): Commons "Padelford Hall, University of Washington.JPG" (a three-window strip and a
// two-window strip: concrete fins between the windows, a spandrel panel with a sloped sill at every floor, bronze
// frames with a hopper light at the foot of each window, varied red-brown brick, and the precast concrete "picket"
// walls along the stepped walks), Flickr 5656522018 "Padelford Hall, University of Washington" (the east side over
// the garage: tall brick pylons with light copings, the strips stopping just under the pylon tops, the wings stepping
// back one behind the other), Flickr 5509641958 "DSC03895" (the walk between two wings to a link: picket walls each
// side, a flat concrete canopy over the doors, a wide glazed link bay of narrow fins beside a brick pylon),
// Flickr 3583259414 "100_1210.JPG" (from the same visit as two shots of the garage escalator: a covered passage
// under a brick building with concrete posts and a lit soffit; taken to be this passage, not certain).
// Heights: USGS 3DEP lidar (King County 2021, 0.5 m DSM sampled for this file): the whole roof is flat at 17.1 m
// (absolute) with pylon parapets to ~17.5, including the 4 m link at x 406-410 (17.2), so the link is full height,
// plus three small rooftop penthouses at ~19.9;
// ground falls ~10 m across the building, from +3 on East Stevens Way (west) to -8 by the garage (east).
// OSM: the walk from Stevens Way (380,-109) and the steps down to the garage (410,-112 -> 426,-114) both run straight
// through that link, so its ground storey is an open passage. prep() splits the outline there into two rings (the
// north wing is pushed as 'w30896622:n') so the passage is walkable and both wings keep their collision walls.
// Photo-verified: materials and colours, the pylon / strip rhythm, two- and three-window strips, fins, spandrels,
// copings, the glazed link bay, picket walls, flat canopy, a covered passage (probable, see above).
// Inferred: the bay layout on each OSM edge (strips spaced ~6.8 m, one centred strip on 4-7 m faces, short jogs plain
// brick), the floor height (3.35 m), which faces carry doors (the passage, the link bays and one east door near the
// garage walk), the picket walls placed along the Stevens Way walk, the glazed bay on both link faces.
import { Kit, capRing } from './suzzallo.js';
import { GlowKit, bx } from './kane.js';
import { edgeFrame, tapestryTex, pip } from './hub.js';

const ID = 'w30896622', ID_N = ID + ':n';
const BRICK = 0xa85e3c, BRICK2 = 0x9c573a, AGG = 0xb4afa4, AGG_D = 0xa09b91, COPE = 0xc9c4b8, ROOF = 0x7d7a74;
const ROOF_Y = 17.1, TOP = 17.5, FLOOR = 3.35, F_TOP = 13.05; // top storey floor; window heads at floor + 3.1
const R = 0.75; // depth of the window strips behind the brick face
// the link (x 406-410): its corners in the OSM ring (west face 71-72, east face 22-23)
const NECK = [[406.7, -108.9], [406.0, -114.5], [410.1, -114.8], [410.7, -109.5]];
const near = (p, q) => Math.abs(p[0] - q[0]) < 0.3 && Math.abs(p[1] - q[1]) < 0.3;

// ---------------------------------------------------------------- textures
const cache = {};
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function mk(THREE, c, repeat) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
function prng(s) { return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
// exposed-aggregate concrete: pebbles in a light matrix (one tile = 1.2 m)
function aggTex(THREE) {
  if (cache.agg) return cache.agg;
  const T = 128, c = cv(T, T), x = c.getContext('2d'), r = prng(4242);
  x.fillStyle = '#e2ded6'; x.fillRect(0, 0, T, T);
  for (let i = 0; i < 2600; i++) { const v = 150 + r() * 105 | 0, s = 1 + (r() * 2.4 | 0); x.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.35 + r() * 0.5})`; x.fillRect(r() * T, r() * T, s, s); }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(60,56,50,${r() * 0.25})`; x.fillRect(r() * T, r() * T, 1, 1); }
  for (let i = 0; i < 10; i++) { x.fillStyle = `rgba(70,66,60,${0.03 + r() * 0.04})`; x.fillRect(r() * T, 0, 2 + r() * 5, T); }
  return (cache.agg = mk(THREE, c, true));
}
// window atlas 128 x 128: rects [u0, v0, u1, v1], v0 at the bottom
const px = (x0, y0, x1, y1) => [x0 / 128, 1 - y1 / 128, x1 / 128, 1 - y0 / 128];
const WA = { win: px(0, 0, 32, 64), door: px(32, 0, 64, 64), link: px(64, 0, 96, 64), dark: px(100, 4, 124, 28), soffit: px(100, 36, 124, 60) };
function winAtlas(THREE) {
  if (cache.win) return cache.win;
  const c = cv(128, 128), x = c.getContext('2d'), r = prng(77);
  const glass = (x0, y0, w, h, a = '#55626e', b = '#1e252c') => {
    const g = x.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(x0, y0, w, h);
    x.fillStyle = 'rgba(205,215,225,0.13)'; x.beginPath(); x.moveTo(x0, y0 + h * 0.6); x.lineTo(x0 + w * 0.7, y0); x.lineTo(x0 + w, y0); x.lineTo(x0, y0 + h); x.closePath(); x.fill();
  };
  // win: bronze frame, a big fixed light over a hopper light (one storey window, ~1.3 x 2.1 m)
  x.fillStyle = '#3a342c'; x.fillRect(0, 0, 32, 64);
  glass(3, 3, 26, 44, '#6b7783', '#26303a'); glass(3, 50, 26, 11, '#3a444e', '#1a2026');
  for (let i = 0; i < 3; i++) { x.fillStyle = `rgba(235,215,170,${0.05 + r() * 0.08})`; x.fillRect(5 + r() * 18, 12 + r() * 28, 5, 4); }
  // door: glazed pair with a transom
  x.fillStyle = '#3a342c'; x.fillRect(32, 0, 32, 64);
  glass(34, 2, 28, 14, '#56636e', '#2a323b'); glass(34, 19, 13, 43, '#3a4550', '#14191e'); glass(49, 19, 13, 43, '#3a4550', '#14191e');
  x.fillStyle = '#b8b2a4'; x.fillRect(44, 38, 2, 8); x.fillRect(50, 38, 2, 8);
  // link bay: narrow lights between thin fins
  x.fillStyle = '#5e5a52'; x.fillRect(64, 0, 32, 64);
  for (let i = 0; i < 3; i++) glass(66 + i * 10, 3, 8, 58, '#5f6c78', '#222a32');
  x.fillStyle = '#5e5a52'; x.fillRect(64, 44, 32, 2);
  // dark interior / passage soffit
  x.fillStyle = '#16181a'; x.fillRect(100, 4, 24, 24);
  x.fillStyle = '#8f8b84'; x.fillRect(100, 36, 24, 24); x.fillStyle = '#fff3d0'; x.fillRect(108, 44, 8, 8);
  return (cache.win = mk(THREE, c, false));
}

// split the outline at the link so its ground-storey passage is open; returns [south ring, north ring] or null
function splitAtNeck(ring) {
  const i71 = ring.findIndex((p) => near(p, NECK[0])), i72 = ring.findIndex((p) => near(p, NECK[1]));
  const i22 = ring.findIndex((p) => near(p, NECK[2])), i23 = ring.findIndex((p) => near(p, NECK[3]));
  if ([i71, i72, i22, i23].some((i) => i < 0)) return null;
  const n = ring.length, walk = (a, b) => { const out = []; for (let k = a; ; k = (k + 1) % n) { out.push(ring[k]); if (k === b) break; } return out; };
  return [walk(i23, i71), walk(i72, i22)]; // middle + south wings: 23 .. 71 (closing 71 -> 23), north wing: 72 .. 22 (closing 22 -> 72)
}

export default {
  name: 'Padelford Hall',
  replaces: [ID, ID_N],
  prep(world) {
    const b = world.buildings.find((q) => q.id === ID); if (!b) { console.error('padelford prep: building ' + ID + ' missing'); return; }
    const ring = []; for (let i = 0; i < b.r.length; i += 2) ring.push([b.r[i] / 10, b.r[i + 1] / 10]);
    const parts = splitAtNeck(ring);
    if (!parts) { console.error('padelford prep: link vertices not found; re-measure NECK'); return; }
    b.fullRing = ring; // the whole outline, for the model
    const enc = (r) => r.flatMap((p) => [Math.round(p[0] * 10), Math.round(p[1] * 10)]);
    b.r = enc(parts[0]); b.ring = undefined;
    // the north wing as its own footprint: same hall (name, address, height) but not a second map / class entry
    world.buildings.push({ id: ID_N, n: b.n, c: 'uni_wing', h: b.h, l: b.l, y: b.y, y0: b.y0, ad: b.ad, lr: 'f', r: enc(parts[1]) });
  },
  build(ctx) {
    const { THREE, group, makeLit, ground, building } = ctx;
    const b = building(ID); if (!b) throw new Error('Padelford footprint missing');
    const ring = b.fullRing || b.ring, n = ring.length;
    const brick = Kit(THREE), conc = Kit(THREE), glass = GlowKit(THREE);
    brick.uvs = 1 / 1.2; conc.uvs = 1 / 1.2;
    const H = (a, c) => ctx.hash2(a * 131 + 7, c * 17 + 3);
    const litV = (a, c) => { const h = H(a, c); return h < 0.55 ? 0.12 + 0.3 * h : 0.02; };
    const neckIdx = new Set(); // the two glazed link faces
    for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; if ((near(p, NECK[0]) && near(q, NECK[1])) || (near(p, NECK[2]) && near(q, NECK[3]))) neckIdx.add(i); }
    // passage under the link: ceiling just over the walk
    const gNeck = Math.max(ground(406.3, -111.7), ground(410.4, -112.2));
    const PY = gNeck + 3.3;
    // the door near the garage walk (inferred): the middle wing's east face, 415.5,-110.3 -> 418,-100.5
    const doorEdge = ring.findIndex((p) => near(p, [415.5, -110.3]));
    let nStrips = 0;

    for (let i = 0; i < n; i++) {
      const p = ring[i], q = ring[(i + 1) % n];
      const F = edgeFrame(brick, ring, p, q); edgeFrame(conc, ring, p, q); edgeFrame(glass, ring, p, q);
      const L = F.L; if (L < 0.2) continue;
      const gAt = (u) => { const [x, z] = F.at(u); return ground(x + F.nx * 1.0, z + F.nz * 1.0); };
      let gmin = 1e9; for (let k = 0; k <= 4; k++) gmin = Math.min(gmin, gAt(L * k / 4));
      const isNeck = neckIdx.has(i);
      const yb = isNeck ? PY : gmin - 1.2;
      // strip layout on this face
      const strips = []; // [u0, u1, windows]
      if (isNeck) strips.push([0.45, L - 0.45, 4]);
      else if (L >= 7) { const k = Math.max(1, Math.round(L / 6.8)), sp = L / k; for (let j = 0; j < k; j++) { const c = sp * (j + 0.5); strips.push([c - 1.45, c + 1.45, 2]); } }
      else if (L >= 4.9) strips.push([L / 2 - 1.45, L / 2 + 1.45, 2]);
      else if (L >= 4.0) strips.push([L / 2 - 0.8, L / 2 + 0.8, 1]);
      // brick: the pylons between the strips, up to the parapet, then their copings
      brick.color(H(i, 1) < 0.5 ? BRICK : BRICK2);
      let u = 0;
      const pylon = (a, e) => {
        if (e - a < 0.05) return;
        brick.quad([a, yb, 0], [e, yb, 0], [e, TOP, 0], [a, TOP, 0], [[a / 1.2, yb / 1.2], [e / 1.2, yb / 1.2], [e / 1.2, TOP / 1.2], [a / 1.2, TOP / 1.2]]);
        conc.color(COPE); bx(conc, a - 0.02, e + 0.02, TOP - 0.06, TOP + 0.1, -0.4, 0.06, 'ft');
      };
      for (const [a, e] of strips) { pylon(u, a); u = e; }
      pylon(u, L);
      // strips
      strips.forEach(([a, e, nw], sIdx) => {
        nStrips++;
        const gs = Math.min(gAt(a), gAt(e)), gMid = gAt((a + e) / 2);
        const bot = isNeck ? PY : gs - 1.2;
        // jambs (exposed aggregate) and the strip head under the parapet
        conc.color(AGG);
        bx(conc, a, a + 0.28, bot, ROOF_Y, -R, 0, 'fr'); bx(conc, e - 0.28, e, bot, ROOF_Y, -R, 0, 'fl');
        bx(conc, a + 0.28, e - 0.28, F_TOP + 3.1, ROOF_Y, -R, -0.12, 'fb');
        conc.color(COPE); bx(conc, a - 0.02, e + 0.02, ROOF_Y, ROOF_Y + 0.16, -R, 0.06, 'ftrl');
        const wa = a + 0.28, we = e - 0.28, ww = (we - wa) / nw;
        // fins between the windows run the whole height
        conc.color(AGG_D);
        for (let j = 1; j < nw; j++) { const c = wa + j * ww; bx(conc, c - 0.1, c + 0.1, bot, F_TOP + 3.1, -R, -0.18, 'frl'); }
        // storeys, top down; the lowest window sits a little above the local ground
        let lowest = F_TOP + 3.1;
        for (let k = 0; k < 12; k++) {
          const f = F_TOP - k * FLOOR, s0 = Math.max(f + 1.0, bot), s1 = f + 3.1;
          if (s1 <= bot + 0.3) break;
          // spandrel panel over this storey's window (up to the next sill), with a sloped sill on top
          if (k > 0) {
            const t = s1 + FLOOR - 2.1;
            conc.color(AGG); bx(conc, wa, we, s1, t - 0.12, -R, -0.28, 'fb');
            conc.quad([wa, t - 0.12, -0.28], [we, t - 0.12, -0.28], [we, t, -R + 0.05], [wa, t, -R + 0.05]);
          }
          const ground0 = !isNeck && s0 < gMid + 0.4;
          if (ground0 && s1 < gMid + 1.6) break; // this storey is below the ground here
          if (ground0) {
            // ground storey on this strip: the door on the chosen face, else a window raised off the ground
            const door = i === doorEdge && sIdx === 0;
            const v0 = door ? gMid + 0.02 : Math.max(gMid + 0.5, s0), v1 = s1;
            for (let j = 0; j < nw; j++) glass.glow(door ? 0.5 : litV(i * 13 + j, k)).card(wa + j * ww + 0.1, wa + (j + 1) * ww - 0.1, v0, v1, -R + 0.02, door ? WA.door : WA.win);
            if (door) { conc.color(AGG_D); bx(conc, a - 0.6, e + 0.6, v1 + 0.05, v1 + 0.35, -R, 1.8, 'fkrltb'); }
            lowest = v0;
            break;
          }
          const inset = isNeck ? 0.04 : 0.1;
          for (let j = 0; j < nw; j++) glass.glow(isNeck ? 0.3 + 0.2 * H(i, k) : litV(i * 13 + j + sIdx * 5, k)).card(wa + j * ww + inset, wa + (j + 1) * ww - inset, s0, s1, -R + 0.02, isNeck ? WA.link : WA.win);
          lowest = s0;
        }
        // base below the lowest opening
        if (!isNeck && lowest > bot + 0.1) { conc.color(AGG_D); bx(conc, wa, we, bot, lowest, -R, -0.25, 'ft'); }
      });
    }

    // ---------------- passage under the link: brick side walls, concrete soffit, doors into both wings
    {
      const [A, B, C, D] = NECK; // 71, 72, 22, 23
      const side = (p, q, out) => { // wall p -> q facing `out` (a point in the passage)
        const kx = q[0] - p[0], kz = q[1] - p[1], Ls = Math.hypot(kx, kz);
        let tx = kx / Ls, tz = kz / Ls; const nx = -tz, nz = tx;
        if ((out[0] - p[0]) * nx + (out[1] - p[1]) * nz < 0) { tx = -tx; tz = -tz; p = q; }
        for (const k of [brick, glass]) k.frame(p[0], 0, p[1], tx, tz);
        const g0 = Math.min(ground(...p), ground(p[0] + tx * Ls, p[1] + tz * Ls)) - 1.0;
        brick.color(BRICK); brick.quad([0, g0, 0], [Ls, g0, 0], [Ls, PY, 0], [0, PY, 0]);
        const mx = p[0] + tx * Ls / 2, mz = p[1] + tz * Ls / 2, ol = Math.hypot(out[0] - mx, out[1] - mz) || 1;
        const gm = ground(mx + (out[0] - mx) / ol * 0.6, mz + (out[1] - mz) / ol * 0.6);
        glass.glow(0.55).card(Ls / 2 - 1.0, Ls / 2 + 1.0, gm + 0.02, gm + 2.4, 0.03, WA.door);
      };
      const mid = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2];
      side(A, D, mid); side(B, C, mid);
      glass.frame(0, 0, 0, 1, 0);
      glass.glow(0.35);
      const r = WA.soffit, uv = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
      glass.quad([A[0], PY, A[1]], [B[0], PY, B[1]], [C[0], PY, C[1]], [D[0], PY, D[1]], uv); // faces down
    }

    // ---------------- precast picket walls along the walk from East Stevens Way to the passage (photo-verified type)
    {
      const P0 = [386, -109.4], P1 = [405.6, -111.8];
      const L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), tx = (P1[0] - P0[0]) / L, tz = (P1[1] - P0[1]) / L;
      conc.frame(P0[0], 0, P0[1], tx, tz); conc.color(0xaaa59b);
      for (const w of [-1.75, 1.75]) {
        for (let u = 0, j = 0; u < L - 0.25; u += 0.29, j++) {
          const x = P0[0] + tx * u - tz * w, z = P0[1] + tz * u + tx * w;
          if (pip(x, z, ring)) continue;
          const g = ground(x, z), h = 1.0 + (H(j, w > 0 ? 3 : 4) < 0.5 ? 0 : 0.12);
          bx(conc, u, u + 0.25, g - 0.3, g + h, w - 0.15, w + 0.15, 'fkrlt');
        }
      }
    }

    // ---------------- roof (flat, lidar 17.1) over the whole outline, three brick stair / lift penthouses (lidar ~19.9)
    conc.color(ROOF); capRing(THREE, conc, ring, ROOF_Y);
    brick.frame(0, 0, 0, 1, 0); conc.frame(0, 0, 0, 1, 0);
    for (const [x0, x1, z0, z1] of [[408.6, 412.0, -129.4, -126.0], [387.0, 394.4, -106.0, -100.0], [380.6, 386.0, -66.4, -60.6]]) {
      brick.color(BRICK2); bx(brick, x0, x1, ROOF_Y - 0.1, 19.7, z0, z1, 'fkrl');
      conc.color(COPE); bx(conc, x0 - 0.05, x1 + 0.05, 19.7, 19.95, z0 - 0.05, z1 + 0.05, 'fkrlt');
    }

    const brickMat = makeLit({ map: tapestryTex(THREE), vcol: true, gradient: { bottom: 0xd8cfc6, top: 0xffffff, y: [b.y - 6, b.y + 10] } });
    const concMat = makeLit({ map: aggTex(THREE), vcol: true });
    const glassMat = makeLit({ map: winAtlas(THREE), vcol: true, emit: true });
    const gm = new THREE.Mesh(glass.geo(), glassMat); gm.userData.noCollide = true;
    const meshes = [new THREE.Mesh(brick.geo(), brickMat), new THREE.Mesh(conc.geo(), concMat), gm];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    const tris = brick.count() + conc.count() + glass.count();
    if (location.search.includes('debug')) console.log('padelford tris', tris, 'strips', nStrips);
    return { tris, calls: 3 };
  },
};
