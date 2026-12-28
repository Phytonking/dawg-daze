// Bagley Hall (OSM w222825537): the 1937 chemistry building on the west side of Drumheller Fountain (John Graham
// & Co.), late Collegiate Gothic stripped toward Art Deco. Red-brown tapestry brick with cast-stone trim; an H plan:
// a long east range on the fountain, a deep middle block and a lower rear range on the falling ground to the west.
// Photos used (labs/ref/bagley): Commons "January 2023, Seattle, Washington, U.S. - 018.jpg" (the east front across
// the fountain: the central pavilion in diaper-patterned brick between brick piers that rise above its parapet, four
// bays of paired steel windows, a cast-stone frontispiece with two Tudor-arch doorways at the foot, three storeys of
// paired multi-pane steel windows in the wings separated by shallow brick piers, a plain brick top storey, green
// copper hip roofs over both wings, a light base course), "UDub Fountain Bagley Hall.jpg" (the same front head on:
// five window bays a wing, piers with cast-stone set-offs, the pavilion rising about a storey-height of brick above
// the top windows, rooftop ducts and exhaust stacks over the middle of the building).
// (Commons "Bagley Hall.JPG" / "Bagley Hall BWC.JPG" show a different Bagley Hall, in Ohio, and were not used.)
// World data: outline h 14.9 m (the rear range) and a lidar roof level of 19.9 m over the east range and the middle
// block (generated part w222825537:l0, hidden with this outline). The east range's eave and the copper roof rise are
// fitted to that level and to the photos (eave 17.4, ridge 19.6, pavilion parapet 19.7).
// Inferred (no photo): the north, south and west facades and the notch walls (given the front's window rhythm), the
// middle block as a flat-roofed lab block with exhaust stacks, the small north stair projection and its door, the
// rear range's flat roof, the basement windows where the ground falls to the west.
import { Kit, ashlarTex } from './suzzallo.js';
import { edgeFrame, edgeGround, bays, GlassKit, tapestryTex } from './hub.js';
import { AR, archAtlas } from './archhall.js';

const ID = 'w222825537';
const BRICK = 0xb5836a, BRICK2 = 0xaa7860, STONE = 0xcfc4ae, COPPER = 0x4f7a6a, DUCT = 0x9a9c9c;
// local plan frame: a runs along the east front from its north corner (SSE), b runs into the building (WSW)
const O = [70.4, 238.3], TX = 32.7 / 75.18, TZ = 67.7 / 75.18;
const toW = (a, b) => [O[0] + a * TX - b * TZ, O[1] + a * TZ + b * TX];
const toL = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * TX + dz * TZ, -dx * TZ + dz * TX]; };
// heights above the pad
const EAVE = 17.4, RIDGE = 20.0, PAV = 19.7, MID = 19.4, REAR = 14.9, FL0 = 1.4;
const ROWS = [[2.3, 5.2], [6.5, 9.7], [10.9, 14.1]];

