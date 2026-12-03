// Henry Art Gallery: Carl F. Gould's 1927 brick gallery + Gwathmey Siegel's 1997 expansion (sculpture-court deck at
// plaza level, glass "lantern" cubes on pink precast bases, glass pyramid skylights, barrel-vaulted silver standing-seam
// gallery roof) + James Turrell's Skyspace (2003, glass drum with a shallow dome).
// Footprints: OSM building:parts of outline w222830383. Photos viewed: Commons "Henry Art Gallery 01" (Gould block from
// 15th Ave NE: near-windowless brown brick, cream terra-cotta frieze, pilasters, Gothic niches), Commons "Henry Art
// Gallery at the University of Washington" (sculpture court: lanterns on pink precast bases, pyramids, barrel vault,
// Skyspace drum); Mapillary 309814721402231 (2023-07, brick plaza east of the Henry). Inferred: exact Skyspace position,
// Gould parapet height (~14 m above 15th Ave), vault rise.
const C = { brick: 0x9a573c, frieze: 0xd9ccaf, base: 0xc9bea6, pink: 0xd8b4a0, pinkD: 0xb8927e, metal: 0xc9cdd1, deck: 0x9c9890, glass: 0x8fa4ad, frame: 0xb9c0c6, concrete: 0xb7b2a8, dark: 0x2c3236 };

