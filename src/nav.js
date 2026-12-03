// Footpath graph from OSM (baked) + A* with a binary heap. Node lookup via a uniform grid.
export class Nav {
  constructor(world) {
    const p = world.nav.p, e = world.nav.e;
    this.n = p.length / 2;
    this.x = new Float32Array(this.n); this.z = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) { this.x[i] = p[i * 2] / 10; this.z[i] = p[i * 2 + 1] / 10; }
    const deg = new Uint16Array(this.n);
    for (let i = 0; i < e.length; i += 2) { deg[e[i]]++; deg[e[i + 1]]++; }
    this.off = new Uint32Array(this.n + 1); for (let i = 0; i < this.n; i++) this.off[i + 1] = this.off[i] + deg[i];
    this.adj = new Uint32Array(this.off[this.n]); const fill = this.off.slice(0, this.n);
    for (let i = 0; i < e.length; i += 2) { this.adj[fill[e[i]]++] = e[i + 1]; this.adj[fill[e[i + 1]]++] = e[i]; }
    this.grid = new Map(); this.G = 40;
    for (let i = 0; i < this.n; i++) { const k = Math.floor(this.x[i] / this.G) * 100003 + Math.floor(this.z[i] / this.G); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(i); }
    this.g = new Float32Array(this.n); this.f = new Float32Array(this.n); this.came = new Int32Array(this.n); this.stamp = new Uint32Array(this.n); this.closed = new Uint32Array(this.n); this.run = 0;
    this.heap = new Int32Array(this.n * 4);
  }
  nearest(x, z, maxR = 400) {
    let best = -1, bd = 1e18;
    for (let r = 0; r * this.G <= maxR && best < 0 || r < 2; r++) {
      const cx = Math.floor(x / this.G), cz = Math.floor(z / this.G);
      for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) {
        if (Math.max(Math.abs(i - cx), Math.abs(j - cz)) !== r) continue;
        const a = this.grid.get(i * 100003 + j); if (!a) continue;
        for (const n of a) { const d = (this.x[n] - x) ** 2 + (this.z[n] - z) ** 2; if (d < bd) { bd = d; best = n; } }
      }
      if (r * this.G > maxR) break;
    }
    return best;
  }
  randomNear(x, z, R, rnd) {
    for (let t = 0; t < 20; t++) { const a = rnd() * 6.283, d = R * Math.sqrt(rnd()); const n = this.nearest(x + Math.cos(a) * d, z + Math.sin(a) * d, 120); if (n >= 0) return n; }
    return this.nearest(x, z);
  }
  /** A* from node a to node b; returns array of node indices or null. */
  path(a, b, maxIter = 40000) {
    if (a < 0 || b < 0) return null;
    if (a === b) return [a];
    const run = ++this.run; const { g, f, came, stamp, closed, heap, x, z, off, adj } = this;
    let hs = 0;
    const push = (n) => { let i = hs++; heap[i] = n; while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[heap[i]]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
    const pop = () => { const top = heap[0]; heap[0] = heap[--hs]; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < hs && f[heap[l]] < f[heap[m]]) m = l; if (r < hs && f[heap[r]] < f[heap[m]]) m = r; if (m === i) break; const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } return top; };
    stamp[a] = run; g[a] = 0; f[a] = Math.hypot(x[a] - x[b], z[a] - z[b]); came[a] = -1; push(a);
    let it = 0;
    while (hs > 0 && it++ < maxIter) {
      const c = pop(); if (c === b) break;
      if (closed[c] === run) continue; closed[c] = run;
      for (let k = off[c]; k < off[c + 1]; k++) {
        const nb = adj[k]; if (closed[nb] === run) continue;
        const ng = g[c] + Math.hypot(x[nb] - x[c], z[nb] - z[c]);
        if (stamp[nb] !== run || ng < g[nb]) { stamp[nb] = run; g[nb] = ng; f[nb] = ng + Math.hypot(x[nb] - x[b], z[nb] - z[b]); came[nb] = c; if (hs < heap.length) push(nb); }
      }
    }
    if (stamp[b] !== run) return null;
    const out = []; for (let c = b; c >= 0; c = came[c]) { out.push(c); if (out.length > 5000) break; }
    return out.reverse();
  }
}
