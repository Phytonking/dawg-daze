// Red Square (Central Plaza): brick paving with granite bands, Barnett Newman's Broken Obelisk, the brick
// ventilation towers ("campanile"), low concrete seat walls, and the concrete pier colonnade on Kane Hall's face.
// Photos used: Commons "Red Square Towers (4048072572)", "Red Square Monoliths - panoramio",
// "Barnett Newman, Broken Obelisk ... 20060328", "Red Square, University of Washington panorama", "UW Kane Hall 01".
// Positions: Broken Obelisk and the towers from OSM (node 2677761043, ways 445398675/445398677).
import { Kit, brickTex, ashlarTex, atlasTex, R } from './suzzallo.js';

const BRICK_SQ = 0x84503f, GRANITE = 0x8f8a84, CORTEN = 0x7a4430, CONC = 0xb7b2a8, TOWER = 0xa65d44;

function pip(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
  }
  return c;
}

export default {
  name: 'Red Square',
  replaces: ['w445398675', 'w445398677'],
  build(ctx) {
    const { THREE, group, makeLit, ground, spatial, building } = ctx;
    // contact AO onto the paving (the paving hides the terrain-level strips); no-op stub if the module is built standalone
    const ao = ctx.ao || { addPlaza() {}, addRing() {}, addBox() {}, addBlob() {} };
    const pave = Kit(THREE), stone = Kit(THREE), brick = Kit(THREE), det = Kit(THREE);
    stone.uvs = 1 / 2.4; brick.uvs = 1 / 1.2;
    const LIFT = 0.1;

    // ---------- paving: the plaza between Odegaard, Kane, Suzzallo, Gerberding and Meany (traced from OSM footprints)
    const poly = [[-50, -14], [-31.9, -16.5], [-28, -28.5], [-28, -47], [-6, -47], [-1.4, -40.9], [40.9, -19.1], [47.5, -27], [58, -26], [64, -21],
      [77.4, -11.6], [65.9, 53.3], [66.7, 60.3], [40.3, 68.7], [33.8, 67.5], [-12, 60.7], [-18.9, 60.6], [-21, 64], [-43, 64], [-43, 11], [-50, 11]];
    ao.addPlaza(poly, LIFT);
    const G = 2;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const nx = Math.ceil((x1 - x0) / G), nz = Math.ceil((z1 - z0) / G);
    const hgt = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) hgt[j * (nx + 1) + i] = ground(x0 + i * G, z0 + j * G) + LIFT;
    const H = (i, j) => hgt[j * (nx + 1) + i];
    const s = 1 / 1.6;
    pave.frame(0, 0, 0, 1, 0);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cx = x0 + (i + 0.5) * G, cz = z0 + (j + 0.5) * G;
      if (!pip(cx, cz, poly)) continue;
      const xa = x0 + i * G, xb = xa + G, za = z0 + j * G, zb = za + G;
      pave.color(BRICK_SQ); // tint per cell via colour scale below
      const a = [xa, H(i, j), za], b = [xa, H(i, j + 1), zb], c = [xb, H(i + 1, j + 1), zb], d = [xb, H(i + 1, j), za];
      const uv = (p) => [p[0] * s, p[2] * s];
      // CCW seen from above: a(xa,za) -> b(xa,zb) -> c(xb,zb) -> d(xb,za)
      pave.tri(a, b, c, uv(a), uv(b), uv(c)); pave.tri(a, c, d, uv(a), uv(c), uv(d));
    }
    // granite bands: a grid aligned with Suzzallo's facade, every ~18 m, plus the diagonal toward the obelisk
    const t = [0.1745, -0.9847], n = [0.9847, 0.1745];
    const band = (ox, oz, dx, dz, len, w) => {
      for (let d = 0; d < len; d += 2) {
        const ax = ox + dx * d, az = oz + dz * d, bx = ox + dx * Math.min(len, d + 2), bz = oz + dz * Math.min(len, d + 2);
        const mx = (ax + bx) / 2, mz = (az + bz) / 2; if (!pip(mx, mz, poly)) continue;
        const px = -dz * w / 2, pz = dx * w / 2;
        const p0 = [ax - px, ground(ax - px, az - pz) + LIFT + 0.03, az - pz], p1 = [ax + px, ground(ax + px, az + pz) + LIFT + 0.03, az + pz];
        const p2 = [bx + px, ground(bx + px, bz + pz) + LIFT + 0.03, bz + pz], p3 = [bx - px, ground(bx - px, bz - pz) + LIFT + 0.03, bz - pz];
        // ensure upward facing
        const cr = (p1[0] - p0[0]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[0] - p0[0]);
        stone.color(GRANITE);
        if (cr < 0) { stone.tri(p0, p1, p2); stone.tri(p0, p2, p3); } else { stone.tri(p0, p2, p1); stone.tri(p0, p3, p2); }
      }
    };
    stone.frame(0, 0, 0, 1, 0);
    const c0 = [12, 10];
    for (let k = -5; k <= 3; k++) { const o = k * 18; band(c0[0] + n[0] * o - t[0] * 100, c0[1] + n[1] * o - t[1] * 100, t[0], t[1], 200, 0.7); }
    for (let k = -4; k <= 4; k++) { const o = k * 18; band(c0[0] + t[0] * o - n[0] * 100, c0[1] + t[1] * o - n[1] * 100, n[0], n[1], 200, 0.7); }

    // ---------- seat walls / low concrete planters (inferred positions from the photos)
    const seat = (cx, cz, L, W, ang) => {
      const y = ground(cx, cz) + LIFT;
      stone.frame(cx, y, cz, Math.cos(ang), Math.sin(ang)); stone.color(CONC);
      stone.box(-L / 2, L / 2, -0.4, 0.42, -W / 2, W / 2);
      stone.color(0x9c978e); stone.box(-L / 2 + 0.15, L / 2 - 0.15, 0.42, 0.5, -W / 2 + 0.15, W / 2 - 0.15, { skip: 'k' });
      // collision: low, the player can't walk through but it doesn't block the camera
      const c = Math.cos(ang), sn = Math.sin(ang), P = (u, w) => [cx + c * u - sn * w, cz + sn * u + c * w];
      const q = [P(-L / 2, -W / 2), P(L / 2, -W / 2), P(L / 2, W / 2), P(-L / 2, W / 2)];
      const seg = []; for (let i = 0; i < 4; i++) seg.push(...q[i], ...q[(i + 1) % 4]);
      spatial.addSegments(seg, y + 0.5);
      ao.addBox(cx, cz, L, W, ang, { w: 0.9, s: 0.85 });
    };
    const fa = Math.atan2(t[1], t[0]);
    seat(18, 26, 9, 2.6, fa + Math.PI / 2); seat(30, 40, 8, 2.6, fa + Math.PI / 2); seat(-4, 30, 9, 2.6, fa + Math.PI / 2); seat(2, 8, 7, 2.4, fa);

    // ---------- Broken Obelisk (corten steel, 26 ft): pyramid, inverted obelisk balanced on its apex
    {
      const ox = 44.7, oz = -4.4, gy = ground(ox, oz) + LIFT;
      stone.frame(ox, gy, oz, Math.cos(0.6), Math.sin(0.6));
      stone.color(0xa7a197); stone.box(-4.2, 4.2, -0.5, 0.35, -4.2, 4.2);
      stone.color(0x8d877d); stone.box(-4.25, 4.25, 0.35, 0.42, -4.25, 4.25, { skip: 'k' });
      const y0 = 0.42;
      const det2 = stone;
      det2.color(CORTEN);
      det2.frustum(0, 0, 1.6, 1.6, 0, 0, y0, y0 + 2.25, false); // pyramid
      det2.color(0x6c3a28);
      det2.frustum(0, 0, 0, 0, 0.5, 0.5, y0 + 2.25, y0 + 3.0, false); // inverted pyramidion
      det2.frustum(0, 0, 0.5, 0.5, 0.56, 0.56, y0 + 3.0, y0 + 7.1, false); // shaft
      // broken top: jagged cap
      det2.color(0x5e3324);
      det2.tri([-0.56, y0 + 7.1, 0.56], [0.56, y0 + 7.1, 0.56], [0.2, y0 + 7.6, 0.0]);
      det2.tri([0.56, y0 + 7.1, 0.56], [0.56, y0 + 7.1, -0.56], [0.2, y0 + 7.6, 0.0]);
      det2.tri([0.56, y0 + 7.1, -0.56], [-0.56, y0 + 7.1, -0.56], [0.2, y0 + 7.6, 0.0]);
      det2.tri([-0.56, y0 + 7.1, -0.56], [-0.56, y0 + 7.1, 0.56], [0.2, y0 + 7.6, 0.0]);
      spatial.addCircle(ox, oz, 1.9);
      ao.addBox(ox, oz, 8.5, 8.5, 0.6, { w: 1.3, s: 0.9 }); // plinth on the brick
      ao.addBox(ox, oz, 3.2, 3.2, 0.6, { y: gy + 0.42, w: 0.9, s: 0.8 }); // pyramid on the plinth
    }

    // ---------- brick ventilation towers (the "campanile"), stepped slabs with a deep slot
    {
      const A = building('w445398675'), B = building('w445398677');
      const gy = Math.min(ground(-16, -21.4), ground(-10.7, -19)) + LIFT;
      // both footprints are ~axis-aligned rectangles
      const bb = (b, fb) => { if (!b) return fb; let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9; for (const [x, z] of b.ring) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); c0 = Math.min(c0, z); c1 = Math.max(c1, z); } return [a0, a1, c0, c1]; };
      const a = bb(A, [-18.5, -13.8, -23, -19.8]), b = bb(B, [-13.1, -8.3, -21.1, -17.5]);
      brick.frame(0, 0, 0, 1, 0); stone.frame(0, 0, 0, 1, 0); det.frame(0, 0, 0, 1, 0);
      const slab = (x0, x1, z0, z1, h) => {
        brick.color(TOWER); brick.box(x0, x1, gy - 1, gy + h, z0, z1);
        stone.color(0xcfc6b4); stone.box(x0 - 0.05, x1 + 0.05, gy + h, gy + h + 0.25, z0 - 0.05, z1 + 0.05);
      };
      // west tower: two slabs, the front one lower
      slab(a[0], a[1], a[2] + 1.2, a[3], 36.5);
      slab(a[0] + 0.4, a[1] - 0.4, a[2], a[2] + 1.25, 33.0);
      // east tower: tallest, with a set-back upper slab
      slab(b[0], b[1], b[2], b[3], 39.5);
      slab(b[0] + 1.0, b[1], b[2] + 0.6, b[3] - 0.6, 42.0);
      // purple banners on the Red Square (south) faces
      det.color(0xffffff);
      det.card(a[0] + 0.9, a[1] - 0.9, gy + 6, gy + 20, a[3] + 0.05, R.banner);
      det.card(b[0] + 0.8, b[1] - 0.8, gy + 6, gy + 22, b[3] + 0.05, R.banner);
    }

    // ---------- Kane Hall: the concrete pier colonnade facing Red Square
    {
      const K = building('w26447597');
      const p0 = [-1.4, -40.9], p1 = [40.9, -19.1];
      const top = (K ? K.y : 2.1) + (K ? K.h : 12.6);
      const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      stone.frame(p0[0], 0, p0[1], p1[0] - p0[0], p1[1] - p0[1]);
      const n0 = Math.round(L / 3.6);
      for (let i = 0; i <= n0; i++) {
        const u = 0.5 + (L - 1) * i / n0;
        const g = ground(p0[0] + (p1[0] - p0[0]) * u / L, p0[1] + (p1[1] - p0[1]) * u / L);
        stone.color(CONC); stone.box(u - 0.4, u + 0.4, g - 0.5, top + 0.2, 0, 1.6, { skip: 'k' });
        const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), ca = Math.cos(ang), sa = Math.sin(ang);
        ao.addBox(p0[0] + ca * u - sa * 0.8, p0[1] + sa * u + ca * 0.8, 0.8, 1.6, ang, { w: 0.8, s: 0.8 });
      }
      stone.color(0xc4bfb5); stone.box(0, L, top - 1.2, top + 0.4, 0, 1.75, { skip: 'k' });
    }

    // ---------- meshes
    // paving vertex colours: a little value noise per vertex so the plaza doesn't read as one flat sheet
    const pg = pave.geo();
    { const col = pg.attributes.color, pos = pg.attributes.position; for (let i = 0; i < col.count; i++) { const k = 0.9 + 0.16 * ctx.hash2(Math.floor(pos.getX(i) / 6) * 7, Math.floor(pos.getZ(i) / 6) * 13); col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k); } }
    // merge paving into the brick mesh? different texture scale: paving gets its own material; towers share it.
    const paveMat = makeLit({ map: brickTex(THREE), vcol: true });
    const towerG = brick.geo();
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const detMat = makeLit({ map: atlasTex(THREE), vcol: true, alphaTest: 0.5, side: THREE.DoubleSide });
    // paving + towers in one draw (same brick texture; towers use metre uvs at 1/1.2, paving 1/1.6)
    const merged = mergeColored(THREE, [pg, towerG]);
    const meshes = [new THREE.Mesh(merged, paveMat), new THREE.Mesh(stone.geo(), stoneMat)];
    // the obelisk + banners use the detail atlas: obelisk faces sample the stone swatch, so give them uvs there
    const dg = det.geo();
    meshes.push(new THREE.Mesh(dg, detMat));
    meshes.forEach((m) => { m.matrixAutoUpdate = false; group.add(m); });
    return { tris: pave.count() + brick.count() + stone.count() + det.count(), calls: 3 };
  },
};

function mergeColored(THREE, list) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'uv']) {
    const size = list[0].attributes[name].itemSize; let n = 0; for (const g of list) n += g.attributes[name].array.length;
    const arr = new Float32Array(n); let o = 0; for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere();
  return out;
}