export default {
  name: 'Henry Art Gallery',
  replaces: ['w222830383'],
  dropCollision: true,
  build(ctx) {
    const { THREE, group, makeLit, building, spatial, world, ground } = ctx;
    const part = (id) => building(id);
    const gould = part('w54029687'), vault = part('w491994832'), strip = part('w491994830'), deckP = part('w1117896576'), wing = part('w491994834');
    const lanterns = ['w491994825', 'w491994826', 'w491994827'].map(part).filter(Boolean);
    if (!gould || !deckP) return {};
    const DECK = -4.0, GOULD_TOP = gould.y0 + 14.2, VAULT_SPRING = 2.6, VAULT_TOP = 6.2;

    const tri = [], col = [], uvs = [], tri2 = [], uvs2 = [];
    const V = (x, y, z) => [x, y, z];
    const C3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    const quad = (a, b, c, d, color) => { const k = C3(color); for (const p of [a, b, c, a, c, d]) { tri.push(...p); col.push(...k); uvs.push(0, 0); } };
    // textured (brick facade) quads go to the second mesh with uv = (metres along, metres up)
    const tquad = (a, b, c, d, u0, u1, v0, v1) => { const P = [a, b, c, a, c, d], U = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]; P.forEach((p, i) => { tri2.push(...p); uvs2.push(...U[i]); }); };
    const ccw = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a < 0 ? r.slice().reverse() : r; };
    const walls = (ring, y0, y1, color) => { const r = ccw(ring); for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; quad(V(p[0], y0, p[1]), V(q[0], y1, q[1]).map((v, k) => k === 1 ? y0 : v), V(q[0], y1, q[1]), V(p[0], y1, p[1]), color); } };
    const cap = (ring, y, color) => { const r = ccw(ring); const t = THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(p[0], p[1])), []); const k = C3(color); for (const f of t) for (const i of [f[0], f[2], f[1]]) { tri.push(r[i][0], y, r[i][1]); col.push(...k); uvs.push(0, 0); } };
    const box = (x0, z0, x1, z1, y0, y1, color, top = true) => { walls([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color); if (top) cap([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y1, color); };

    // ---- 1. Gould block: tall brick box, textured facade (frieze, pilasters, niches)
    {
      const r = ccw(gould.ring); const y0 = gould.y0 - 0.5;
      for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.3) continue;
        tquad(V(p[0], y0, p[1]), V(q[0], y0, q[1]), V(q[0], GOULD_TOP, q[1]), V(p[0], GOULD_TOP, p[1]), 0, L, 0, GOULD_TOP - y0);
      }
      cap(gould.ring, GOULD_TOP, 0x8d8a84);
      // parapet coping
      walls(gould.ring.map(([x, z]) => [x, z]), GOULD_TOP, GOULD_TOP + 0.35, C.frieze);
    }
    // ---- 2. Stone strip and vault gallery: pink precast walls, clerestory band, silver barrel roof (N-S axis)
    if (strip) { walls(strip.ring, strip.y0 - 0.5, DECK + 0.9, C.pink); cap(strip.ring, DECK + 0.9, C.deck); }
    if (vault) {
      const xs = vault.ring.map((p) => p[0]), zs = vault.ring.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      walls(vault.ring, vault.y0 - 0.5, VAULT_SPRING - 1.2, C.pink);
      walls(vault.ring, VAULT_SPRING - 1.2, VAULT_SPRING, C.dark); // clerestory glass band
      // barrel roof: semicircular-ish segment across x, running along z
      const seg = 10, cx = (x0 + x1) / 2, R = (x1 - x0) / 2 + 0.3, rise = VAULT_TOP - VAULT_SPRING;
      for (let i = 0; i < seg; i++) {
        const a0 = Math.PI * i / seg, a1 = Math.PI * (i + 1) / seg;
        const p0 = [cx - Math.cos(a0) * R, VAULT_SPRING + Math.sin(a0) * rise], p1 = [cx - Math.cos(a1) * R, VAULT_SPRING + Math.sin(a1) * rise];
        quad(V(p0[0], p0[1], z1 + 0.3), V(p1[0], p1[1], z1 + 0.3), V(p1[0], p1[1], z0 - 0.3), V(p0[0], p0[1], z0 - 0.3), i % 2 ? C.metal : 0xbfc3c8);
        // end caps (gable ends of the vault)
        for (const zz of [z0 - 0.3, z1 + 0.3]) { const k = C3(C.metal); for (const p of [[cx, VAULT_SPRING, zz], [p0[0], p0[1], zz], [p1[0], p1[1], zz]]) { tri.push(...p); col.push(...k); uvs.push(0, 0); } }
      }
      cap(vault.ring, VAULT_SPRING, C.metal);
    }
    // ---- 3. Sculpture-court deck: pink precast walls with dark glass strips, paved top at plaza level
    {
      walls(deckP.ring, deckP.y0 - 0.5, DECK - 2.2, C.pinkD);
      walls(deckP.ring, DECK - 2.2, DECK - 0.6, C.dark);
      walls(deckP.ring, DECK - 0.6, DECK, C.pink);
      cap(deckP.ring, DECK, C.deck);
      // curved planter walls + two glass pyramid skylights on the court
      for (const [px, pz] of [[-156, 0], [-151, 15]]) {
        const s = 1.6, y = DECK; const k = C3(C.glass), kf = C3(C.frame);
        const B = [[px - s, pz - s], [px + s, pz - s], [px + s, pz + s], [px - s, pz + s]];
        for (let i = 0; i < 4; i++) { const p = B[i], q = B[(i + 1) % 4]; for (const v of [[p[0], y, p[1]], [q[0], y, q[1]], [px, y + 2.3, pz]]) { tri.push(...v); col.push(...(i % 2 ? k : kf)); uvs.push(0, 0); } }
        box(px - s - 0.3, pz - s - 0.3, px + s + 0.3, pz + s + 0.3, y, y + 0.35, C.pink);
      }
      box(-162, -16, -152, -14.6, DECK, DECK + 0.6, C.pink); // planter wall
    }
    // ---- 4. Glass lanterns on pink precast bases
    for (const L of lanterns) {
      const xs = L.ring.map((p) => p[0]), zs = L.ring.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      box(x0, z0, x1, z1, DECK, DECK + 1.1, C.pink);
      box(x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1, DECK + 1.1, DECK + 4.3, C.glass);
      box(x0, z0, x1, z1, DECK + 4.3, DECK + 4.55, C.frame);
      for (const fx of [x0 + 0.05, x1 - 0.05]) for (const fz of [z0 + 0.05, z1 - 0.05]) box(fx - 0.06, fz - 0.06, fx + 0.06, fz + 0.06, DECK + 1.1, DECK + 4.3, C.frame);
      spatial.addBox(x0, z0, x1, z1, DECK + 4.5);
    }
    // ---- 5. Lower 15th Ave wing: concrete with a glazed street front and a skillion roof (west edge low)
    if (wing) {
      walls(wing.ring, wing.y0 - 0.5, wing.y0 + 1.0, C.concrete);
      walls(wing.ring, wing.y0 + 1.0, wing.y0 + 4.4, C.dark);
      walls(wing.ring, wing.y0 + 4.4, wing.y0 + 5.0, C.concrete);
      cap(wing.ring, wing.y0 + 5.0, 0x9a9da2);
    }
    // ---- 6. Turrell Skyspace: glass drum with a shallow dome on the court, by the Gould block's north-east corner
    {
      const cx = -154.5, cz = -26.5, R = 3.6, y0 = DECK, y1 = DECK + 3.6, n = 16;
      for (let i = 0; i < n; i++) {
        const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
        const p0 = [cx + Math.cos(a0) * R, cz + Math.sin(a0) * R], p1 = [cx + Math.cos(a1) * R, cz + Math.sin(a1) * R];
        quad(V(p1[0], y0, p1[1]), V(p0[0], y0, p0[1]), V(p0[0], y1, p0[1]), V(p1[0], y1, p1[1]), i % 2 ? C.glass : 0x9fb3bb);
        const k = C3(0xd5d8db); for (const v of [[p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [cx, y1 + 0.9, cz]]) { tri.push(...v); col.push(...k); uvs.push(0, 0); }
      }
      box(cx - R - 0.4, cz - R - 0.4, cx + R + 0.4, cz + R + 0.4, DECK - 0.1, DECK + 0.25, C.pink);
      spatial.addCircle(cx, cz, R + 0.2, y1 + 1);
    }

    // ---- meshes: one vertex-coloured, one brick-textured
    const g1 = new THREE.BufferGeometry();
    g1.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g1.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g1.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g1.computeVertexNormals();
    group.add(new THREE.Mesh(g1, makeLit({ vcol: true, side: THREE.DoubleSide })));
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(tri2, 3));
    g2.setAttribute('uv', new THREE.Float32BufferAttribute(uvs2, 2));
    g2.computeVertexNormals();
    group.add(new THREE.Mesh(g2, makeLit({ map: gouldTexture(THREE, GOULD_TOP - gould.y0 + 0.5), uvScale: [1 / 12, 1 / (GOULD_TOP - gould.y0 + 0.5)], side: THREE.DoubleSide })));

    // ---- collision: Gould and vault are solid; the court deck is walkable at plaza level
    const segs = (ring, top) => { const out = []; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; out.push(p[0], p[1], q[0], q[1]); } spatial.addSegments(out, top); };
    segs(gould.ring, GOULD_TOP);
    if (vault) segs(vault.ring, VAULT_TOP);
    if (wing) segs(wing.ring, wing.y0 + 5);
    world.surfaces = world.surfaces || [];
    // entry plaza: the campus walkway meets the court at deck level (the DEM slopes away west of the Odegaard path,
    // which otherwise left the court as a 3 m ledge). Level slab from where the ground reaches DECK to the court edge.
    { let xe = -136; while (xe < -100 && ground(xe, 1) < DECK - 0.1) xe += 0.5;
      const X0 = -138.6, Z0 = -21, Z1 = 23, top = DECK - 0.02, pos = [], nrm = [];
      const q = (a, b, c, d, n) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); nrm.push(...n); } };
      q([X0, top, Z0], [X0, top, Z1], [xe, top, Z1], [xe, top, Z0], [0, 1, 0]);
      for (const [z, n] of [[Z0, -1], [Z1, 1]]) for (let x = X0; x < xe; x += 2) { const x2 = Math.min(xe, x + 2); q([x, top, z], [x2, top, z], [x2, ground(x2, z) - 0.3, z], [x, ground(x, z) - 0.3, z], [0, 0, n]); }
      const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gp.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      const pm = new THREE.Mesh(gp, makeLit({ color: 0xc9b8a8 })); pm.userData.noCollide = true; group.add(pm);
      world.surfaces.push({ name: 'Henry entry plaza', x0: X0, x1: xe + 0.3, z0: Z0, z1: Z1, y0: DECK, y1: DECK, axis: 'x' }); }
    world.surfaces.push({ seg: [-142, -21, -142, 23], w: 6.5, y0: DECK, y1: DECK, name: 'Henry sculpture court' });
    world.surfaces.push({ seg: [-156.5, 6, -156.5, 13], w: 9, y0: DECK, y1: DECK, name: 'Henry sculpture court' });
    spatial.addSegments([-148.5, -14.5, -148.5, 6], DECK + 6);
    // west stairs: each court bay steps down to street level toward 15th Ave instead of ending in a 6 m drop
    for (const [za, zb] of [[6, 13], [-21, -14.5]]) {
      const xa = -165.4, gEnd = ground(-178, (za + zb) / 2); const nS = Math.max(4, Math.round((DECK - gEnd) / 0.18)), run = 12 / nS;
      const pos = [], nrm = []; const q = (a, b, c, d, nn) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); nrm.push(...nn); } };
      for (let i = 0; i < nS; i++) { const x0 = xa - i * run, x1 = x0 - run, y = DECK - (DECK - gEnd) * (i + 1) / nS, yu = DECK - (DECK - gEnd) * i / nS;
        q([x0, y, za], [x0, y, zb], [x1, y, zb], [x1, y, za], [0, 1, 0]); q([x0, yu, za], [x0, yu, zb], [x0, y, zb], [x0, y, za], [-1, 0, 0]); }
      const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gs.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      const sm = new THREE.Mesh(gs, makeLit({ color: 0xbfb2a4, side: THREE.DoubleSide })); sm.userData.noCollide = true; group.add(sm);
      world.surfaces.push({ name: 'Henry west stairs', x0: xa - 12, x1: xa + 0.2, z0: za, z1: zb, y0: gEnd, y1: DECK, axis: 'x' });
    } // gallery west face between the two court bays: no stepping off the deck
    world.surfaces.push({ seg: [-156.5, -21, -156.5, -14.5], w: 9, y0: DECK, y1: DECK, name: 'Henry sculpture court' });
    return {};
  },
};

