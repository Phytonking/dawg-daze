// Odegaard Undergraduate Library (Kirk, Wallace, McKinley & Associates, 1972; renovated by the Miller Hayes /
// Bassetti team in 2013), the brick-and-concrete library on the west side of Red Square.
// Photos used (Commons, Category:Odegaard_Undergraduate_Library): "University of Washington - Odegaard Undergraduate
// Library 01" (the Red Square entrance front), "University of Washington, February 2014 -1/-2/-4/-5/-7" (south and
// west faces from the George Washington statue), "Building II on UW campus" (south face from Red Square, with the
// ventilation towers), "UW Kane Hall 04" (north-east corner from the north entrance).
// Heights: USGS 3DEP lidar (King County 2021, 0.5 m DSM): main roof 17.3 m (absolute) inside a fascia/parapet at 18.2;
// a square raised frame round the central skylight reaching 22.1, with a lower ridge (20.2) inside it; ground at
// -3 on the south and west (George Washington Lane), Red Square level (~+1.8) on the east and north.
// Photo-verified: warm tan brick with light concrete; bay faces of narrow brick piers with a concrete floor band per
// storey, brick sill walls and high strip windows (south, west), big two-pane windows on the 2013 Red Square front with a
// glazed entrance storey between the piers, sloped concrete hoods over the top-floor windows, the deep concrete fascia
// round the whole roof, big blank brick masses at the corners and where the faces step; the east wing's blank brick
// mass with a tall glazed slot beside it; storefront glazing in the lower storey on the south.
// Inferred: the north faces (no photo: the bay pattern of the other faces is repeated), the exact bay counts on the
// west face, the skylight's glazing (lidar gives only its shape), floor heights on faces without a photo.
import { Kit, capRing, brickTex } from './suzzallo.js';
import { concreteTex, glazeAtlas, GZ, GlowKit, bx, nearestIdx } from './kane.js';

const ID = 'w26447602';
const BRICK = 0xa56b4a, BRICK_D = 0x96603f, CONC = 0xbab4a8, ROOF = 0x7d7a73, FASCIA = 0xa9a397;
// floor bands (absolute y): Red Square level 1.8, then two upper storeys and the top storey under the hoods
const BANDS = [[1.8, 2.7], [6.7, 7.7], [11.0, 12.2]];
const STRIP = [[5.0, 6.7], [9.4, 11.0], [13.4, 15.0]]; // high strip windows (brick sill walls below)
const BIG = [[2.7, 6.7], [7.7, 11.0], [12.2, 15.0]];    // 2013 Red Square front
const HOOD = [15.0, 16.4], FASC = [16.4, 18.2], ROOF_Y = 17.3;

// facade layout per outline edge, keyed by the edge's start vertex (OSM ring order). kind: solid | bays | bays2
// (two bay groups with a brick divider) | ent (Red Square front) | wing (east wing front)
const EDGES = [
  [[-72.9, -79.6], 'bays2'], [[-41.3, -79.1], 'solid'], [[-41.5, -68], 'bays'], [[-19.5, -67.7], 'wing'], [[-19.7, -50.7], 'solid'],
  [[-27.9, -50.9], 'ent'], [[-28.2, -28.2], 'solid'], [[-31.8, -28.3], 'solid'], [[-31.9, -16.5], 'bays'], [[-44.2, -16.7], 'solid'],
  [[-44.2, -13.7], 'bays2'], [[-72.6, -14.1], 'solid'], [[-72.6, -16.7], 'swS'], [[-84.1, -16.8], 'swW'], [[-83.9, -30.8], 'solid'],
  [[-87.8, -30.8], 'bays2'], [[-87.5, -56.1], 'solid'], [[-84.7, -56.1], 'bays'], [[-84.4, -73.3], 'bays'], [[-73, -73.1], 'solid'],
];