export default {
  name: 'Bagley Hall',
  replaces: [ID],
  build(ctx) {
    const { THREE, group, makeLit, building, ground } = ctx;
    const bd = building(ID); if (!bd) throw new Error('Bagley footprint missing');
    const P = bd.y, yy = (h) => P + h;
    const ring = bd.ring.map((p) => [p[0], p[1]]);
    const brick = Kit(THREE), diaper = Kit(THREE), stone = Kit(THREE), roof = Kit(THREE), plain = Kit(THREE), det = Kit(THREE), glass = GlassKit(THREE);
    brick.uvs = diaper.uvs = 1 / 2.4; stone.uvs = 1 / 2.0;
    const kits = [brick, diaper, stone, plain, det, glass];
    let s0 = 4242; const rnd = () => { s0 ^= s0 << 13; s0 >>>= 0; s0 ^= s0 >> 17; s0 ^= s0 << 5; s0 >>>= 0; return s0 / 4294967296; };
    const lit = () => (rnd() < 0.6 ? 0.14 + rnd() * 0.28 : 0.02);
    const L = (k) => k.frame(O[0], 0, O[1], TX, TZ);
    const zoneOf = (x, z, len) => {
      const [a, b] = toL(x, z);
      if (b < -1.0) return 'pav';
      if (b < 0.4 && a > 22.5 && a < 49.8) return len < 3 ? 'pavside' : 'front';
      if (b < 18) return a < -0.2 && a > -4 && len < 6 ? 'stair' : 'front';
      if (b < 40 && a > 9 && a < 64) return 'mid';
      return 'rear';
    };
    const topOf = { pav: PAV, pavside: PAV, front: EAVE, stair: EAVE, mid: MID, rear: REAR };
    // paired steel windows centred at u, rows clipped to the ground
    const pair = (u, v0, v1, gu, e) => {
      if (v0 < gu + 0.5) return;
      stone.color(STONE);
      stone.box(u - 1.75, u + 1.75, v0 - 0.18, v0, 0, 0.12);   // sill
      stone.box(u - 1.7, u + 1.7, v1, v1 + 0.2, 0, 0.06);       // lintel
      for (const o of [-0.92, 0.92]) glass.lit(e ?? lit(), () => glass.card(u + o - 0.7, u + o + 0.7, v0, v1, 0.03, AR.steel));
    };
    const pier = (k, u, gl, top, hw = 0.4, d = 0.14, cap = true) => {
      k.color(BRICK2); k.box(u - hw, u + hw, gl, top, 0, d, { skip: 'k' });
      if (cap) { stone.color(STONE); stone.quad([u - hw - 0.02, top, d + 0.02], [u + hw + 0.02, top, d + 0.02], [u + hw + 0.02, top + 0.35, 0.0], [u - hw - 0.02, top + 0.35, 0.0]); }
    };
    let tris = 0, calls = 0;

    // ---------------------------------------------------------------- walls
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < 0.3) continue;
      const zone = zoneOf((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, len);
      const top = yy(topOf[zone]);
      const gmin = edgeGround(ground, p, q), y0 = gmin - 0.6;
      let ef; for (const k of kits) ef = edgeFrame(k, ring, p, q, 0);
      const Lx = ef.L, g = (u) => { const w = ef.at(Math.max(0, Math.min(Lx, u))); return ground(w[0], w[1]); };
      const k = zone === 'pav' || zone === 'pavside' ? diaper : brick;
      k.color(i % 3 ? BRICK : BRICK2);
      { const s = k.uvs; k.quad([0, y0, 0], [Lx, y0, 0], [Lx, top, 0], [0, top, 0], [[i * 5.3 * s, y0 * s], [(i * 5.3 + Lx) * s, y0 * s], [(i * 5.3 + Lx) * s, top * s], [i * 5.3 * s, top * s]]); }
      // base course and the coping at the top of the wall
      stone.color(STONE);
      stone.box(-0.02, Lx + 0.02, Math.max(gmin - 0.3, yy(-4)), gmin + 0.55, -0.02, 0.1);
      stone.box(-0.06, Lx + 0.06, top - 0.3, top + 0.05, -0.3, 0.1);
      if (zone === 'pavside') continue;
      if (zone === 'pav') {
        // ---- central pavilion: corner piers and three inner piers rising above the parapet, four window bays,
        //      the cast-stone frontispiece with two Tudor-arch doorways
        const bw = (Lx - 3) / 4, pu = [0.75, 1.5 + bw, 1.5 + 2 * bw, 1.5 + 3 * bw, Lx - 0.75];
        pu.forEach((u, j) => {
          const corner = j === 0 || j === 4, hw = corner ? 0.75 : 0.42, ptop = top + (corner ? 0.7 : 0.45);
          diaper.color(BRICK2); diaper.box(u - hw, u + hw, gmin - 0.3, ptop, 0, corner ? 0.34 : 0.24, { skip: 'k' });
          stone.color(STONE);
          stone.box(u - hw - 0.05, u + hw + 0.05, ptop, ptop + 0.22, -0.05, (corner ? 0.34 : 0.24) + 0.06);
          for (const sv of [yy(ROWS[1][0] - 0.3), yy(ROWS[2][1] + 0.6)]) stone.quad([u - hw, sv, (corner ? 0.34 : 0.24) + 0.12], [u + hw, sv, (corner ? 0.34 : 0.24) + 0.12], [u + hw, sv + 0.3, (corner ? 0.34 : 0.24)], [u - hw, sv + 0.3, (corner ? 0.34 : 0.24)]);
        });
        const um = Lx / 2;
        for (let j = 0; j < 4; j++) {
          const u = 1.5 + bw * (j + 0.5);
          for (const [r0, r1] of ROWS.slice(1)) pair(u, yy(r0), yy(r1), g(u));
          if (j === 0 || j === 3) pair(u, yy(ROWS[0][0]), yy(ROWS[0][1]), g(u));
          // carved cast-stone panel high in each bay (the plain brick top storey of the photos)
          stone.color(STONE); stone.box(u - 0.9, u + 0.9, yy(16.4), yy(17.0), 0, 0.06);
        }
        // frontispiece
        const f0 = um - 5.0, f1 = um + 5.0, gf = Math.min(g(um), g(f0), g(f1));
        stone.color(STONE);
        stone.box(f0, f1, gf - 0.3, yy(6.0), 0, 0.55);
        stone.box(f0 - 0.15, f1 + 0.15, yy(6.0), yy(6.35), -0.02, 0.68);
        for (const o of [-1.0, 1.0]) stone.frustum(um + o * 4.95, 0.62, 0.2, 0.12, 0.04, 0.04, yy(6.35), yy(7.3));
        for (const o of [-2.45, 2.45]) det.card(um + o - 1.6, um + o + 1.6, yy(FL0), yy(FL0 + 4.2), 0.57, AR.tudor);
        stone.box(um - 0.35, um + 0.35, gf - 0.3, yy(5.8), 0.55, 0.7); // the pier between the doorways
        // steps up to the doorways
        const rise = yy(FL0) - gf, n = Math.max(1, Math.round(rise / 0.16)), h = rise / n;
        stone.color(0xc4bba8);
        for (let s = 0; s < n; s++) { const t2 = yy(FL0) - s * h; stone.box(f0 - 0.3 - s * 0.3, f1 + 0.3 + s * 0.3, t2 - h - 0.02, t2, 0.55, 0.55 + 1.6 + s * 0.34, { skip: 'k' }); }
        continue;
      }
      // ---- ranges: shallow brick piers between bays of paired windows
      const rows = zone === 'mid' ? [...ROWS, [15.2, 17.8]] : zone === 'rear' ? [[-2.2, 0.6], ...ROWS] : ROWS;
      if (zone === 'stair') {
        // small stair projection: a door at the foot (inferred), slit windows up the landings
        const u = Lx / 2, gd = g(u);
        if (Lx > 4.5) {
          stone.color(STONE); stone.box(u - 1.3, u + 1.3, gd - 0.2, gd + 3.2, 0, 0.25);
          det.card(u - 1.05, u + 1.05, gd, gd + 2.9, 0.27, AR.tudor);
        }
        for (const [r0, r1] of ROWS.slice(1)) glass.lit(lit(), () => glass.card(u - 0.55, u + 0.55, yy(r0 - 1.3), yy(r1 - 1.3), 0.03, AR.steel));
        continue;
      }
      const bs = bays(Lx, 4.3, 0.55);
      if (!bs.length) continue;
      const sp = bs.length > 1 ? bs[1] - bs[0] : Lx;
      for (let j = 0; j <= bs.length; j++) {
        const u = j === 0 ? Math.max(0.4, bs[0] - sp / 2) : j === bs.length ? Math.min(Lx - 0.4, bs[j - 1] + sp / 2) : (bs[j - 1] + bs[j]) / 2;
        if (u < 0.3 || u > Lx - 0.3) continue;
        pier(brick, u, gmin - 0.3, top - (zone === 'rear' ? 1.0 : 2.4), 0.36, 0.14);
      }
      for (const u of bs) {
        const gu = g(u);
        for (const [r0, r1] of rows) if (yy(r1) < top - 0.8) pair(u, yy(r0), yy(r1), gu);
      }
    }

    // ---------------------------------------------------------------- roofs and the upper blocks
    // flat roof over the whole outline at the rear range's height (the higher blocks stand on it)
    {
      plain.frame(0, 0, 0, 1, 0); plain.color(0x858684);
      const y = yy(REAR - 0.1), tr = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of tr) {
        const A = [ring[i0][0], y, ring[i0][1]], B = [ring[i1][0], y, ring[i1][1]], C = [ring[i2][0], y, ring[i2][1]];
        if ((B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]) < 0) plain.tri(A, B, C); else plain.tri(A, C, B);
      }
    }
    L(brick); L(diaper); L(stone); L(roof); L(plain); L(glass); L(det);
    // middle block: flat-roofed, its west face above the rear range carries windows
    brick.color(BRICK); brick.box(10.5, 62.6, yy(REAR - 0.5), yy(MID), 16.8, 40.8);
    plain.color(0x8a8b89); plain.box(10.5, 62.6, yy(MID - 0.05), yy(MID + 0.02), 16.8, 40.8, { skip: 'fkrl' });
    {
      // windows on the middle block's west face (frame running along a at b = 40.8, facing +b)
      for (const u of bays(52.1, 4.3, 0.6)) for (const [r0, r1] of [[15.6, 18.4]]) {
        const a = 10.5 + u;
        for (const o of [-0.92, 0.92]) glass.lit(lit(), () => glass.card(a + o - 0.7, a + o + 0.7, yy(r0), yy(r1), 40.83, AR.steel));
      }
    }
    // pavilion block behind the front, above the wing roofs (diapered brick)
    diaper.color(BRICK); diaper.box(23.4, 48.9, yy(EAVE - 0.4), yy(PAV), -1.0, 16.8, { skip: 'kt' });
    plain.color(0x8a8b89); plain.box(23.4, 48.9, yy(PAV - 0.25), yy(PAV - 0.2), -1.0, 16.8, { skip: 'fkrl' });
    // green copper hip roofs over the two wings of the east range (the inner hip ends run into the pavilion block)
    roof.color(COPPER); roof.hip(-0.8, 23.2 + 8.65, -0.3, 17.0, yy(EAVE), RIDGE - EAVE);
    roof.color(0x4c7566); roof.hip(49.1 - 9.0, 75.5, -0.3, 17.7, yy(EAVE), RIDGE - EAVE);
    // copper eave fascia
    roof.color(0x5e8676);
    roof.box(-0.8, 23.2, yy(EAVE - 0.2), yy(EAVE + 0.05), -0.32, -0.28, { skip: 'k' });
    roof.box(49.1, 75.5, yy(EAVE - 0.2), yy(EAVE + 0.05), -0.32, -0.28, { skip: 'k' });
    // rooftop ducts and exhaust stacks on the middle block (photo: UDub Fountain Bagley Hall)
    plain.color(DUCT);
    plain.box(18, 55, yy(MID), yy(MID + 1.1), 27.0, 28.6);
    for (let j = 0; j < 7; j++) plain.cyl(16 + j * 6.2, 33 + (j % 2) * 3.5, 0.32, 0.32, yy(MID), yy(MID + 2.6 + (j % 3) * 0.7), 8, true);
    plain.color(0x777a7c); plain.box(28, 34, yy(MID), yy(MID + 2.4), 20, 25); plain.box(40, 46, yy(MID), yy(MID + 2.4), 31, 36);

    // ---------------------------------------------------------------- materials
    const brickMat = makeLit({ map: tapestryTex(THREE), vcol: true, gradient: { bottom: 0xdcd4cb, top: 0xffffff, y: [P - 4, P + 10] } });
    const diaperMat = makeLit({ map: tapestryTex(THREE, true), vcol: true, gradient: { bottom: 0xdcd4cb, top: 0xffffff, y: [P - 4, P + 10] } });
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const roofMat = makeLit({ vcol: true });
    const plainMat = makeLit({ vcol: true });
    const atlas = archAtlas(THREE);
    const detMat = makeLit({ map: atlas, vcol: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const glassMat = makeLit({ map: atlas, vcol: true, emit: true });
    for (const [k, mat] of [[brick, brickMat], [diaper, diaperMat], [stone, stoneMat], [roof, roofMat], [plain, plainMat], [det, detMat], [glass, glassMat]]) {
      if (!k.count()) continue;
      const m = new THREE.Mesh(k.geo(), mat); m.matrixAutoUpdate = false; m.updateMatrix();
      if (k === det || k === glass || k === roof) m.userData.noCollide = true;
      group.add(m); tris += k.count(); calls++;
    }
    return { tris, calls };
  },
};
