// Meany Hall: roof profile measured from the USGS 3DEP lidar (data/cache/lidar/grids.npz, 0.5 m) and matched to photos.
// Lidar, heights above the hall's pad (Red Square level):
//   north block (x -98..-45, z 10..56): brick walls to 14.3 m; a blue-grey metal mansard band runs round all four sides,
//     rising ~45 deg from the wall head to a ridge 17.1 m high ~3.5 m in, then dropping back to a flat roof (14.4 m);
//   fly tower (x -90..-52, z 56.5..75.6): plain brick box, roof 24.7 m with a ~0.9 m parapet;
//   south block (z 77..97) flat at ~13.9 m, east piece (x -52..-33, z 64..76) at 12.2 m;
//   the OSM outline's west strip (x -107..-98.5, z 18..55) is a terrace ~1.2 m below the plaza, not a 15 m wall.
// Photos: Commons "Meany Hall seen across UW Red Square.jpg" (from the NE: east face of the north block with its mansard
// and a row of glazed gabled dormers, fly tower rising behind, a recessed fin entrance in the east face and one in the
// north face), Commons "Meany Hall, University of Washington.jpg" (dormer rows wrapping the mansard corners).
// Inferred: dormer counts / spacing, entrance bay widths.
const ID = 'w26447608';
const NEAR = (p, x, z) => Math.abs(p[0] - x) < 0.6 && Math.abs(p[1] - z) < 0.6;
const WALL = 14.3, RIDGE = 17.1, DEPTH = 3.5, FLY = 25.3;
// north block outline for the mansard (lidar wall lines; same winding as the OSM rings)
const NORTH = [[-45.0, 55.6], [-98.5, 55.5], [-98.5, 18.4], [-87.5, 18.4], [-87.4, 9.6], [-46.2, 9.8]];
const TERRACE = [[-106.9, 55.4], [-106.6, 29.8], [-100.5, 29.8], [-100.4, 18.4], [-98.5, 18.4], [-98.5, 55.5]];

