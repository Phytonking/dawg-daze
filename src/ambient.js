// Ambient spots for the crowd: bench seats, lawn patches, plaza corners and café queues, plus frisbee discs.
// Everything is precomputed into coarse grids at boot so per-frame NPC code only does small lookups.
import * as THREE from 'three';
import { hash2, makeLit } from './shared.js';
import { ground } from './data.js';

const G = 64; // grid cell (m)
const key = (x, z) => Math.floor(x / G) * 100003 + Math.floor(z / G);
function pip(x, z, r) { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }
function polyArea(r) { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += (r[j] + r[i]) * (r[j + 1] - r[i + 1]); return Math.abs(a / 2); }

export class Ambient {
  constructor(scene, world, spatial, nav, D) {
    this.spatial = spatial; this.nav = nav; this.world = world;
    const add = (grid, item) => { const k = key(item.x, item.z); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(item); };
    // benches: same random yaw as the bench mesh (trees.js buildProps); seat faces local +z
    this.benches = new Map();
    const pr = world.props || [];
    for (let i = 0; i < pr.length; i += 3) if (pr[i] === 'bench') { const x = pr[i + 1] / 10, z = pr[i + 2] / 10; add(this.benches, { x, z, yaw: hash2(x * 10, z * 10) * 6.28, occ: [null, null] }); }
    // lawns (grass areas + named parks/greens) and plazas
    this.lawns = new Map(); this.plazas = new Map();
    const poly = (r, name, grid) => {
      const p = r.map((v) => v / 10), A = polyArea(p); if (A < 250 || A > 80000) return;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]); }
      add(grid, { r: p, bb: [x0, z0, x1, z1], x: (x0 + x1) / 2, z: (z0 + z1) / 2, A, name });
    };
    for (const a of world.areas) if (a.k === 'grass') poly(a.r, null, this.lawns); else if (a.k === 'plaza') poly(a.r, null, this.plazas);
    for (const n of world.named) if (n.k === 'park' || n.k === 'grass' || n.k === 'garden') poly(n.r, n.n, this.lawns); else if (n.k === 'square') poly(n.r, n.n, this.plazas);
    // café queues: line up on the path outside the door, pointing away from the building
    this.cafes = [];
    for (const d of D.eat) {
      if (!d.poi || !d.inside) continue;
      const hx = nav.x[d.node], hz = nav.z[d.node], px = d.poi.x / 10, pz = d.poi.z / 10;
      let dx = hx - px, dz = hz - pz, L = Math.hypot(dx, dz); if (L > 40) continue;
      if (L < 0.5) { dx = 1; dz = 0; L = 1; }
      d.queue = { x: hx, z: hz, dx: dx / L, dz: dz / L, yaw: Math.atan2(-dx, -dz), q: [] };
      this.cafes.push(d);
    }
    // frisbee discs (a handful of tiny meshes)
    const dg = new THREE.CylinderGeometry(0.13, 0.12, 0.03, 10);
    this.discs = [0xf4f1e8, 0xe8c330, 0x7a4fd0].map((c) => { const m = new THREE.Mesh(dg, makeLit({ color: c })); m.visible = false; m.userData.noCast = true; scene.add(m); return m; });
  }
  near(grid, x, z, R, f) {
    const out = [];
    for (let i = Math.floor((x - R) / G); i <= Math.floor((x + R) / G); i++) for (let j = Math.floor((z - R) / G); j <= Math.floor((z + R) / G); j++) {
      const a = grid.get(i * 100003 + j); if (a) for (const it of a) { const d = Math.hypot(it.x - x, it.z - z); if (d < R && (!f || f(it, d))) out.push(it); }
    }
    return out;
  }
  /** a person-sized clear spot: not in a building, not on a tree trunk, not in water */
  clear(x, z, r = 0.8) {
    const S = this.spatial; if (S.buildingAt(x, z) >= 0 || this.world.isWater?.(x, z)) return false;
    const C = S.C;
    for (let i = Math.floor((x - r - 2) / C); i <= Math.floor((x + r + 2) / C); i++) for (let j = Math.floor((z - r - 2) / C); j <= Math.floor((z + r + 2) / C); j++) {
      const a = S.ccell.get(i * 100003 + j); if (!a) continue;
      for (const c of a) if (Math.hypot(S.circles[c] - x, S.circles[c + 1] - z) < S.circles[c + 2] + r) return false;
    }
    return true;
  }
  /** straight walk from (x0,z0) to (x1,z1) stays out of buildings */
  lineClear(x0, z0, x1, z1) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2); for (let k = 1; k <= n; k++) { const t = k / n; if (this.spatial.buildingAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) >= 0) return false; } return true; }
  /** random point on a lawn between rMin and rMax from (x,z), away from paths; returns {x,z,lawn} */
  lawnSpot(x, z, rMin, rMax, rnd, room = 0.9) {
    const L = this.near(this.lawns, x, z, rMax + 60, (l, d) => d > rMin - 40);
    for (let t = 0; t < 8 && L.length; t++) {
      const l = L[Math.floor(rnd() * L.length)];
      for (let u = 0; u < 6; u++) {
        const sx = l.bb[0] + rnd() * (l.bb[2] - l.bb[0]), sz = l.bb[1] + rnd() * (l.bb[3] - l.bb[1]), d = Math.hypot(sx - x, sz - z);
        if (d < rMin || d > rMax || !pip(sx, sz, l.r)) continue;
        if (this.spatial.nearRoad(sx, sz).d < 1.5 || !this.clear(sx, sz, room)) continue;
        return { x: sx, z: sz, lawn: l };
      }
    }
    return null;
  }
  inLawn(l, x, z) { return pip(x, z, l.r) && this.spatial.nearRoad(x, z).d > 1.0 && this.clear(x, z, 0.6); }
  plazaSpot(x, z, rMin, rMax, rnd) {
    const L = this.near(this.plazas, x, z, rMax + 60, (l, d) => d > rMin - 40);
    for (let t = 0; t < 6 && L.length; t++) {
      const l = L[Math.floor(rnd() * L.length)];
      for (let u = 0; u < 6; u++) {
        const sx = l.bb[0] + rnd() * (l.bb[2] - l.bb[0]), sz = l.bb[1] + rnd() * (l.bb[3] - l.bb[1]), d = Math.hypot(sx - x, sz - z);
        if (d < rMin || d > rMax || !pip(sx, sz, l.r) || !this.clear(sx, sz, 1.3)) continue;
        return { x: sx, z: sz, plaza: l };
      }
    }
    return null;
  }
  /** a bench with a free seat; returns {b, k, x, z, yaw} */
  seat(x, z, rMin, rMax, rnd) {
    const B = this.near(this.benches, x, z, rMax, (b, d) => d >= rMin && (!b.occ[0] || !b.occ[1]));
    if (!B.length) return null;
    const b = B[Math.floor(rnd() * B.length)], k = b.occ[0] ? 1 : b.occ[1] ? 0 : rnd() < 0.5 ? 0 : 1;
    const s = k ? 0.45 : -0.45, c = Math.cos(b.yaw), sn = Math.sin(b.yaw), off = -0.02;
    // local (s, 0, off) rotated by yaw about +y
    return { b, k, x: b.x + c * s + sn * off, z: b.z - sn * s + c * off, yaw: b.yaw };
  }
  /** spot k in a café queue */
  queueSpot(Q, k) { return { x: Q.x + Q.dx * (0.6 + k * 0.85), z: Q.z + Q.dz * (0.6 + k * 0.85), yaw: Q.yaw }; }
  cafeNear(x, z, R, rnd) { const C = this.cafes.filter((d) => Math.hypot(d.queue.x - x, d.queue.z - z) < R && d.queue.q.length < 4); return C.length ? C[Math.floor(rnd() * C.length)] : null; }
  /** frisbee disc flight: parabola between two people */
  disc(i, on, x0, z0, x1, z1, t, spin) {
    const m = this.discs[i]; if (!m) return; m.visible = on; if (!on) return;
    const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    m.position.set(x, ground(x, z) + 1.25 + Math.sin(t * Math.PI) * 1.4, z); m.rotation.set(0.12 * Math.sin(spin * 0.5), spin, 0.1);
  }
}
