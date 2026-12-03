// Street dressing for The Ave (University Way NE, NE 40th -> NE 52nd) and Brooklyn Ave NE by U District Station.
// Three draw calls: parked cars (instanced, per-car paint colour), street trees in grates (instanced), and one
// merged static mesh (ladder crosswalks, tree grates, bus shelters, newspaper boxes).
// Reference (viewed, never shipped): Commons "University Way (The Ave) southbound from NE 45th Street.jpg",
// "Seattle - University Book Store 01.jpg", "Seattle - University Way NE seen from University National Bank building
// 01.jpg", "The Ave on U District Station opening day.jpg"; Mapillary 157398616346841, 2524569771184230,
// 1547840155419780, 492667115485101 (CC BY-SA 4.0). They show: cars parked nose-to-tail along both curbs, an 11 m
// concrete roadway with a double yellow centre line, ladder crosswalks at 45th, ~4 m sidewalks with big street trees
// in grates every ~10-15 m (canopies meeting over the street in 4300-4500 blocks), green acorn lamp posts.
// Bus shelter positions are INFERRED (typical Metro stop spots near corners), not from a photo.

const AVE = /^University Way Northeast$/, BROOK = /^Brooklyn Avenue Northeast$/;

function axisFn(world, re, kinds = /^(secondary|tertiary|residential)$/) {
  const pts = [];
  for (const r of world.roads) {
    if (r.k !== 'road' || !re.test(r.n || '') || !kinds.test(r.hw || '')) continue;
    for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i] / 10, r.p[i + 1] / 10]);
  }
  pts.sort((a, b) => a[1] - b[1]);
  const zs = pts.map((p) => p[1]);
  return (z) => {
    if (!pts.length || z < zs[0] || z > zs[zs.length - 1]) return null;
    let lo = 0, hi = pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (zs[m] <= z) lo = m; else hi = m; }
    const a = pts[lo], b = pts[hi], t = (z - a[1]) / ((b[1] - a[1]) || 1);
    return a[0] + (b[0] - a[0]) * t;
  };
}