function pip(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; }
  return c;
}
// split an edge of length len into segments [{k: 'solid'|'bays'|'slot', s0, s1, n}] measured from its start
function layout(kind, len) {
  const segs = [], add = (k, l, n = 0) => { const s0 = segs.length ? segs[segs.length - 1].s1 : 0; segs.push({ k, s0, s1: s0 + l, n }); };
  const bays = (l, w = 3.1) => add('bays', l, Math.max(1, Math.round(l / w)));
  if (kind === 'solid' || len < 7) { add('solid', len); return segs; }
  if (kind === 'ent') { add('solid', 0.8); bays(16.5, 3.3); add('solid', len - 17.3); return segs; }
  if (kind === 'swS') { add('solid', 1.0); bays(len - 5.3); add('solid', 4.3); return segs; } // big brick mass at the SW corner
  if (kind === 'swW') { add('solid', 4.3); bays(len - 5.9); add('solid', 1.6); return segs; }
  if (kind === 'wing') { add('solid', 0.8); bays(6.2); add('slot', 1.3); add('solid', len - 8.3); return segs; }
  const E = 1.6;
  if (kind === 'bays2' && len > 20) { const g = (len - 2 * E - 2.4) / 2; add('solid', E); bays(g); add('solid', 2.4); bays(g); add('solid', E); return segs; }
  add('solid', E); bays(len - 2 * E); add('solid', E); return segs;
}