export default {
  name: 'Meany Hall',
  replaces: [],
  prep(world) {
    const b = world.buildings.find((q) => q.id === ID); if (!b) { console.error('meany prep: building ' + ID + ' missing'); return; }
    const ring = []; for (let i = 0; i < b.r.length; i += 2) ring.push([b.r[i] / 10, b.r[i + 1] / 10]);
    // west wall at its lidar line (the strip beyond it is the low terrace drawn in build), NE corner notch at x -46.2
    const swap = (from, to) => {
      // a world rebuild that moves these OSM vertices makes the fix a no-op: fail loudly (check.mjs fails on console errors)
      const miss = () => console.error(`meany prep: outline vertices near ${from[0]} not found; re-measure the wall fix`);
      const i = ring.findIndex((p) => NEAR(p, ...from[0])); if (i < 0) return miss();
      for (let k = 1; k < from.length; k++) if (!NEAR(ring[(i + k) % ring.length], ...from[k])) return miss();
      const out = []; for (let k = 0; k < ring.length; k++) { const d = (k - i + ring.length) % ring.length; if (d === 0) out.push(...to); else if (d >= from.length) out.push(ring[k]); }
      ring.splice(0, ring.length, ...out);
    };
    swap([[-106.9, 55.4], [-106.6, 29.8], [-100.5, 29.8], [-100.4, 18.4]], [[-98.5, 55.5], [-98.5, 18.4]]);
    swap([[-47.3, 9.8], [-47.3, 15.5], [-48.6, 15.5], [-48.6, 16.7]], [[-46.2, 9.8], [-46.2, 16.8]]);
    b.r = ring.flatMap((p) => [Math.round(p[0] * 10), Math.round(p[1] * 10)]);
    b.h = WALL;
    // the fly tower as a roof level of the outline (facade shader, same brick, stands on the 14.3 m roof)
    world.buildings.push({ id: ID + ':fly', c: b.c, h: FLY, y: b.y, y0: b.y0, pid: ID, g: 1, sb: ID, mh: WALL, lr: 'f',
      r: [[-52.2, 75.6], [-90.2, 75.6], [-90.2, 56.5], [-52.2, 56.5]].flatMap((p) => [Math.round(p[0] * 10), Math.round(p[1] * 10)]) });
  },
  build(ctx) {
    const { THREE, group, makeLit, building } = ctx;
    const b = building(ID); if (!b) return {};
    const pad = b.y, top = pad + b.h;
    const tri = [], col = [];
    const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    const quad = (a, bb, c, d, h) => { const k = C(h); for (const p of [a, bb, c, a, c, d]) { tri.push(...p); col.push(...k); } };
    const tri3 = (a, bb, c, h) => { const k = C(h); for (const p of [a, bb, c]) { tri.push(...p); col.push(...k); } };
    const BRICK = 0x9c5a42, BRICKD = 0x8f5038, ROOF = 0x4c535e, RIDGEC = 0x6d747c, GLASS = 0x9cc4c0, FIN = 0xc9c3b6, DARK = 0x2a2e33, CONC = 0x9a968e;

    // 1. mansard band round the north block: slope from the wall head up to a ridge DEPTH in, vertical back face down
    //    to the flat roof. Inset ring = intersection of the edges' offset lines.
    const n = NORTH.length, inw = [], ins = [];
    for (let i = 0; i < n; i++) { const p = NORTH[i], q = NORTH[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); inw.push([-(q[1] - p[1]) / L, (q[0] - p[0]) / L]); }
    for (let i = 0; i < n; i++) {
      const j = (i - 1 + n) % n, p = NORTH[i], a = inw[j], c = inw[i];
      // solve p + a*D + s*tj = p + c*D + r*ti with tj/ti the edge directions; for these near-orthogonal corners the
      // bisector form is exact enough: offset along (a + c) / (1 + a.c)
      const k = DEPTH / (1 + a[0] * c[0] + a[1] * c[1]);
      ins.push([p[0] + (a[0] + c[0]) * k, p[1] + (a[1] + c[1]) * k]);
    }
    const yW = top - 0.05, yR = pad + RIDGE, yF = top + 0.05;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, o0 = NORTH[i], o1 = NORTH[j], i0 = ins[i], i1 = ins[j];
      quad([o0[0], yW, o0[1]], [o1[0], yW, o1[1]], [i1[0], yR, i1[1]], [i0[0], yR, i0[1]], ROOF);
      quad([i0[0], yR, i0[1]], [i1[0], yR, i1[1]], [i1[0], yF, i1[1]], [i0[0], yF, i0[1]], 0x5a6068);
      // thin pale ridge cap
      quad([i0[0], yR + 0.12, i0[1]], [i1[0], yR + 0.12, i1[1]], [i1[0], yR - 0.05, i1[1]], [i0[0], yR - 0.05, i0[1]], RIDGEC);
    }
    // glazed gabled dormers on the slope (photos: rows of them on the east and north faces, wrapping the corners)
    const slopeY = (d) => yW + (yR - yW) * d / DEPTH;
    const dormer = (ei, s) => {
      const p = NORTH[ei], q = NORTH[(ei + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const t = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], m = inw[ei];
      const P = (u, d, y) => [p[0] + t[0] * u + m[0] * d, y, p[1] + t[1] * u + m[1] * d];
      const w = 1.1, a = 0.7, yb = slopeY(a), ye = yb + 0.9, yp = ye + 0.75;
      const de = DEPTH * (ye - yW) / (yR - yW), dp = Math.min(DEPTH, DEPTH * (yp - yW) / (yR - yW));
      quad(P(s - w, a, yb), P(s + w, a, yb), P(s + w, a, ye), P(s - w, a, ye), GLASS);          // glass front
      tri3(P(s - w, a, ye), P(s + w, a, ye), P(s, a, yp), GLASS);                               // glass gable
      quad(P(s - w - 0.1, a - 0.1, ye - 0.05), P(s, a - 0.1, yp + 0.05), P(s, dp, yp + 0.05), P(s - w - 0.1, de, ye - 0.05), ROOF);
      quad(P(s, a - 0.1, yp + 0.05), P(s + w + 0.1, a - 0.1, ye - 0.05), P(s + w + 0.1, de, ye - 0.05), P(s, dp, yp + 0.05), ROOF);
      tri3(P(s - w, a, yb), P(s - w, a, ye), P(s - w, de, ye), ROOF);
      tri3(P(s + w, a, yb), P(s + w, de, ye), P(s + w, a, ye), ROOF);
    };
    const row = (ei, u0, u1, step = 4.2) => { for (let s = u0; s <= u1 + 1e-6; s += step) dormer(ei, s); };
    row(5, 5, 42);        // east face (z 10 -> 55), the long dormer row seen from Red Square
    row(4, 22, 37);       // north face, the eastern half (wrapping the NE corner)
    row(1, 14, 33);       // west face (runs south -> north), the northern half
    // 2. recessed entrance bays: dark glass back wall, vertical concrete fins, brick soffit (east face + north face)
    const bay = (o, t, m, w) => { // o: start on the wall line, t: along the wall, m: outward normal, w: width
      const P = (u, d, y) => [o[0] + t[0] * u + m[0] * d, y, o[1] + t[1] * u + m[1] * d];
      const box = (u0, u1, d0, d1, y0, y1, h) => {
        const c = [P(u0, d0, 0), P(u1, d0, 0), P(u1, d1, 0), P(u0, d1, 0)].map((v) => [v[0], v[2]]);
        for (let k = 0; k < 4; k++) { const A = c[k], B = c[(k + 1) % 4]; quad([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], h); }
        quad([c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]], h);
      };
      box(0, w, 0, 0.1, pad, pad + 9, DARK);
      for (let u = 0.8; u < w; u += 2.2) box(u - 0.25, u + 0.25, 0, 3.2, pad, pad + 9, FIN);
      box(-0.4, w + 0.4, 0, 3.4, pad + 9, pad + 10.4, BRICKD);
    };
    bay([-62, 9.75], [-1, 0], [0, -1], 13);                 // north face, x -62 -> -75
    bay([-45.6, 27], [0.026, 1], [1, -0.026], 10);          // east face, z 27 -> 37
    // 3. the low terrace on the west (plaza level minus ~1.2 m) that the OSM outline had as full-height building
    {
      const yT = pad - 1.2, y0 = b.y0 - 0.5, m = TERRACE.length;
      for (let i = 0; i < m; i++) { const A = TERRACE[i], B = TERRACE[(i + 1) % m]; quad([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], yT, B[1]], [A[0], yT, A[1]], BRICK); }
      const T = THREE.ShapeUtils.triangulateShape(TERRACE.map((p) => new THREE.Vector2(p[0], p[1])), []);
      for (const f of T) tri3(...f.map((k) => [TERRACE[k][0], yT, TERRACE[k][1]]), CONC);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, makeLit({ vcol: true, side: THREE.DoubleSide })));
    return {};
  },
};
