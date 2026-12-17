// University Presbyterian Church (4540 15th Ave NE): roof forms from the USGS 3DEP lidar (0.5 m DSM) + Commons photos
// "Seattle - University Presbyterian Church 01..04.jpg" (orange brick, cast-stone arcade, brick bell tower, copper spire).
// Lidar, heights above the pad: the education wings are flat (NW block 10.2 m, east block 10.8 m), but the sanctuary
// nave (x -156.5..-138.5, z -714.5..-687.5) has a shallow gable: eaves 8.0-8.2 m, ridge 10.3 m along the nave (N-S).
// tools/lidar_levels.py folded the nave into the flat 10.8 m level; prep() cuts it back out and gives it a gabled part.
// The bell tower (x -160..-156, z -711..-706.7) is 19.5 m to its parapet; the spire base reaches 22.6 m (lidar), the
// copper spire above it is inferred from the photos (~9 m).
const ID = 'w52136493';
const NEAR = (p, x, z) => Math.abs(p[0] - x) < 0.6 && Math.abs(p[1] - z) < 0.6;
const NAVE = [[-138.5, -687.5], [-156.5, -687.5], [-156.5, -714.5], [-138.5, -714.5]];
const TOWER = [-160.1, -711.1, -156.0, -706.7], SHAFT = 19.5, SPIRE = 9.5;

export default {
  name: 'University Presbyterian Church',
  replaces: [],
  prep(world) {
    const b = world.buildings.find((q) => q.id === ID), lv = world.buildings.find((q) => q.id === ID + ':l0');
    if (!b) { console.error('upc prep: building ' + ID + ' missing'); return; }
    if (!lv) console.error('upc prep: lidar level ' + ID + ':l0 missing; the nave cut needs re-checking');
    if (lv) {
      // drop the nave lobe from the flat upper level: ... (-135.5,-708) [lobe] (-136.3,-716.8) ... -> straight wall
      const r = []; for (let i = 0; i < lv.r.length; i += 2) r.push([lv.r[i] / 10, lv.r[i + 1] / 10]);
      const a = r.findIndex((p) => NEAR(p, -135.5, -708)), z = r.findIndex((p) => NEAR(p, -136.3, -716.8));
      if (a >= 0 && z > a + 1) { r.splice(a + 1, z - a - 1); lv.r = r.flatMap((p) => [Math.round(p[0] * 10), Math.round(p[1] * 10)]); }
      else console.error('upc prep: nave lobe vertices not found in ' + ID + ':l0; re-measure after the world rebuild');
    }
    // the nave: a level standing on the outline (6.9 m), walls to the 8.0 m eave, shallow gable to the 10.3 m ridge
    world.buildings.push({ id: ID + ':nave', c: b.c, h: 8.0, y: b.y, y0: b.y0, pid: ID, g: 1, sb: ID, mh: b.h,
      lr: 'g', lrh: 2.3, lp: 0.26, la: 90, r: NAVE.flatMap((p) => [Math.round(p[0] * 10), Math.round(p[1] * 10)]) });
  },
  build(ctx) {
    const { THREE, group, makeLit, building, spatial } = ctx;
    const b = building(ID); if (!b) return {};
    const pad = b.y;
    const tri = [], col = [];
    const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    const quad = (a, bb, c, d, h) => { const k = C(h); for (const p of [a, bb, c, a, c, d]) { tri.push(...p); col.push(...k); } };
    const box = (x0, z0, x1, z1, y0, y1, h, topH = h) => {
      quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], h); quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], h);
      quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], h); quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], h);
      quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], topH);
    };
    const BRICK = 0xc0714e, STONE = 0xd8cfbe, LOUVRE = 0x5a3a2e, COPPER = 0x6f9a86;
    const [x0, z0, x1, z1] = TOWER, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = pad + SHAFT;
    box(x0, z0, x1, z1, b.y0 - 0.5, top - 0.6, BRICK);
    box(x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, top - 0.6, top, STONE);                 // cast-stone coping
    box(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, top - 6.4, top - 6.1, STONE);              // belt course below the belfry
    // tall louvred belfry slot with a cast-stone frame, centred on each face
    const slotY0 = pad + 9.5, slotY1 = top - 1.6;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, fx = cx + nx * (hx + 0.02), fz = cz + nz * (hz + 0.02);
      const w = 0.45, tx = Math.abs(nz), tz = Math.abs(nx);
      const r = (a, y, d) => [fx + tx * a + nx * d, y, fz + tz * a + nz * d];
      quad(r(-w - 0.2, slotY0 - 0.2, 0.01), r(w + 0.2, slotY0 - 0.2, 0.01), r(w + 0.2, slotY1 + 0.2, 0.01), r(-w - 0.2, slotY1 + 0.2, 0.01), STONE);
      quad(r(-w, slotY0, 0.03), r(w, slotY0, 0.03), r(w, slotY1, 0.03), r(-w, slotY1, 0.03), LOUVRE);
    }
    // copper spire: low square base then a slender octagonal needle
    box(cx - 1.1, cz - 1.1, cx + 1.1, cz + 1.1, top, top + 1.4, COPPER);
    const N = 8, R = 0.9, yb = top + 1.4, yt = top + SPIRE;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * R, yb, cz + Math.sin(a0) * R], p1 = [cx + Math.cos(a1) * R, yb, cz + Math.sin(a1) * R];
      const k = C(COPPER); for (const p of [p0, [cx, yt, cz], p1]) { tri.push(...p); col.push(...k); }
    }
    box(cx - 0.05, cz - 0.05, cx + 0.05, cz + 0.05, yt - 0.3, yt + 1.2, 0x3a3a36);            // cross post
    box(cx - 0.4, cz - 0.05, cx + 0.4, cz + 0.05, yt + 0.6, yt + 0.7, 0x3a3a36);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, makeLit({ vcol: true, side: THREE.DoubleSide })));
    spatial.addBox(x0, z0, x1, z1, top);
    return {};
  },
};