export default {
  name: 'Odegaard Undergraduate Library',
  replaces: [ID],
  build(ctx) {
    const { THREE, group, makeLit, ground, building } = ctx;
    const b = building(ID); if (!b) throw new Error('Odegaard footprint missing');
    const ring = b.ring, n = ring.length;
    const brick = Kit(THREE), conc = Kit(THREE), glass = GlowKit(THREE);
    brick.uvs = 1 / 1.2; conc.uvs = 1 / 2.4;
    const kinds = new Array(n).fill('solid');
    for (const [p, k] of EDGES) { const i = nearestIdx(ring, p[0], p[1]); if (Math.hypot(ring[i][0] - p[0], ring[i][1] - p[1]) < 1.5) kinds[i] = k; }
    let lit = 0;

    for (let i = 0; i < n; i++) {
      const a = ring[i], c = ring[(i + 1) % n], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 0.3) continue;
      const dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
      // outward normal: the side that is outside the outline
      let nx = -dz, nz = dx; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      if (pip(mx + nx * 0.4, mz + nz * 0.4, ring)) { nx = -nx; nz = -nz; }
      // kit frame with +w outward: t = (nz, -nx); u grows from the edge start when t points along the edge
      const tx = nz, tz = -nx, fwd = tx * dx + tz * dz > 0, o = fwd ? a : c;
      const U = (s) => (fwd ? s : len - s); // edge parameter (from its start) -> kit u
      const UU = (s0, s1) => [Math.min(U(s0), U(s1)), Math.max(U(s0), U(s1))];
      for (const k of [brick, conc, glass]) k.frame(o[0], 0, o[1], tx, tz);
      let g0 = 1e9; for (let q = 0; q <= 4; q++) { const s = len * q / 4; g0 = Math.min(g0, ground(a[0] + dx * s + nx * 1.5, a[1] + dz * s + nz * 1.5)); }
      const yb = g0 - 0.8, low = g0 < 1.0; // a lower storey shows where the ground falls to George Washington Lane
      // fascia (all round)
      conc.color(FASCIA); bx(conc, -0.25, len + 0.25, FASC[0], FASC[1], -1.3, 0.25, 'fkrltb');
      for (const sg of layout(kinds[i], len)) {
        const [u0, u1] = UU(sg.s0, sg.s1);
        if (sg.k === 'solid') { brick.color(BRICK); bx(brick, u0, u1, yb, FASC[0], -1.4, 0, 'frl'); continue; }
        // recessed back wall of the bays / slot
        brick.color(BRICK_D); bx(brick, u0, u1, yb, FASC[0], -1.4, -1.1, 'f');
        if (sg.k === 'slot') { glass.glow(0.35).card(u0, u1, Math.max(g0, 1.8), HOOD[1], -1.08, GZ.slot); continue; }
        const big = kinds[i] === 'ent' || kinds[i] === 'wing', bw = (u1 - u0) / sg.n;
        for (let j = 0; j <= sg.n; j++) { // brick piers at the bay lines
          const pc = u0 + j * bw, h = j === 0 || j === sg.n ? 0.45 : 0.35;
          brick.color(BRICK); bx(brick, Math.max(u0, pc - h), Math.min(u1, pc + h), yb, FASC[0], -1.1, 0, j === 0 ? 'fr' : j === sg.n ? 'fl' : 'frl');
        }
        // strip faces: the floor bands run on across the piers as continuous concrete shelves (Feb 2014 photos)
        if (!big) { conc.color(CONC); for (const [v0, v1] of BANDS) if (v1 > g0 + 0.4) bx(conc, u0, u1, Math.max(v0, g0 - 0.2), v1, -1.1, 0.2, 'ftrl'); }
        for (let j = 0; j < sg.n; j++) {
          const p = u0 + j * bw + 0.35 + (j === 0 ? 0.1 : 0), e = u0 + (j + 1) * bw - 0.35 - (j === sg.n - 1 ? 0.1 : 0);
          conc.color(CONC);
          if (big) for (const [v0, v1] of BANDS) if (v1 > g0 + 0.4) bx(conc, p, e, Math.max(v0, g0 - 0.2), v1, -1.1, -0.15, 'ft');
          const wins = big ? BIG : STRIP;
          wins.forEach(([v0, v1], f) => {
            if (v1 <= g0 + 0.3) return;
            lit++;
            const rect = big ? (f === 0 && kinds[i] === 'ent' ? GZ.ent : GZ.big) : GZ.strip;
            glass.glow(0.22 + 0.4 * ctx.hash2(lit * 13 + i, j * 7 + f)).card(p, e, Math.max(v0, g0 - 0.2), v1, -1.08, rect);
          });
          if (low) glass.glow(0.5).card(p, e, g0 - 0.3, BANDS[0][0], -1.08, j % 3 === 1 ? GZ.ent : GZ.kdoor); // lower storey
          // sloped hood over the top-floor window
          conc.color(CONC); conc.quad([p, HOOD[0], -1.1], [e, HOOD[0], -1.1], [e, HOOD[1], -0.15], [p, HOOD[1], -0.15]);
        }
      }
    }
    // roof inside the parapet
    conc.color(ROOF); capRing(THREE, conc, ring, ROOF_Y);
    // raised frame round the central skylight (lidar), with a glazed ridge inside (glazing inferred)
    {
      conc.frame(0, 0, 0, 1, 0); glass.frame(0, 0, 0, 1, 0);
      const X0 = -69, X1 = -45, Z0 = -57, Z1 = -33.5, T = 2.0, top = 22.1;
      conc.color(FASCIA);
      bx(conc, X0, X1, ROOF_Y - 0.2, top, Z0, Z0 + T, 'fkrlt'); bx(conc, X0, X1, ROOF_Y - 0.2, top, Z1 - T, Z1, 'fkrlt');
      bx(conc, X0, X0 + T, ROOF_Y - 0.2, top, Z0 + T, Z1 - T, 'rlt'); bx(conc, X1 - T, X1, ROOF_Y - 0.2, top, Z0 + T, Z1 - T, 'rlt');
      conc.color(ROOF); bx(conc, X0 + T, X1 - T, ROOF_Y - 0.2, 18.0, Z0 + T, Z1 - T, 't');
      // glass gable, ridge along x
      const zm = (Z0 + Z1) / 2, e0 = 18.0, r0 = 20.2, xa = X0 + T, xb = X1 - T, za = Z0 + T, zb = Z1 - T;
      glass.glow(0.25);
      glass.quad([xa, e0, zb], [xb, e0, zb], [xb, r0, zm], [xa, r0, zm], [[GZ.big[0], GZ.big[1]], [GZ.big[2], GZ.big[1]], [GZ.big[2], GZ.big[3]], [GZ.big[0], GZ.big[3]]]);
      glass.quad([xb, e0, za], [xa, e0, za], [xa, r0, zm], [xb, r0, zm], [[GZ.big[0], GZ.big[1]], [GZ.big[2], GZ.big[1]], [GZ.big[2], GZ.big[3]], [GZ.big[0], GZ.big[3]]]);
    }

    const brickMat = makeLit({ map: brickTex(THREE), vcol: true, gradient: { bottom: 0xe0d8cf, top: 0xffffff, y: [b.y, b.y + 14] } });
    const concMat = makeLit({ map: concreteTex(THREE), vcol: true });
    const glassMat = makeLit({ map: glazeAtlas(THREE), vcol: true, emit: true });
    const gm = new THREE.Mesh(glass.geo(), glassMat); gm.userData.noCollide = true;
    const meshes = [new THREE.Mesh(brick.geo(), brickMat), new THREE.Mesh(conc.geo(), concMat), gm];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    return { tris: brick.count() + conc.count() + glass.count(), calls: 3 };
  },
};
