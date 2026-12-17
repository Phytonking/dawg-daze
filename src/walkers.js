// Far crowd: hundreds of cheap walkers on the footpath graph beyond the full NPCs (src/npc.js). No needs, goals or
// dialogue: each one strolls edge to edge, choosing the next path at every junction with a bias toward busy
// corridors. They spawn where footfall is high (Red Square, the Quad, Rainier Vista, the HUB, Stevens Way, the Ave),
// thin out at night (the Ave keeps going until ~2am), and hand off to a full NPC with the same persona and look when
// the player gets close; a full NPC walking away past the hand-off ring turns back into a far walker. Rendered as one
// instanced draw of a ~160-triangle humanoid sharing the crowd shader.
import { hash2 } from './shared.js';
import { ground, proj } from './data.js';
import { Crowd, lowHumanGeometry } from './character.js';

const ll = (la, lo) => proj(la, lo);
// footfall hot spots: [x, z, radius m, day weight, night weight]
const HOT = [
  [...ll(47.65605, -122.30965), 85, 3.2, 0.35],  // Red Square
  [...ll(47.65745, -122.30755), 75, 2.6, 0.2],   // the Quad
  [...ll(47.65450, -122.30850), 55, 2.4, 0.2],   // top of Rainier Vista
  [...ll(47.65330, -122.30720), 60, 2.2, 0.2],   // Drumheller Fountain / Rainier Vista
  [...ll(47.65200, -122.30600), 55, 1.4, 0.12],  // lower Rainier Vista
  [...ll(47.65530, -122.30500), 70, 2.6, 0.3],   // the HUB and its lawn
  [...ll(47.65640, -122.30710), 55, 1.8, 0.15],  // Suzzallo / Allen / Kane east
  [...ll(47.65855, -122.30880), 60, 1.6, 0.12],  // Denny Yard
  [...ll(47.65900, -122.31050), 70, 1.4, 0.15],  // Memorial Way / north entrance
  [...ll(47.65650, -122.31150), 60, 1.6, 0.25],  // west campus stairs / George Washington
  [...ll(47.65300, -122.30450), 60, 1.6, 0.15],  // Stevens Way by the Gates and Allen centers
  [...ll(47.65000, -122.30380), 70, 1.7, 0.3],   // UW light-rail station / Husky Stadium
  [...ll(47.65120, -122.30850), 60, 1.2, 0.1],   // Health Sciences entrance
  [...ll(47.66150, -122.31000), 60, 1.0, 0.25],  // north campus dorms
];
// University Way NE ("the Ave"), a corridor: x, z0..z1, half-width, day, night
const [AVE_X, AVE_Z0] = ll(47.6550, -122.31310), [, AVE_Z1] = ll(47.6685, -122.31310);
const AVE = [AVE_X, Math.min(AVE_Z0, AVE_Z1), Math.max(AVE_Z0, AVE_Z1), 28, 2.8, 3.6];
const G = 48; // spawn-cell size (m)

