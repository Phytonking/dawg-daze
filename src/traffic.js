// Moving traffic on the main roads: cars and King County Metro buses (yellow/green) driving the real road network,
// keeping right, chaining from one road segment to a connected one, stopping for the player. Two draw calls.
import * as THREE from 'three';
import { makeLit, rng } from './shared.js';

// cyclist: bike frame + wheels (dark) and a rider (instance colour = jersey)
function bikeGeo() {
  const P = [[new THREE.BoxGeometry(0.08, 0.7, 0.7).translate(0, 0.35, 0.55), [0.12, 0.12, 0.13]], [new THREE.BoxGeometry(0.08, 0.7, 0.7).translate(0, 0.35, -0.55), [0.12, 0.12, 0.13]],
    [new THREE.BoxGeometry(0.1, 0.1, 1.1).translate(0, 0.75, 0), [0.25, 0.25, 0.27]], [new THREE.BoxGeometry(0.44, 0.62, 0.34).translate(0, 1.35, -0.05), [1, 1, 1]], [new THREE.BoxGeometry(0.36, 0.3, 0.12).translate(0, 1.4, -0.27), [1, 1, 1]],
    [new THREE.BoxGeometry(0.22, 0.24, 0.24).translate(0, 1.8, 0.15), [0.85, 0.65, 0.5]], [new THREE.BoxGeometry(0.26, 0.12, 0.3).translate(0, 1.95, 0.12), [0.15, 0.15, 0.17]],
    [new THREE.BoxGeometry(0.3, 0.5, 0.16).translate(0, 0.95, 0.1), [0.15, 0.17, 0.22]]].map(([g, c]) => [g.toNonIndexed(), c]);
  const pos = [], nrm = [], col = []; P.forEach(([g, c]) => { pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); for (let k = 0; k < g.attributes.position.count; k++) col.push(...c); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return out;
}

function carGeo(len, wid, hgt, cabin) {
  const parts = [new THREE.BoxGeometry(wid, hgt * 0.55, len).translate(0, hgt * 0.42, 0), new THREE.BoxGeometry(wid * 0.9, hgt * 0.45, len * cabin).translate(0, hgt * 0.92, -len * 0.05)].map((g) => g.toNonIndexed());
  const pos = [], nrm = [], col = [];
  // tail lights (bright red, read at night) on the rear face
  const tl = [-1, 1].map((sx) => new THREE.BoxGeometry(wid * 0.22, hgt * 0.14, 0.06).translate(sx * wid * 0.34, hgt * 0.55, -len / 2 - 0.02).toNonIndexed());
  parts.push(...tl);
  parts.forEach((g, i) => { pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); for (let k = 0; k < g.attributes.position.count; k++) col.push(...(i >= 2 ? [3.2, 0.25, 0.2] : i && cabin < 0.9 ? [0.5, 0.56, 0.62] : [1, 1, 1])); });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// King County Metro bus: body + dark window band + pale roof, vertex-coloured (instance colour tints the body).
// Shared with the live buses (src/transit.js).
export function makeBusGeo() {
  const parts = [[new THREE.BoxGeometry(2.55, 3.0, 12).translate(0, 1.8, 0), [1, 1, 1]], [new THREE.BoxGeometry(2.6, 1.0, 11.4).translate(0, 2.3, 0.2), [0.12, 0.13, 0.15]], [new THREE.BoxGeometry(2.5, 0.12, 11.8).translate(0, 3.34, 0), [1.6, 1.6, 1.6]], [new THREE.BoxGeometry(2.3, 0.9, 0.06).translate(0, 2.3, -6.02), [0.12, 0.13, 0.15]], [new THREE.BoxGeometry(0.3, 0.4, 0.06).translate(-1.0, 1.1, -6.02), [3, 0.3, 0.2]], [new THREE.BoxGeometry(0.3, 0.4, 0.06).translate(1.0, 1.1, -6.02), [3, 0.3, 0.2]]].map(([g, c]) => [g.toNonIndexed(), c]);
  const pos = [], nrm = [], col = []; parts.forEach(([g, c]) => { pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); for (let k = 0; k < g.attributes.position.count; k++) col.push(...c); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return out;
}

// Far-crowd walkers (src/walkers.js) bucketed on a 12 m grid once per frame, so every vehicle can ask "is anyone
// standing in front of me?" by looking at <= 4 cells instead of scanning hundreds of walkers.
export class WalkerGrid {
  constructor() { this.cells = new Map(); this.used = []; }
  update(W) {
    for (const a of this.used) a.length = 0; this.used.length = 0;
    if (!W) return;
    for (const w of W) {
      const k = Math.floor(w.x / 12) * 100003 + Math.floor(w.z / 12);
      let a = this.cells.get(k); if (!a) this.cells.set(k, a = []);
      if (!a.length) this.used.push(a); a.push(w);
    }
  }
  /** any walker within r (<= 6 m) of (x, z) */
  any(x, z, r) {
    for (let gx = Math.floor((x - r) / 12); gx <= Math.floor((x + r) / 12); gx++) for (let gz = Math.floor((z - r) / 12); gz <= Math.floor((z + r) / 12); gz++) {
      const a = this.cells.get(gx * 100003 + gz); if (!a) continue;
      for (const w of a) if (Math.abs(w.x - x) < r && Math.abs(w.z - z) < r && Math.hypot(w.x - x, w.z - z) < r) return true;
    }
    return false;
  }
}

export function buildTraffic(scene, world, groundAt, count = 70, opts = {}) {
  const MAJOR = /^(primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential)$/;
  const segs = [];
  for (const r of world.roads) {
    if (opts.trail ? r.k !== 'trail' : (r.k !== 'road' || !MAJOR.test(r.hw || ''))) continue;
    const pts = []; for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i] / 10, r.p[i + 1] / 10]);
    let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); acc.push(L); }
    if (L < 15) continue;
    segs.push({ pts, acc, L, w: r.w, major: opts.trail ? true : /primary|secondary|tertiary/.test(r.hw), name: r.n });
  }
  // endpoint index for chaining
  const key = (p) => Math.round(p[0]) + ',' + Math.round(p[1]);
  const byEnd = new Map();
  segs.forEach((s, i) => { for (const [end, dir] of [[s.pts[0], 1], [s.pts.at(-1), -1]]) { const k = key(end); if (!byEnd.has(k)) byEnd.set(k, []); byEnd.get(k).push([i, dir]); } });
  const majors = segs.map((s, i) => i).filter((i) => segs[i].major);
  const r = rng(77);
  const JERSEY = [0xd8342c, 0x2a6ad8, 0xf0c020, 0x4b2e83, 0x2aa060, 0xf07020, 0xe8e8e6];
  const PAINT = [0xe8e8e6, 0x1c1d20, 0x8a8e94, 0x3a4a66, 0x7a1e22, 0x2f4a3a, 0xc9c3b6, 0x4a4e54, 0xd0d4d8, 0x2a5aa0];
  const agents = [];
  for (let i = 0; i < count; i++) {
    const si = majors[Math.floor(r() * majors.length)];
    agents.push({ si, dir: r() < 0.5 ? 1 : -1, s: r() * segs[si].L, v: 0, vmax: opts.trail ? 4 + r() * 3 : 8 + r() * 4, bus: !opts.trail && i % 9 === 0, paint: opts.trail ? JERSEY[Math.floor(r() * JERSEY.length)] : PAINT[Math.floor(r() * PAINT.length)], x: 0, z: 0, y: 0, yaw: 0 });
  }
  const cars = new THREE.InstancedMesh(opts.trail ? bikeGeo() : carGeo(4.3, 1.8, 1.45, 0.55), makeLit({ vcol: true }), count);
  const busGeo = makeBusGeo();
  const buses = new THREE.InstancedMesh(busGeo, makeLit({ vcol: true }), Math.ceil(count / 9) + 1);
  cars.frustumCulled = buses.frustumCulled = false; cars.name = opts.trail ? 'cyclists' : 'traffic'; buses.name = opts.trail ? 'noBuses' : 'buses';
  scene.add(cars, buses);
  // headlights at night: one additive point per vehicle
  const hlGeo = new THREE.BufferGeometry(); const hlPos = new Float32Array(count * 3); hlGeo.setAttribute('position', new THREE.BufferAttribute(hlPos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,245,220,1)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const hlTex = new THREE.CanvasTexture(c); hlTex.colorSpace = THREE.NoColorSpace;
  const hlMat = new THREE.PointsMaterial({ map: hlTex, size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const hl = new THREE.Points(hlGeo, hlMat); hl.frustumCulled = false; scene.add(hl);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const BUS = [0xe2c43a, 0x2f7a4a];

  function at(seg, s, dir) {
    const ss = dir > 0 ? s : seg.L - s; let i = 0; while (i < seg.acc.length - 2 && seg.acc[i + 1] < ss) i++;
    const a = seg.pts[i], b = seg.pts[i + 1], t = (ss - seg.acc[i]) / Math.max(1e-6, seg.acc[i + 1] - seg.acc[i]);
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (dir < 0) { dx = -dx; dz = -dz; }
    const lane = opts.trail ? 0.8 : seg.w < 13 ? 1.6 : Math.min(seg.w / 4, 3.2); // narrow streets: keep clear of curb-parked cars (~3.4-4.3 m out)
    return { x: a[0] + (b[0] - a[0]) * t - dz * lane, z: a[1] + (b[1] - a[1]) * t + dx * lane, yaw: Math.atan2(dx, dz) };
  }

  function update(dt, player, night, npcs, walkers) {
    let ci = 0, bi = 0;
    const hideBuses = !!opts.hideBuses?.(); // live King County Metro buses (src/transit.js) replace the simulated ones
    for (let ai = 0; ai < agents.length; ai++) {
      const a = agents[ai];
      if (a.bus && hideBuses) { hlPos[ai * 3 + 1] = -1e4; continue; }
      // keep the traffic around the player: recycle vehicles that drift far away onto nearby main roads
      if (Math.hypot(a.x - player.pos.x, a.z - player.pos.z) > 450 || !a.placed) {
        for (let t = 0; t < 30; t++) { const si = majors[Math.floor(r() * majors.length)], sg = segs[si], mid = sg.pts[Math.floor(sg.pts.length / 2)];
          const d = Math.hypot(mid[0] - player.pos.x, mid[1] - player.pos.z); if (d < 380 && (d > 60 || !a.placed) && !agents.some((o) => o !== a && o.si === si)) { a.si = si; a.dir = r() < 0.5 ? 1 : -1; a.s = r() * sg.L; a.v = a.vmax * 0.8; break; } }
        a.placed = true;
      }
      const seg = segs[a.si];
      // stop for the player if they're just ahead in our lane
      const fx = a.x + Math.sin(a.yaw) * (a.bus ? 8 : 5), fz = a.z + Math.cos(a.yaw) * (a.bus ? 8 : 5), rr = a.bus ? 6 : 4;
      let ahead = Math.hypot(player.pos.x - fx, player.pos.z - fz) < rr;
      if (!ahead && npcs) for (const n of npcs) { if (!n.hidden && Math.abs(n.x - fx) < rr && Math.abs(n.z - fz) < rr && Math.hypot(n.x - fx, n.z - fz) < rr) { ahead = true; break; } }
      if (!ahead && walkers) ahead = walkers.any(fx, fz, rr); // far-crowd walkers crossing
      const target = ahead ? 0 : a.vmax * (a.bus ? 0.75 : 1);
      a.v += Math.max(-12 * dt, Math.min(4 * dt, target - a.v));
      a.s += a.v * dt;
      if (a.s >= seg.L) {
        // chain onto a connected road, else respawn on a random main road
        const end = a.dir > 0 ? seg.pts.at(-1) : seg.pts[0];
        const next = (byEnd.get(key(end)) || []).filter(([i]) => i !== a.si);
        if (next.length) { const [ni, nd] = next[Math.floor(r() * next.length)]; a.si = ni; a.dir = nd; a.s = 0; }
        else { a.si = majors[Math.floor(r() * majors.length)]; a.dir = r() < 0.5 ? 1 : -1; a.s = 0; }
      }
      const P = at(segs[a.si], a.s, a.dir);
      a.x = P.x; a.z = P.z; a.yaw = P.yaw; a.y = groundAt(a.x, a.z, a.y + 1);
      q.setFromAxisAngle(up, a.yaw); p.set(a.x, a.y, a.z); m.compose(p, q, sc);
      if (a.bus) { buses.setMatrixAt(bi, m); buses.setColorAt(bi, col.setHex(BUS[bi % 2])); bi++; }
      else { cars.setMatrixAt(ci, m); cars.setColorAt(ci, col.setHex(a.paint)); ci++; }
      const k = ai * 3; hlPos[k] = a.x + Math.sin(a.yaw) * (a.bus ? 6.6 : 3.0); hlPos[k + 1] = a.y + 0.65; hlPos[k + 2] = a.z + Math.cos(a.yaw) * (a.bus ? 6.6 : 3.0);
    }
    cars.count = ci; buses.count = bi;
    cars.instanceMatrix.needsUpdate = buses.instanceMatrix.needsUpdate = true;
    if (cars.instanceColor) cars.instanceColor.needsUpdate = true; if (buses.instanceColor) buses.instanceColor.needsUpdate = true;
    hlGeo.attributes.position.needsUpdate = true; hlMat.opacity = opts.trail ? night * 0.6 : night;
  }
  return { update, agents };
}