// 12 m wide x full-height tile: brown brick, cast-stone base, cream terra-cotta frieze under the parapet, a pilaster
// at each tile edge and a tall Gothic-arched blind niche in the middle (as on the 15th Ave facade).
function gouldTexture(THREE, H) {
  const W = 256, Hp = 320, c = document.createElement('canvas'); c.width = W; c.height = Hp; const g = c.getContext('2d');
  const mY = (m) => Hp - (m / H) * Hp; // metres from bottom -> pixel y
  g.fillStyle = '#9a573c'; g.fillRect(0, 0, W, Hp);
  // brick courses
  for (let y = 0; y < Hp; y += 3) { g.fillStyle = `rgba(0,0,0,${0.05 + ((y / 3) % 2) * 0.04})`; g.fillRect(0, y, W, 1); }
  for (let i = 0; i < 900; i++) { const v = Math.random() < 0.5 ? 'rgba(255,220,190,0.10)' : 'rgba(40,10,0,0.12)'; g.fillStyle = v; g.fillRect(Math.random() * W, Math.random() * Hp, 6, 2); }
  // pilasters at both edges (stand proud: lighter)
  g.fillStyle = 'rgba(255,230,210,0.10)'; g.fillRect(0, 0, 14, Hp); g.fillRect(W - 14, 0, 14, Hp);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(14, 0, 2, Hp); g.fillRect(W - 16, 0, 2, Hp);
  // cast-stone base course
  g.fillStyle = '#c9bea6'; g.fillRect(0, mY(1.1), W, Hp - mY(1.1));
  // terra-cotta frieze band + cornice
  g.fillStyle = '#d9ccaf'; g.fillRect(0, mY(H - 0.6), W, mY(H - 1.9) - mY(H - 0.6));
  g.fillStyle = '#b9ab8e'; for (let x = 4; x < W; x += 12) g.fillRect(x, mY(H - 0.8), 6, mY(H - 1.7) - mY(H - 0.8));
  g.fillStyle = '#e2d6bc'; g.fillRect(0, 0, W, mY(H - 0.6));
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, mY(H - 1.9), W, 2);
  // Gothic-arched blind niche, cast-stone surround
  const nx = W / 2, nw = 34, ny0 = mY(1.4), ny1 = mY(7.5);
  g.fillStyle = '#d0c4a8'; g.beginPath(); g.moveTo(nx - nw / 2 - 5, ny0); g.lineTo(nx - nw / 2 - 5, ny1); g.quadraticCurveTo(nx - nw / 2 - 5, ny1 - 34, nx, ny1 - 48); g.quadraticCurveTo(nx + nw / 2 + 5, ny1 - 34, nx + nw / 2 + 5, ny1); g.lineTo(nx + nw / 2 + 5, ny0); g.fill();
  g.fillStyle = '#5e3526'; g.beginPath(); g.moveTo(nx - nw / 2, ny0); g.lineTo(nx - nw / 2, ny1); g.quadraticCurveTo(nx - nw / 2, ny1 - 28, nx, ny1 - 40); g.quadraticCurveTo(nx + nw / 2, ny1 - 28, nx + nw / 2, ny1); g.lineTo(nx + nw / 2, ny0); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