export class FarCrowd {
  /** npcs: the NPCs owner (nav, pool, roadHW, spatial, colorsFor); cap: max walkers drawn */
  constructor(scene, npcs, cap) {
    this.o = npcs; this.nav = npcs.nav; this.cap = cap; this.max = cap;
    this.crowd = new Crowd(lowHumanGeometry(), cap, 0);
    this.crowd.mesh.name = 'farcrowd';
    scene.add(this.crowd.mesh);
    this.W = []; // walkers
    this.n = 0;
    this.px = new Float32Array(cap); this.py = new Float32Array(cap); this.pz = new Float32Array(cap); // debug/audit: positions
    this.rIn = 42; this.rHand = 72; this.rOut = 330;
    this.cells = null; this.ringAt = null; this.night = null; this.wet = null;
    this.r = npcs.r;
    this.stats = { handIn: 0, handOut: 0, recycled: 0, thinned: 0, spawned: 0 };
  }
  /** per-edge weights (day, night) and the spawn-cell index; built on first use (needs game.onCampus) */
  *build(game) {
    const nav = this.nav, sp = this.o.spatial, E = [], cell = new Map();
    // node weight: how busy a junction's surroundings are (walkers prefer busier branches; edges average their ends)
    this.nw = new Float32Array(nav.n); this.nwN = new Float32Array(nav.n);
    for (let i = 0; i < nav.n; i++) { const [d, n] = this.footfall(nav.x[i], nav.z[i], game); this.nw[i] = d; this.nwN[i] = n; if (i % 400 === 399) yield; }
    this.ny = new Float32Array(nav.n).fill(NaN);
    for (let a = 0; a < nav.n; a++) for (let k = nav.off[a], k1 = nav.off[a + 1], j = 0; k < k1; k++) {
      if (++j === 1 && a % 400 === 399) yield;
      const b = nav.adj[k]; if (b <= a) continue;
      const ax = nav.x[a], az = nav.z[a], bx = nav.x[b], bz = nav.z[b], L = Math.hypot(bx - ax, bz - az); if (L < 0.5 || L > 400) continue;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (sp && sp.buildingAt(mx, mz) >= 0) continue; // indoor corridors: nobody to see
      const wd = (this.nw[a] + this.nw[b]) / 2, wn = (this.nwN[a] + this.nwN[b]) / 2;
      if (wd <= 0) continue;
      const e = { a, b, L, wd: wd * L, wn: wn * L };
      // a whole edge is one sample: split long ones by cell so the spawn spreads along it
      const c = Math.floor(mx / G) * 100003 + Math.floor(mz / G);
      let C = cell.get(c); if (!C) cell.set(c, C = { x: (Math.floor(mx / G) + 0.5) * G, z: (Math.floor(mz / G) + 0.5) * G, e: [], wd: 0, wn: 0 });
      C.e.push(e); C.wd += e.wd; C.wn += e.wn; E.push(e);
    }
    this.cells = [...cell.values()];
  }
  footfall(x, z, game) {
    // on campus or in the U District: memoised on a 20 m grid (the polygon test is the slow part of the build)
    const k = Math.floor(x / 20) * 100003 + Math.floor(z / 20), M = this.oc || (this.oc = new Map());
    let campus = M.get(k); if (campus === undefined) M.set(k, campus = game.onCampus ? game.onCampus((Math.floor(x / 20) + 0.5) * 20, (Math.floor(z / 20) + 0.5) * 20) : true);
    let d = campus ? 0.55 : 0.18, n = campus ? 0.05 : 0.04;
    for (const [hx, hz, r, wd, wn] of HOT) { const q = ((x - hx) ** 2 + (z - hz) ** 2) / (r * r); if (q < 4) { const f = Math.exp(-q); d += wd * f; n += wn * f; } }
    const [ax, z0, z1, hw, ad, an] = AVE; const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0, q = ((x - ax) ** 2 + dz * dz) / (hw * hw);
    if (q < 4) { const f = Math.exp(-q); d += ad * f; n += an * f; }
    return [d, n];
  }
  ny0(i) { let y = this.ny[i]; if (y !== y) y = this.ny[i] = ground(this.nav.x[i], this.nav.z[i]); return y; }
  /** cells overlapping the ring around (px, pz) with cumulative weights for the current day/night set */
  ring(px, pz, night) {
    if (this.ringAt && Math.hypot(this.ringAt[0] - px, this.ringAt[1] - pz) < 24 && this.ringAt[2] === night) return this.R;
    const R = { c: [], cum: [], tot: 0 };
    const r0 = this.rIn + 8, r1 = this.rOut - 10;
    for (const C of this.cells) {
      const d = Math.hypot(C.x - px, C.z - pz); if (d < r0 - G * 0.7 || d > r1 + G * 0.7) continue;
      const w = night ? C.wn : C.wd; if (w <= 0) continue;
      R.tot += w; R.c.push(C); R.cum.push(R.tot);
    }
    this.ringAt = [px, pz, night]; this.R = R;
    return R;
  }
  /** a weighted random spot on a busy edge in the ring; anywhere=false keeps it out of the player's view or far off */
  pickSpot(px, pz, night, fx, fz, anywhere) {
    const R = this.ring(px, pz, night); if (!R.tot) return null;
    for (let t = 0; t < 8; t++) {
      let u = this.r() * R.tot, lo = 0, hi = R.cum.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (R.cum[m] < u) lo = m + 1; else hi = m; }
      const C = R.c[lo]; let v = this.r() * (night ? C.wn : C.wd), e = C.e[0];
      for (const q of C.e) { v -= night ? q.wn : q.wd; if (v <= 0) { e = q; break; } }
      const f = this.r(), x = this.nav.x[e.a] + (this.nav.x[e.b] - this.nav.x[e.a]) * f, z = this.nav.z[e.a] + (this.nav.z[e.b] - this.nav.z[e.a]) * f;
      const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
      if (d < this.rIn + 8 || d > this.rOut - 5) continue;
      if (!anywhere && d < this.rOut * 0.72 && (dx * fx + dz * fz) / d > 0.45) continue; // would pop in plain view
      return { e, f, x, z };
    }
    return null;
  }
  /** a nav node within r of (x, z), picked by footfall (busy corridors get the people); -1 before the index is built */
  nodeNear(x, z, r, night, rnd) {
    if (!this.cells) return -1;
    const c = [], cum = []; let tot = 0;
    for (const C of this.cells) { if (Math.abs(C.x - x) > r + G || Math.abs(C.z - z) > r + G) continue; const w = night ? C.wn : C.wd; if (w <= 0) continue; tot += w; c.push(C); cum.push(tot); }
    for (let t = 0; t < 6 && tot > 0; t++) {
      const u = rnd() * tot; let i = 0; while (cum[i] < u) i++;
      const C = c[i]; let v = rnd() * (night ? C.wn : C.wd), e = C.e[0];
      for (const q of C.e) { v -= night ? q.wn : q.wd; if (v <= 0) { e = q; break; } }
      const n = rnd() < 0.5 ? e.a : e.b; if (Math.hypot(this.nav.x[n] - x, this.nav.z[n] - z) <= r) return n;
    }
    return -1;
  }
  persona() {
    const P = this.o.pool;
    for (let t = 0; t < 10; t++) { const p = P[Math.floor(this.r() * P.length)]; if (!p.active) return p; }
    return null;
  }
  add(p, a, b, x, z, yaw) {
    if (this.n >= this.cap) return null;
    const w = { p, a, b, x, z, y: ground(x, z), yaw, phase: this.r() * 6.28, speed: 1.1 + this.r() * 0.45, lane: (this.r() - 0.5) * 1.6, side: this.r() < 0.5 ? -1 : 1, i: this.n, tx: 0, tz: 0 };
    p.active = true; p.far = true;
    this.W.push(w); this.n++;
    this.target(w); this.paint(w);
    return w;
  }
  paint(w) {
    const p = w.p, wet = this.wet;
    this.crowd.setColors(w.i, this.o.colorsFor(p));
    const umb = wet && hash2(p.id, 61) < (p.role === 'tourist' ? 0.7 : p.role === 'professor' || p.role === 'staff' ? 0.4 : 0.08);
    this.crowd.setStyle(w.i, hash2(p.id, 77) < 0.38, hash2(p.id, 31) < 0.16 || (wet && !umb && hash2(p.id, 53) < 0.6), p.role === 'student' && hash2(p.id, 13) < 0.8, umb);
  }
  remove(w, keepPersona) {
    const k = w.i, last = this.W[this.n - 1];
    if (!keepPersona) { w.p.active = false; w.p.x = w.x; w.p.z = w.z; }
    w.p.far = false;
    this.W[k] = last; last.i = k; this.W.pop(); this.n--;
    if (last !== w) this.paint(last);
  }
  /** steer point for the current edge: the far node, pushed to the sidewalk on streets */
  target(w) {
    const nav = this.nav, a = w.a, b = w.b, hw = Math.min(this.o.roadHW[a], this.o.roadHW[b]);
    const sx = nav.x[b] - nav.x[a], sz = nav.z[b] - nav.z[a], sl = Math.hypot(sx, sz) || 1;
    let lane = hw > 0 ? w.side * (hw + 1.3) : w.lane;
    let tx = nav.x[b] - sz / sl * lane, tz = nav.z[b] + sx / sl * lane;
    if (hw > 0 && this.o.spatial && this.o.spatial.buildingAt(tx, tz) >= 0) { lane = w.lane; tx = nav.x[b] - sz / sl * lane; tz = nav.z[b] + sx / sl * lane; }
    w.tx = tx; w.tz = tz;
  }
  /** at a junction: pick the next branch, favouring busy ones and not doubling back */
  next(w, night) {
    const nav = this.nav, b = w.b, NW = night ? this.nwN : this.nw;
    let tot = 0, back = -1;
    for (let k = nav.off[b]; k < nav.off[b + 1]; k++) { const c = nav.adj[k]; if (c === w.a) { back = c; continue; } tot += 0.15 + NW[c]; }
    let c = back;
    if (tot > 0) { let u = this.r() * tot; for (let k = nav.off[b]; k < nav.off[b + 1]; k++) { const q = nav.adj[k]; if (q === w.a) continue; u -= 0.15 + NW[q]; if (u <= 0) { c = q; break; } } }
    if (c < 0) c = w.a;
    w.a = b; w.b = c; this.target(w);
  }
  /** how many walkers the ring around the player supports right now (footfall x time of day) */
  want(night, R, hour) {
    const h = hour, k = h >= 7 && h < 20 ? 1 : h >= 20 && h < 21 ? 0.75 : h >= 6 && h < 7 ? 0.5 : 1; // night weights already carry the quiet
    const late = night && h >= 2 && h < 6 ? 0.25 : 1;
    return Math.min(this.max, Math.round(R.tot * 0.0105 * k * late));
  }
  update(dt, hour, player, game) {
    // the spawn index is built a slice per frame (~2 ms budget), so it never shows up as a boot hitch
    if (!this.cells) { const B = this.builder || (this.builder = this.build(game)), t0 = performance.now(); while (performance.now() - t0 < 2) if (B.next().done) break; if (!this.cells) return; }
    const px = player.pos.x, pz = player.pos.z, night = hour >= 21 || hour < 6.5;
    const fy = player.camYaw + Math.PI, fx = Math.sin(fy), fz = Math.cos(fy);
    const wet = !!(game.rain > 0); if (wet !== this.wet) { this.wet = wet; for (const w of this.W) this.paint(w); }
    const R = this.ring(px, pz, night), want = this.want(night, R, hour);
    this.wantN = want;
    // top up / thin out a few per frame (first fill: anywhere, at once)
    const first = this.n === 0 && want > 0;
    for (let t = 0; t < (first ? want * 2 : 3) && this.n < want; t++) {
      const s = this.pickSpot(px, pz, night, fx, fz, first); if (!s) continue; const p = this.persona(); if (!p) break;
      const fwd = this.r() < 0.5, a = fwd ? s.e.a : s.e.b, b = fwd ? s.e.b : s.e.a;
      this.stats.spawned++; this.add(p, a, b, s.x, s.z, Math.atan2(this.nav.x[b] - this.nav.x[a], this.nav.z[b] - this.nav.z[a]));
    }
    if (this.n > want + 4) { // thin out: someone out of view or far away goes home
      for (let t = 0; t < 4; t++) { const w = this.W[Math.floor(this.r() * this.n)]; const dx = w.x - px, dz = w.z - pz, d = Math.hypot(dx, dz); if (d > this.rOut * 0.75 || (dx * fx + dz * fz) / d < 0.3) { this.remove(w); this.stats.thinned++; break; } }
    }
    const nav = this.nav, O = this.o;
    const sp0 = game.rain > 0 ? 1.12 : 1;
    for (let i = this.n - 1; i >= 0; i--) {
      const w = this.W[i];
      const dx = w.tx - w.x, dz = w.tz - w.z, d = Math.hypot(dx, dz);
      if (d < 1.2) { this.next(w, night); continue; }
      const want = Math.atan2(dx, dz); let dy = want - w.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); w.yaw += dy * Math.min(1, dt * 5);
      const m = w.speed * sp0 * dt; w.x += Math.sin(w.yaw) * m; w.z += Math.cos(w.yaw) * m; w.phase += m / 1.3 * Math.PI;
      const ex = w.x - px, ez = w.z - pz, e2 = ex * ex + ez * ez;
      if (e2 > (this.rOut + 40) ** 2) { this.remove(w); this.stats.recycled++; continue; } // left the ring: recycled
      if (e2 < this.rIn * this.rIn && O.adoptWalker(w)) { this.remove(w, true); this.stats.handIn++; continue; } // close: becomes a full NPC
      // height: interpolate the two node heights along the edge (cheap; edges are short)
      const ya = this.ny0(w.a), yb = this.ny0(w.b), ax = nav.x[w.a], az = nav.z[w.a], bx = nav.x[w.b], bz = nav.z[w.b];
      const L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, f = Math.max(0, Math.min(1, ((w.x - ax) * (bx - ax) + (w.z - az) * (bz - az)) / L2));
      w.y = ya + (yb - ya) * f;
    }
    // instances
    // yaw + uniform scale written straight into the instance buffers (no Matrix4.compose per walker)
    const C = this.crowd, M = C.mesh.instanceMatrix.array, A = C.anim.array;
    for (let i = 0; i < this.n; i++) {
      const w = this.W[i], s = w.p.height, c = Math.cos(w.yaw) * s, n = Math.sin(w.yaw) * s, o = i * 16;
      M[o] = c; M[o + 1] = 0; M[o + 2] = -n; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = s; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = n; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = w.x; M[o + 13] = w.y; M[o + 14] = w.z; M[o + 15] = 1;
      A[i * 4] = w.phase; A[i * 4 + 1] = 1; A[i * 4 + 2] = 0; A[i * 4 + 3] = 0;
      this.px[i] = w.x; this.py[i] = w.y; this.pz[i] = w.z;
    }
    C.commit(this.n);
  }
  /** a full NPC walking away past the hand-off ring becomes a far walker (same persona, same spot) */
  adopt(a) {
    if (this.n >= this.cap || a.state !== 'walk' || !a.path || a.pi >= a.path.length) return false;
    const b = a.path[a.pi], pa = a.path[a.pi - 1] ?? a.node;
    if (pa === b || pa < 0) return false;
    const w = this.add(a.p, pa, b, a.x, a.z, a.yaw); if (!w) return false;
    w.phase = a.phase; w.speed = a.speed; w.y = a.y; this.stats.handOut++;
    return true;
  }
}
