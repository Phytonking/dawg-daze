// Meany Hall additions on top of the styled extrusion: the tall windowless brick fly tower, blue-grey mansard roofs
// with a row of glazed dormers facing Red Square, and the deep recessed entrance bays with vertical concrete fins.
// Photo viewed: Commons "Meany Hall seen across UW Red Square" (from the NE: fly tower back-left, two mansard wings
// with dormer rows, two recessed fin bays on the plaza face). Inferred: exact fly-tower position/size, bay widths.
export default {
  name: 'Meany Hall',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, building } = ctx;
    const b = building('w26447608'); if (!b) return {};
    const pad = b.y, top = pad + b.h;
    const tri = [], col = [];
    const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    const quad = (a, bb, c, d, h) => { const k = C(h); for (const p of [a, bb, c, a, c, d]) { tri.push(...p); col.push(...k); } };
    const box = (x0, z0, x1, z1, y0, y1, h, topH = h) => {
      quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], h); quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], h);
      quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], h); quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], h);
      quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], topH);
    };
    const BRICK = 0x9c5a42, BRICKD = 0x8f5038, ROOF = 0x4c535e, GLASS = 0x8fb0c8, FIN = 0xc9c3b6, DARK = 0x2a2e33;
    // 1. fly tower over the stage (south-west block)
    box(-100, 22, -74, 52, pad, top + 12, BRICK, 0x8d8a84);
    // 2. mansard roofs: sloped band around the two plaza-side wings, with dormers on the north (Red Square) slope
    const mansard = (x0, z0, x1, z1) => {
      const y0 = top, y1 = top + 3.2, i = 2.6;
      quad([x0, y0, z0], [x1, y0, z0], [x1 - i, y1, z0 + i], [x0 + i, y1, z0 + i], ROOF);
      quad([x1, y0, z1], [x0, y0, z1], [x0 + i, y1, z1 - i], [x1 - i, y1, z1 - i], ROOF);
      quad([x0, y0, z1], [x0, y0, z0], [x0 + i, y1, z0 + i], [x0 + i, y1, z1 - i], ROOF);
      quad([x1, y0, z0], [x1, y0, z1], [x1 - i, y1, z1 - i], [x1 - i, y1, z0 + i], ROOF);
      quad([x0 + i, y1, z0 + i], [x1 - i, y1, z0 + i], [x1 - i, y1, z1 - i], [x0 + i, y1, z1 - i], 0x6d7178);
      // glazed dormers along the north slope
      for (let x = x0 + 4; x < x1 - 4; x += 4.2) {
        box(x - 1.2, z0 + 0.6, x + 1.2, z0 + 2.2, y0 + 0.4, y1 + 0.6, GLASS, ROOF);
        quad([x - 1.25, y1 + 0.6, z0 + 0.55], [x + 1.25, y1 + 0.6, z0 + 0.55], [x, y1 + 1.4, z0 + 1.4], [x, y1 + 1.4, z0 + 1.4], ROOF);
      }
    };
    mansard(-91, 10, -48, 30);
    mansard(-52, 56, -33, 96);
    // 3. recessed entrance bays on the Red Square (north) face: dark glass back wall + vertical concrete fins + soffit
    const bay = (x0, x1, z) => {
      box(x0, z - 0.05, x1, z + 0.05, pad, pad + 9, DARK);           // recessed glass wall (proud of facade by a hair)
      for (let x = x0 + 0.8; x < x1; x += 2.2) box(x - 0.25, z - 3.2, x + 0.25, z, pad, pad + 9, FIN);
      box(x0 - 0.4, z - 3.4, x1 + 0.4, z, pad + 9, pad + 10.4, BRICKD);
    };
    bay(-75, -62, 9.3);
    bay(-46.5, -36, 55.2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, makeLit({ vcol: true, side: THREE.DoubleSide })));
    ctx.spatial.addBox(-100, 22, -74, 52, top + 12);
    return {};
  },
};
