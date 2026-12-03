// Denny Hall (1895, Charles Saunders): the oldest building on campus. Buff sandstone and brick in a French
// Renaissance manner: a long three-storey block over a raised basement, a central pavilion with three round
// arches and three stone dormer gables (the middle one with the clock), round corner turrets with tall conical
// slate roofs, a steep dark slate hip roof and the brick-and-copper bell cupola on the ridge.
// Photos used: Commons "Denny Hall UW Seattle south facade 2026", "Univ of Wash Denny Hall 01", "DennyHall.jpg".
// Footprint (OSM w30861157) is rotated 45 deg; the main front faces SE toward Denny Yard.
import { Kit, extrudeRing, ashlarTex, slateTex, atlasTex, R } from './suzzallo.js';

const SAND = 0xe0d3b0, TRIM = 0xe8dfc6, BASEC = 0xb9a988, SLATE = 0x4f565e, CUPB = 0x9a4b3c, DOME = 0x55574f;

export default {
  name: 'Denny Hall',
  replaces: ['w30861157'],
  build(ctx) {
    const { THREE, group, makeLit, building } = ctx;
    const b = building('w30861157'); if (!b) throw new Error('Denny footprint missing');
    const ring = b.ring, pad = b.y;
    let cx = 0, cz = 0; ring.forEach(([x, z]) => { cx += x; cz += z; }); cx /= ring.length; cz /= ring.length;
    // fixed local origin used to read the plan (a = SE axis, b = NE axis)
    const O = [55, -262], s = Math.SQRT1_2;
    const wall = Kit(THREE), roof = Kit(THREE), det = Kit(THREE);
    wall.uvs = 1 / 2.4; roof.uvs = 1 / 1.4;
    const EAVE = 12.6, BASE = 2.0;
    const g0 = pad - 1.5;
    // ---------- walls from the footprint
    wall.color(BASEC); extrudeRing(wall, ring, g0, pad + BASE);
    wall.color(SAND); extrudeRing(wall, ring, pad + BASE, pad + EAVE - 0.8);
    wall.color(TRIM); extrudeRing(wall, ring, pad + EAVE - 0.8, pad + EAVE);
    // belt course between floors (slightly proud: drawn as a second ring offset outward)
    const grow = (rg, d) => { // offset ring outward by d (approx: along vertex bisector)
      let A = 0; for (let i = 0; i < rg.length; i++) { const [x0, z0] = rg[i], [x1, z1] = rg[(i + 1) % rg.length]; A += x0 * z1 - x1 * z0; }
      const sg = A > 0 ? -1 : 1;
      return rg.map((p, i) => {
        const a = rg[(i - 1 + rg.length) % rg.length], c = rg[(i + 1) % rg.length];
        const n1 = [(p[1] - a[1]), -(p[0] - a[0])], n2 = [(c[1] - p[1]), -(c[0] - p[0])];
        const l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1;
        let nx = n1[0] / l1 + n2[0] / l2, nz = n1[1] / l1 + n2[1] / l2; const l = Math.hypot(nx, nz) || 1;
        return [p[0] + sg * nx / l * d, p[1] + sg * nz / l * d];
      });
    };
    const ring2 = grow(ring, 0.18);
    wall.color(TRIM); extrudeRing(wall, ring2, pad + 6.9, pad + 7.4); extrudeRing(wall, ring2, pad + BASE - 0.1, pad + BASE + 0.3);
    const ring3 = grow(ring, 0.45); wall.color(BASEC); extrudeRing(wall, ring3, pad + EAVE - 0.25, pad + EAVE + 0.15);

    // ---------- windows on every wall edge long enough
    let A = 0; for (let i = 0; i < ring.length; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length]; A += x0 * z1 - x1 * z0; }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length]; const el = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (el < 3.2) continue;
      const [p, q] = A > 0 ? [c, a] : [a, c];
      det.frame(p[0], pad, p[1], q[0] - p[0], q[1] - p[1]);
      const n = Math.max(1, Math.floor(el / 3.6)), sp = el / n;
      for (let j = 0; j < n; j++) {
        const u = sp * (j + 0.5);
        det.card(u - 0.85, u + 0.85, 0.6, 1.7, 0.04, R.rwin);
        det.card(u - 0.9, u + 0.9, 2.8, 6.4, 0.04, R.rarch);
        det.card(u - 0.95, u + 0.95, 8.0, 11.4, 0.04, R.rwin);
      }
    }

    // ---------- plan-frame helpers: u = b (NE), w = a (SE), origin O
    const F = (k, y = pad) => k.frame(O[0], y, O[1], s, -s);
    // central pavilion: three stone dormer gables breaking the eave, the middle one with the clock
    F(wall); F(det); F(roof);
    for (const [bu, big] of [[-5.2, false], [0, true], [5.2, false]]) {
      const hw = big ? 2.3 : 1.9, top = big ? 18.2 : 16.8, w1 = 19.75, w0 = 16.5;
      wall.color(TRIM);
      wall.box(bu - hw, bu + hw, EAVE - 1, top - 2.4, w0, w1, { skip: 'k' });
      wall.tri([bu - hw, top - 2.4, w1], [bu + hw, top - 2.4, w1], [bu, top, w1]);
      roof.color(SLATE);
      roof.quad([bu - hw - 0.2, top - 2.5, w1 + 0.15], [bu, top + 0.1, w1 + 0.15], [bu, top + 0.1, w0], [bu - hw - 0.2, top - 2.5, w0]);
      roof.quad([bu, top + 0.1, w1 + 0.15], [bu + hw + 0.2, top - 2.5, w1 + 0.15], [bu + hw + 0.2, top - 2.5, w0], [bu, top + 0.1, w0]);
      // finial
      wall.frustum(bu, w1 - 0.2, 0.18, 0.18, 0.0, 0.0, top, top + 1.3);
      det.card(bu - (big ? 1.6 : 1.1), bu + (big ? 1.6 : 1.1), EAVE - 0.4, EAVE + 2.2, w1 + 0.04, R.rwin);
      if (big) det.card(bu - 0.75, bu + 0.75, EAVE + 2.5, EAVE + 4.0, w1 + 0.04, R.clock);
    }
    // three round entrance arches on the pavilion (deep dark voids) + steps
    for (const bu of [-4.2, 0, 4.2]) det.card(bu - 1.7, bu + 1.7, BASE, BASE + 4.8, 19.74, R.rarch);
    wall.color(BASEC);
    for (let k = 0; k < 7; k++) wall.box(-6.5, 6.5, -1.5, BASE - k * (BASE + 0.4) / 7, 19.6, 19.6 + (k + 1) * 0.45, { skip: 'k' });
    wall.color(TRIM); wall.box(-6.9, -6.4, -1, BASE + 0.6, 19.6, 23.0); wall.box(6.4, 6.9, -1, BASE + 0.6, 19.6, 23.0);

    // ---------- roofs: main block, end pavilions, rear (auditorium) wing
    roof.color(SLATE);
    const RISE = 9.0, ov = 0.5, ye = EAVE + 0.1;
    roof.hip(-26 - ov, 27 + ov, -5 - ov, 17.7 + ov, ye, RISE);
    roof.hip(-37 - ov, -25.5, -5 - ov, 12.4 + ov, ye, RISE * 0.92);
    roof.hip(26.5, 38.2 + ov, -4.4 - ov, 12.9 + ov, ye, RISE * 0.92);
    roof.hip(-9.1 - ov, 9.8 + ov, -32.4 - ov, -4, ye, RISE * 0.85);
    // small hipped dormers on the front slope of the wings
    for (const bu of [-20, -14, 13, 19]) {
      wall.color(SAND); wall.box(bu - 1.0, bu + 1.0, ye + 0.3, ye + 2.6, 13.5, 16.2, { skip: 'k' });
      det.card(bu - 0.7, bu + 0.7, ye + 0.6, ye + 2.3, 16.24, R.rwin);
      roof.color(SLATE); roof.hip(bu - 1.25, bu + 1.25, 12.8, 16.5, ye + 2.6, 1.4);
    }
    // chimneys
    wall.color(CUPB);
    for (const [bu, wa] of [[-30, 2], [31, 2], [-16, -1.5], [17, -1.5]]) wall.box(bu - 0.7, bu + 0.7, ye + 3, ye + RISE + 2.2, wa - 0.7, wa + 0.7);

    // ---------- turrets: round, two-storey, with tall conical slate roofs (centres fitted to the footprint)
    const tur = [[-11.8, 19.5, 3.1, 7.6], [12.4, 19.3, 3.2, 7.6], [-32.4, 6.0, 4.3, 8.2], [32.2, 6.6, 5.6, 8.8]];
    for (const [bu, wa, r, cone] of tur) {
      wall.color(SAND); wall.cyl(bu, wa, r + 0.12, r + 0.12, -1.5, EAVE + 0.8, 14, false);
      wall.color(TRIM); wall.cyl(bu, wa, r + 0.35, r + 0.35, EAVE - 0.2, EAVE + 1.0, 14, false);
      wall.color(BASEC); wall.cyl(bu, wa, r + 0.3, r + 0.3, -1.5, BASE, 14, false);
      roof.color(SLATE); roof.cyl(bu, wa, r + 0.55, 0.0, EAVE + 1.0, EAVE + 1.0 + cone, 14, false);
      roof.color(TRIM); roof.cyl(bu, wa, 0.12, 0.05, EAVE + 1.0 + cone - 0.3, EAVE + 2.6 + cone, 4, false);
      // windows around the turret (facing outward)
      for (let k = -2; k <= 2; k++) {
        const ang = Math.atan2(bu, wa) * 0 + k * 0.55 + (wa > 10 ? 0 : (bu < 0 ? -Math.PI / 2 : Math.PI / 2));
        const ox = bu + Math.sin(ang) * (r + 0.16), ow = wa + Math.cos(ang) * (r + 0.16);
        const tx = Math.cos(ang), tw = -Math.sin(ang);
        const P = (du, v) => [ox + tx * du, v, ow + tw * du];
        const rect = (v0, v1, rg) => det.quad(P(-0.75, v0), P(0.75, v0), P(0.75, v1), P(-0.75, v1), [[rg[0], rg[1]], [rg[2], rg[1]], [rg[2], rg[3]], [rg[0], rg[3]]]);
        rect(2.8, 6.4, R.rarch); rect(8.0, 11.4, R.rwin);
      }
    }

    // ---------- bell cupola on the ridge: brick base with stone corners, open belfry, dark copper dome, lantern
    {
      const bu = 0, wa = 6.0, yb = ye + RISE - 0.8;
      wall.color(CUPB); wall.box(bu - 1.9, bu + 1.9, yb - 3, yb + 2.6, wa - 1.9, wa + 1.9);
      wall.color(TRIM); wall.box(bu - 2.1, bu + 2.1, yb + 2.6, yb + 3.0, wa - 2.1, wa + 2.1);
      for (const [du, dw] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) wall.box(bu + du * 1.55 - 0.35, bu + du * 1.55 + 0.35, yb + 3.0, yb + 5.2, wa + dw * 1.55 - 0.35, wa + dw * 1.55 + 0.35);
      wall.color(0x2a2a2c); wall.box(bu - 1.2, bu + 1.2, yb + 3.0, yb + 5.2, wa - 1.2, wa + 1.2);
      wall.color(TRIM); wall.box(bu - 2.0, bu + 2.0, yb + 5.2, yb + 5.6, wa - 2.0, wa + 2.0);
      roof.color(DOME); roof.cyl(bu, wa, 1.85, 1.6, yb + 5.6, yb + 6.6, 12, false); roof.cyl(bu, wa, 1.6, 0.5, yb + 6.6, yb + 8.0, 12, false);
      roof.cyl(bu, wa, 0.5, 0.45, yb + 8.0, yb + 9.0, 8, false); roof.cyl(bu, wa, 0.55, 0.0, yb + 9.0, yb + 10.2, 8, false);
    }

    const wallMat = makeLit({ map: ashlarTex(THREE), vcol: true, gradient: { bottom: 0xe2dccd, top: 0xffffff, y: [pad, pad + 12] } });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true });
    const detMat = makeLit({ map: atlasTex(THREE), vcol: true, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x3a2a14 });
    const meshes = [new THREE.Mesh(wall.geo(), wallMat), new THREE.Mesh(roof.geo(), roofMat), new THREE.Mesh(det.geo(), detMat)];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    return { tris: wall.count() + roof.count() + det.count(), calls: 3 };
  },
};
