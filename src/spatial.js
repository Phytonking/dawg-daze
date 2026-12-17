// Uniform grids over building walls, footprints, roads and named places. No per-query allocation.
export class Spatial {
  constructor(world, colliders) {
    this.world = world;
    this.C = 16; // cell size (m)
    this.walls = new Map(); // cell -> [segment index]
    this.seg = Array.from(colliders); // [x0,z0,x1,z1,top,bi] * n (plain array: O(1) appends)
    const C = this.C;
    for (let s = 0; s < colliders.length / 6; s++) {
      const o = s * 6, x0 = colliders[o], z0 = colliders[o + 1], x1 = colliders[o + 2], z1 = colliders[o + 3];
      const minx = Math.floor(Math.min(x0, x1) / C), maxx = Math.floor(Math.max(x0, x1) / C);
      const minz = Math.floor(Math.min(z0, z1) / C), maxz = Math.floor(Math.max(z0, z1) / C);
      for (let i = minx; i <= maxx; i++) for (let j = minz; j <= maxz; j++) { const k = i * 100003 + j; let a = this.walls.get(k); if (!a) this.walls.set(k, a = []); a.push(s); }
    }
    // building footprint grid (by bbox)
    this.bcell = new Map();
    world.buildings.forEach((b, bi) => {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < b.r.length; k += 2) { const x = b.r[k] / 10, z = b.r[k + 1] / 10; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      b.bb = [x0, z0, x1, z1]; b.cx = (x0 + x1) / 2; b.cz = (z0 + z1) / 2;
      if (b.hidden) return;
      for (let i = Math.floor(x0 / 32); i <= Math.floor(x1 / 32); i++) for (let j = Math.floor(z0 / 32); j <= Math.floor(z1 / 32); j++) { const k = i * 100003 + j; let a = this.bcell.get(k); if (!a) this.bcell.set(k, a = []); a.push(bi); }
    });
    // extra colliders from landmarks: circles [x,z,r] and boxes
    this.circles = []; this.ccell = new Map();
    // roads grid for "is this on a path" checks
    this.rcell = new Map();
    world.roads.forEach((r, ri) => {
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const x0 = r.p[i] / 10, z0 = r.p[i + 1] / 10, x1 = r.p[i + 2] / 10, z1 = r.p[i + 3] / 10;
        for (let a = Math.floor(Math.min(x0, x1) / 32); a <= Math.floor(Math.max(x0, x1) / 32); a++) for (let b = Math.floor(Math.min(z0, z1) / 32); b <= Math.floor(Math.max(z0, z1) / 32); b++) {
          const k = a * 100003 + b; let arr = this.rcell.get(k); if (!arr) this.rcell.set(k, arr = []); arr.push(ri, i);
        }
      }
    });
    // named places: smallest containing area
    this.places = world.named.map((n) => { const r = n.r.map((v) => v / 10); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); z0 = Math.min(z0, r[k + 1]); z1 = Math.max(z1, r[k + 1]); } return { n: n.n, r, a: n.a, bb: [x0, z0, x1, z1], k: n.k }; }).sort((a, b) => a.a - b.a);
  }
  static pip(x, z, r, scale = 1) {
    let c = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i] * scale, zi = r[i + 1] * scale, xj = r[j] * scale, zj = r[j + 1] * scale;
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
    }
    return c;
  }
  /** index of the building whose footprint contains (x,z), or -1 */
  buildingAt(x, z) {
    const a = this.bcell.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)); if (!a) return -1;
    for (const bi of a) { const b = this.world.buildings[bi]; if (x < b.bb[0] || x > b.bb[2] || z < b.bb[1] || z > b.bb[3]) continue; if (Spatial.pip(x, z, b.r, 0.1)) return bi; }
    return -1;
  }
  /** highest roof (y + h) of the buildings whose footprint contains (x,z), or -Infinity */
  topAt(x, z) {
    const a = this.bcell.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)); let t = -Infinity; if (!a) return t;
    for (const bi of a) { const b = this.world.buildings[bi]; if (x < b.bb[0] || x > b.bb[2] || z < b.bb[1] || z > b.bb[3]) continue; if (b.y + b.h > t && Spatial.pip(x, z, b.r, 0.1)) t = b.y + b.h; }
    return t;
  }
  /** nearest building within maxD of (x,z): {bi, d} */
  nearestBuilding(x, z, maxD = 10) {
    let best = -1, bd = maxD;
    const C = this.C;
    for (let i = Math.floor((x - maxD) / C); i <= Math.floor((x + maxD) / C); i++) for (let j = Math.floor((z - maxD) / C); j <= Math.floor((z + maxD) / C); j++) {
      const a = this.walls.get(i * 100003 + j); if (!a) continue;
      for (const s of a) { const d = this.segDist(s, x, z); if (d < bd) { bd = d; best = this.seg[s * 6 + 5]; } }
    }
    return best < 0 ? null : { bi: best, d: bd };
  }
  segDist(s, x, z) {
    const o = s * 6, x0 = this.seg[o], z0 = this.seg[o + 1], x1 = this.seg[o + 2], z1 = this.seg[o + 3];
    const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2));
    return Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
  }
  /** Push a circle (x,z,r) at height y out of walls. Returns adjusted [x,z]. */
  collide(pos, r, y) {
    const C = this.C;
    for (let iter = 0; iter < 2; iter++) {
      const x = pos.x, z = pos.z;
      for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) {
        const a = this.walls.get(i * 100003 + j); if (!a) continue;
        for (const s of a) {
          const o = s * 6; if (y > this.seg[o + 4] - 0.2) continue;
          const x0 = this.seg[o], z0 = this.seg[o + 1], x1 = this.seg[o + 2], z1 = this.seg[o + 3];
          const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1e-9;
          const t = Math.max(0, Math.min(1, ((pos.x - x0) * dx + (pos.z - z0) * dz) / L2));
          const px = x0 + dx * t, pz = z0 + dz * t; let ex = pos.x - px, ez = pos.z - pz; const d = Math.hypot(ex, ez);
          if (d < r) {
            if (d < 1e-6) { ex = dz; ez = -dx; }
            const k = (r - d) / (Math.hypot(ex, ez) || 1); pos.x += ex * k; pos.z += ez * k;
          }
        }
      }
      for (let i = Math.floor((pos.x - r - 16) / C); i <= Math.floor((pos.x + r + 16) / C); i++) for (let j = Math.floor((pos.z - r - 16) / C); j <= Math.floor((pos.z + r + 16) / C); j++) {
        const a = this.ccell.get(i * 100003 + j); if (!a) continue;
        for (const c of a) {
          const cx = this.circles[c], cz = this.circles[c + 1], cr = this.circles[c + 2] + r, top = this.circles[c + 3];
          if (y > top) continue;
          const ex = pos.x - cx, ez = pos.z - cz, d = Math.hypot(ex, ez);
          if (d < cr && d > 1e-6) { pos.x = cx + ex / d * cr; pos.z = cz + ez / d * cr; }
        }
      }
    }
    // inside a footprint (e.g. spawned or teleported in): pop out to the nearest wall
    const bi = this.buildingAt(pos.x, pos.z);
    if (bi >= 0 && y < this.world.buildings[bi].y + this.world.buildings[bi].h - 0.5 && !this.world.buildings[bi].walkIn) {
      const nb = this.nearestBuilding(pos.x, pos.z, 60);
      if (nb) {
        // step outward along the vector from building centre
        const b = this.world.buildings[bi]; const ex = pos.x - b.cx, ez = pos.z - b.cz, d = Math.hypot(ex, ez) || 1;
        pos.x += ex / d * (nb.d + r + 0.05); pos.z += ez / d * (nb.d + r + 0.05);
      }
    }
  }
  addCircle(x, z, r, top = 1e9) {
    const c = this.circles.length; this.circles.push(x, z, r, top);
    const k = Math.floor(x / this.C) * 100003 + Math.floor(z / this.C); let a = this.ccell.get(k); if (!a) this.ccell.set(k, a = []); a.push(c);
  }
  addBox(x0, z0, x1, z1, top = 1e9) {
    // as four wall segments
    const add = (a, b, c, d) => {
      const s = this.seg.length / 6; this.seg.push(a, b, c, d, top, -1);
      const C = this.C;
      for (let i = Math.floor(Math.min(a, c) / C); i <= Math.floor(Math.max(a, c) / C); i++) for (let j = Math.floor(Math.min(b, d) / C); j <= Math.floor(Math.max(b, d) / C); j++) { const k = i * 100003 + j; let arr = this.walls.get(k); if (!arr) this.walls.set(k, arr = []); arr.push(s); }
    };
    add(x0, z0, x1, z0); add(x1, z0, x1, z1); add(x1, z1, x0, z1); add(x0, z1, x0, z0);
  }
  addSegments(list, top = 1e9) { for (let i = 0; i < list.length; i += 4) this.addSegRaw(list[i], list[i + 1], list[i + 2], list[i + 3], top); }
  addSegRaw(a, b, c, d, top) {
    const s = this.seg.length / 6; this.seg.push(a, b, c, d, top, -1);
    const C = this.C;
    for (let i = Math.floor(Math.min(a, c) / C); i <= Math.floor(Math.max(a, c) / C); i++) for (let j = Math.floor(Math.min(b, d) / C); j <= Math.floor(Math.max(b, d) / C); j++) { const k = i * 100003 + j; let arr = this.walls.get(k); if (!arr) this.walls.set(k, arr = []); arr.push(s); }
  }
  /** distance to the nearest road/path centreline within 12 m, and its kind */
  nearRoad(x, z) {
    const a = this.rcell.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)); let bd = 1e9, bk = null, bw = 0;
    if (!a) return { d: bd, k: null, w: 0 };
    for (let i = 0; i < a.length; i += 2) {
      const r = this.world.roads[a[i]], o = a[i + 1];
      const x0 = r.p[o] / 10, z0 = r.p[o + 1] / 10, x1 = r.p[o + 2] / 10, z1 = r.p[o + 3] / 10;
      const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2));
      const d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t) - r.w / 2;
      if (d < bd) { bd = d; bk = r.k; bw = r.w; }
    }
    return { d: bd, k: bk, w: bw };
  }
  placeAt(x, z) {
    for (const p of this.places) { if (x < p.bb[0] || x > p.bb[2] || z < p.bb[1] || z > p.bb[3]) continue; if (Spatial.pip(x, z, p.r)) return p; }
    return null;
  }
}