export default {
  name: 'The Ave street dressing',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, world, ground, spatial, rng } = ctx;
    const R = rng(4517);
    const aveX = axisFn(world, AVE), brkX = axisFn(world, BROOK);
    // cross streets meeting the Ave (z of their centrelines, half width incl. corner radius)
    const AVE_X = [[78, 9], [9, 8], [-17, 8], [-88, 7], [-253, 8], [-415, 8], [-578, 10], [-779, 8], [-979, 10], [-1148, 7]];
    const BRK_X = [[-17, 8], [-88, 7], [-253, 8], [-415, 8], [-578, 10], [-779, 8], [-979, 10]];
    const nearCross = (list, z, pad) => list.some(([cz, hw]) => Math.abs(z - cz) < hw + pad);

    // ------------------------------------------------------------ static merged mesh (vertex colours)
    const P = [], N = [], C = [];
    const col = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
    const quadUp = (x0, z0, x1, z1, y, c) => { // flat rectangle facing up
      const cc = col(c);
      const v = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x, ground(x, z) + y, z]);
      for (const i of [0, 2, 1, 0, 3, 2]) { P.push(...v[i]); N.push(0, 1, 0); C.push(...cc); }
    };
    // oriented box: centre (x,z), base y0..y1, half sizes hu (along t) hw (across), dir t=(tx,tz)
    const box = (x, z, y0, y1, hu, hw, tx, tz, c, skipBottom = true) => {
      const cc = col(c), nx = -tz, nz = tx, g = ground(x, z);
      const corner = (su, sw, y) => [x + tx * hu * su + nx * hw * sw, g + y, z + tz * hu * su + nz * hw * sw];
      const faces = [
        [[-1, -1], [1, -1], [1, 1], [-1, 1]],
      ];
      const tri = (a, b, c2) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c2[0] - a[0], vy = c2[1] - a[1], vz = c2[2] - a[2];
        let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; const l = Math.hypot(fx, fy, fz) || 1;
        P.push(...a, ...b, ...c2); for (let i = 0; i < 3; i++) { N.push(fx / l, fy / l, fz / l); C.push(...cc); }
      };
      const q = (a, b, c2, d) => { tri(a, b, c2); tri(a, c2, d); };
      const b0 = corner(-1, -1, y0), b1 = corner(1, -1, y0), b2 = corner(1, 1, y0), b3 = corner(-1, 1, y0);
      const t0 = corner(-1, -1, y1), t1 = corner(1, -1, y1), t2 = corner(1, 1, y1), t3 = corner(-1, 1, y1);
      q(t0, t3, t2, t1); // top
      q(b0, b1, t1, t0); q(b1, b2, t2, t1); q(b2, b3, t3, t2); q(b3, b0, t0, t3);
      if (!skipBottom) q(b0, b3, b2, b1);
      void faces;
    };

    // concrete roadway (the Ave is pale Portland-cement concrete, not asphalt) with a double yellow centre line
    const CONC = 0x9c9a94, YEL = 0xd8b23a;
    for (let z = 74; z > -1146; z -= 3) {
      const z2 = z - 3, a1 = aveX(z), a2 = aveX(z2); if (a1 == null || a2 == null) continue;
      for (let u = -5.5; u < 5.4; u += 2.75) {
        const c = [[a1 + u, z], [a1 + u + 2.75, z], [a2 + u + 2.75, z2], [a2 + u, z2]].map(([x, zz]) => [x, ground(x, zz) + 0.06, zz]);
        const cc = col(CONC);
        for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...c[i]); N.push(0, 1, 0); C.push(...cc); }
      }
      if (nearCross(AVE_X, z - 1.5, 1)) continue;
      for (const o of [-0.17, 0.05]) {
        const c = [[a1 + o, z], [a1 + o + 0.12, z], [a2 + o + 0.12, z2], [a2 + o, z2]].map(([x, zz]) => [x, ground(x, zz) + 0.085, zz]);
        const cc = col(YEL);
        for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...c[i]); N.push(0, 1, 0); C.push(...cc); }
      }
    }
    // ladder crosswalks at Ave intersections (bars parallel to traffic)
    const ROADW = 11, STRIPE = 0xe9e6dc;
    for (const [cz, hw] of AVE_X) {
      if (cz < -1000) continue;
      const ax = aveX(cz); if (ax == null) continue;
      for (const side of [-1, 1]) { // north / south leg across the Ave
        const zc = cz + side * (hw + 2.2);
        for (let u = -ROADW / 2 + 0.4; u < ROADW / 2 - 0.3; u += 1.2) quadUp(ax + u, zc - 1.5, ax + u + 0.55, zc + 1.5, 0.09, STRIPE);
      }
      for (const side of [-1, 1]) { // legs across the cross street, just outside the Ave
        const xc = ax + side * (ROADW / 2 + 2.0);
        for (let v = -hw + 1.2; v < hw - 1.0; v += 1.2) quadUp(xc - 1.5, cz + v, xc + 1.5, cz + v + 0.55, 0.09, STRIPE);
      }
    }
    // the same at the Brooklyn / station corners (43rd, 45th, 47th)
    for (const [cz, hw] of BRK_X) {
      if (cz > -400 || cz < -800) continue;
      const bx = brkX(cz); if (bx == null) continue;
      for (const side of [-1, 1]) { const zc = cz + side * (hw + 2.0); for (let u = -4.2; u < 4.0; u += 1.2) quadUp(bx + u, zc - 1.5, bx + u + 0.55, zc + 1.5, 0.05, STRIPE); }
    }

    // ------------------------------------------------------------ street trees along both Ave sidewalks
    const existing = [];
    for (let i = 0; i < world.trees.length; i += 4) { const x = world.trees[i] / 10, z = world.trees[i + 1] / 10; if (x > -320 && x < -210 && z < 90 && z > -1200) existing.push([x, z]); }
    const lamps = [];
    for (let i = 0; i < world.props.length; i += 3) { const x = world.props[i + 1] / 10, z = world.props[i + 2] / 10; if (x > -320 && x < -210 && z < 90 && z > -1200) lamps.push([x, z]); }
    const clearOf = (list, x, z, d) => list.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 > d * d);
    const trees = [];
    for (const side of [-1, 1]) {
      for (let z = 60; z > -1140; z -= 11 + R() * 4) {
        if (nearCross(AVE_X, z, 6)) continue;
        const ax = aveX(z); if (ax == null) continue;
        const x = ax + side * 6.3;
        if (spatial.buildingAt(x, z) >= 0 || spatial.nearestBuilding(x, z, 1.2)) continue;
        if (!clearOf(existing, x, z, 7) || !clearOf(lamps, x, z, 2.2) || !clearOf(trees, x, z, 9)) continue;
        if (R() < 0.12) continue; // the odd missing tree / driveway
        trees.push([x, z]);
        quadUp(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0.04, 0x2e2f30); // iron grate
        if (spatial.addCircle) spatial.addCircle(x, z, 0.35);
      }
    }

    // ------------------------------------------------------------ bus shelters (inferred positions) + newspaper boxes
    const shelter = (x, z, face) => { // face: +1 = opens toward +x (east), -1 = toward -x
      const tx = 0, tz = 1, g0 = 0;
      box(x, z, 2.45, 2.6, 2.1, 0.85, tx, tz, 0x2d3a34);                        // roof
      box(x - face * 0.75, z, g0, 2.45, 2.0, 0.04, tx, tz, 0x9fb4b8);           // back glass (pale tint)
      box(x - face * 0.75, z - 2.0, g0, 2.45, 0.05, 0.05, tx, tz, 0x2d3a34);    // posts
      box(x - face * 0.75, z + 2.0, g0, 2.45, 0.05, 0.05, tx, tz, 0x2d3a34);
      box(x + face * 0.6, z - 2.0, g0, 2.45, 0.05, 0.05, tx, tz, 0x2d3a34);
      box(x + face * 0.6, z + 2.0, g0, 2.45, 0.05, 0.05, tx, tz, 0x2d3a34);
      box(x - face * 0.45, z, 0.42, 0.48, 1.4, 0.2, tx, tz, 0x5a5e60);          // bench
      box(x + face * 0.7, z - 2.6, 0, 2.9, 0.04, 0.04, tx, tz, 0x3a3e40);       // stop pole
      box(x + face * 0.7, z - 2.6, 2.5, 2.9, 0.02, 0.22, 1, 0, 0x2f6a8a);       // stop flag
      if (spatial.addSegments) spatial.addSegments([x - face * 0.75, z - 2, x - face * 0.75, z + 2], 2.5);
    };
    const STOPS = [[-415, -1, 1], [-578, 1, -1], [-779, -1, 1], [-979, 1, -1], [-253, 1, 1]]; // [cross z, side (+1 east), +1 north of corner]
    for (const [cz, side, ns] of STOPS) {
      const z = cz - ns * 16, ax = aveX(z); if (ax == null) continue;
      const x = ax + side * 7.4;
      if (spatial.buildingAt(x, z) >= 0 || spatial.nearestBuilding(x, z, 1.0)) continue;
      shelter(x, z, -side);
    }
    const NEWS = [0x2a5aa0, 0xc0302a, 0xe8e4da, 0x2f7a4a, 0xd8b02a, 0x3a3a40];
    for (const [cz, hw] of AVE_X) {
      if (cz < -1000 || cz > 60) continue;
      const ax = aveX(cz); if (ax == null) continue;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        if (R() < 0.45) continue;
        const n = 2 + Math.floor(R() * 3), z0 = cz + sz * (hw + 4.5), x0 = ax + sx * 6.4;
        for (let i = 0; i < n; i++) {
          const z = z0 + sz * i * 0.62, x = x0;
          if (spatial.buildingAt(x, z) >= 0) continue;
          box(x, z, 0, 1.0, 0.27, 0.22, 0, 1, NEWS[Math.floor(R() * NEWS.length)]);
          box(x, z, 1.0, 1.08, 0.29, 0.24, 0, 1, 0x26282a);
        }
        if (spatial.addCircle) spatial.addCircle(x0, z0 + sz * (n - 1) * 0.31, 0.3 + n * 0.3);
      }
    }

    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    sg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    sg.computeBoundingSphere();
    const staticMesh = new THREE.Mesh(sg, makeLit({ vcol: true }));
    staticMesh.matrixAutoUpdate = false; staticMesh.name = 'aveStatic';
    group.add(staticMesh);

    // ------------------------------------------------------------ geometry builders for the instanced parts
    const vgeo = (parts) => { // parts: [geometry, colourHex]
      const pos = [], nrm = [], cl = [];
      for (const [g0, c] of parts) {
        const g = g0.index ? g0.toNonIndexed() : g0; const cc = col(c);
        pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
        for (let i = 0; i < g.attributes.position.count; i++) cl.push(...cc);
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      out.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
      out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
      out.computeBoundingSphere();
      return out;
    };
    // car: long axis along +z. Body takes the instance paint colour (white vertex colour x instanceColor);
    // glass/tyres are dark so the tint barely shows on them.
    // frustum with rectangular sections, no bottom face: (bottom half-sizes bx,bz at y0) -> (top tx,tz at y1), offset oz
    const prism = (bx, bz, tx, tz, y0, y1, oz = 0) => {
      const B = [[-bx, y0, -bz], [bx, y0, -bz], [bx, y0, bz], [-bx, y0, bz]], T = [[-tx, y1, -tz], [tx, y1, -tz], [tx, y1, tz], [-tx, y1, tz]];
      const pos = [], nrm = [];
      const tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
        for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2] + oz); nrm.push(...n); } };
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(B[i], T[j], B[j]); tri(B[i], T[i], T[j]); }
      tri(T[0], T[3], T[2]); tri(T[0], T[2], T[1]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); return g;
    };
    const carGeo = vgeo([
      [prism(0.88, 2.15, 0.86, 2.1, 0.45, 1.08), 0xffffff],          // painted body
      [prism(0.8, 1.15, 0.66, 0.8, 1.08, 1.56, -0.15), 0x2a3038],    // glasshouse
      [prism(0.92, 1.7, 0.92, 1.7, 0.0, 0.45), 0x1c1c1e],            // tyres + sills, one dark slab
    ]);
    const PAINT = [0xf0f0ee, 0xf0f0ee, 0x1e2024, 0x1e2024, 0x8c9096, 0x8c9096, 0xb8bcc0, 0x3a4a6a, 0x8a1c1c, 0x2e3a2e, 0x6a6a70, 0xc8b48a, 0x2a4a8a];
    const cars = [];
    const park = (axis, list, off, z0, z1, spacing, skipCross) => {
      for (const side of [-1, 1]) {
        for (let z = z0; z > z1; z -= spacing + R() * 1.6) {
          if (nearCross(list, z, skipCross)) continue;
          if (R() < 0.22) continue; // open spots
          const ax = axis(z), ax2 = axis(z - 1); if (ax == null || ax2 == null) continue;
          const x = ax + side * off;
          if (STOPS.some(([cz, s, ns]) => s === side && Math.abs(z - (cz - ns * 16)) < 9 && axis === aveX)) continue;
          if (trees.some(([tx, tz]) => Math.abs(tx - x) < 1.2 && Math.abs(tz - z) < 2.5)) continue;
          const yaw = Math.atan2(ax - ax2, 1) + (side > 0 ? Math.PI : 0) + (R() - 0.5) * 0.03;
          cars.push([x + (R() - 0.5) * 0.15, z, yaw]);
        }
      }
    };
    park(aveX, AVE_X, 4.25, 70, -1140, 6.1, 4);
    park(brkX, BRK_X, 3.35, -100, -980, 6.3, 5);
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    const carMesh = new THREE.InstancedMesh(carGeo, makeLit({ vcol: true }), cars.length);
    cars.forEach(([x, z, yaw], i) => {
      dummy.position.set(x, ground(x, z), z); dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      carMesh.setMatrixAt(i, dummy.matrix);
      carMesh.setColorAt(i, tint.setHex(PAINT[Math.floor(R() * PAINT.length)]));
      if (spatial.addSegments) {
        const c = Math.cos(yaw), s = Math.sin(yaw), hw = 0.9, hl = 2.15; // local +z rotated by yaw -> (sin, cos)
        const pts = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([u, w]) => [x + u * c + w * s, z - u * s + w * c]);
        const seg = []; for (let k = 0; k < 4; k++) seg.push(...pts[k], ...pts[(k + 1) % 4]);
        spatial.addSegments(seg, 1.5);
      }
    });
    carMesh.instanceMatrix.needsUpdate = true; if (carMesh.instanceColor) carMesh.instanceColor.needsUpdate = true;
    carMesh.computeBoundingSphere(); carMesh.name = 'aveCars';
    group.add(carMesh);

    // street tree: trunk + three leaf masses, crown lifted above signs/awnings (~4.5 m clear)
    const blob = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 0).scale(1, 0.8, 1).translate(x, y, z);
    const treeGeo = vgeo([
      [new THREE.CylinderGeometry(0.13, 0.2, 5.2, 5, 1, true).translate(0, 2.6, 0), 0x5a4a3c],
      [new THREE.CylinderGeometry(0.07, 0.1, 2.2, 4, 1, true).rotateZ(0.6).translate(0.6, 5.2, 0), 0x5a4a3c],
      [blob(2.4, 0, 6.6, 0), 0x5c8a3c],
      [blob(2.0, 1.4, 5.9, 0.6), 0x6a9846],
      [blob(1.9, -1.2, 6.1, -0.7), 0x527e36],
    ]);
    const treeMesh = new THREE.InstancedMesh(treeGeo, makeLit({ vcol: true, wind: true }), Math.max(1, trees.length));
    trees.forEach(([x, z], i) => {
      const s = 0.85 + R() * 0.35;
      dummy.position.set(x, ground(x, z) - 0.05, z); dummy.rotation.set(0, R() * 6.28, 0); dummy.scale.set(s, 0.9 + R() * 0.25, s); dummy.updateMatrix();
      treeMesh.setMatrixAt(i, dummy.matrix);
      treeMesh.setColorAt(i, tint.setRGB(0.88 + R() * 0.18, 0.9 + R() * 0.15, 0.82 + R() * 0.14));
    });
    treeMesh.count = trees.length;
    treeMesh.instanceMatrix.needsUpdate = true; if (treeMesh.instanceColor) treeMesh.instanceColor.needsUpdate = true;
    treeMesh.computeBoundingSphere(); treeMesh.name = 'aveTrees';
    // Hand the positions to the shared tree system so Ave trees match every other tree's (card) style.
    (world.extraTrees ||= []).push(...trees.map(([x, z]) => [x, z, 11]));

    const tris = P.length / 9 + cars.length * carGeo.attributes.position.count / 3 + trees.length * treeGeo.attributes.position.count / 3;
    console.info(`[avestreet] cars ${cars.length}, trees ${trees.length}, tris ${Math.round(tris)}, calls 3`);
    return { tris, calls: 3 };
  },
};
