// Piers and docks from OSM man_made=pier: the floating walkways along the Portage Bay houseboats, marinas and the
// Waterfront Activities Center. Weathered-plank decks just above the lake, walkable. One draw call.
import * as THREE from 'three';
import { makeLit, U } from './shared.js';
import { ground } from './data.js';

export function buildPiers(scene, world) {
  const list = world.piers || []; if (!list.length) return 0;
  const W = world.height.water, top = (x, z) => Math.max(ground(x, z), W) + 0.55;
  const pos = [], nrm = [], col = [];
  const C = new THREE.Color(0x8a7a66), Cs = new THREE.Color(0x4a4036);
  const quad = (a, b, c, d, n, k) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); nrm.push(...n); col.push(k.r, k.g, k.b); } };
  for (const pr of list) {
    const pts = []; for (let i = 0; i < pr.p.length; i += 2) pts.push([pr.p[i] / 10, pr.p[i + 1] / 10]);
    if (pr.a) { // closed deck polygon: flat top at the highest pier point
      const y = Math.max(...pts.map(([x, z]) => top(x, z)));
      let tri; try { tri = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []); } catch { continue; }
      for (const t of tri) for (const i of t) { pos.push(pts[i][0], y, pts[i][1]); nrm.push(0, 1, 0); col.push(C.r, C.g, C.b); }
      // skirt: outward horizontal normal per edge (a zero normal normalizes to NaN in the shader -> solid black quads)
      let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
      const sg = area > 0 ? 1 : -1;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) continue;
        quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y - 0.5, b[1]], [a[0], y - 0.5, a[1]], [sg * (b[1] - a[1]) / L, 0, -sg * (b[0] - a[0]) / L], Cs); }
      world.surfaces.push({ x0: Math.min(...pts.map((p) => p[0])), z0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), z1: Math.max(...pts.map((p) => p[1])), axis: 'x', y0: y, y1: y, name: 'dock' });
      continue;
    }
    const hw = pr.w / 2;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1]; const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3) continue;
      const nx = -(z1 - z0) / L * hw, nz = (x1 - x0) / L * hw, y0 = top(x0, z0), y1 = top(x1, z1);
      quad([x0 + nx, y0, z0 + nz], [x1 + nx, y1, z1 + nz], [x1 - nx, y1, z1 - nz], [x0 - nx, y0, z0 - nz], [0, 1, 0], C);
      quad([x0 + nx, y0, z0 + nz], [x0 + nx, y0 - 0.5, z0 + nz], [x1 + nx, y1 - 0.5, z1 + nz], [x1 + nx, y1, z1 + nz], [nx / hw, 0, nz / hw], Cs);
      quad([x1 - nx, y1, z1 - nz], [x1 - nx, y1 - 0.5, z1 - nz], [x0 - nx, y0 - 0.5, z0 - nz], [x0 - nx, y0, z0 - nz], [-nx / hw, 0, -nz / hw], Cs);
      world.surfaces.push({ seg: [x0, z0, x1, z1], w: hw + 0.15, y0, y1, name: 'dock' });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, makeLit({ vcol: true })); m.name = 'piers'; scene.add(m);
  // dock lamps every ~12 m along walkways: warm glow points + a soft shimmer column on the water beneath (night only)
  const lp = [];
  for (const pr of list) { if (pr.a) continue; let acc = 6;
    for (let i = 0; i + 3 < pr.p.length; i += 2) { const x0 = pr.p[i] / 10, z0 = pr.p[i + 1] / 10, x1 = pr.p[i + 2] / 10, z1 = pr.p[i + 3] / 10, L = Math.hypot(x1 - x0, z1 - z0);
      for (let t = 0; t < L; t += 0.5) { acc += 0.5; if (acc >= 12) { acc = 0; const x = x0 + (x1 - x0) * t / L, z = z0 + (z1 - z0) * t / L, y = top(x, z); lp.push(x, y + 1.1, z); for (let k = 1; k <= 4; k++) lp.push(x + (k % 2 ? 0.3 : -0.3), W + 0.05, z + k * 0.5 - 1.2); } } } }
  if (lp.length) {
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    const pm = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const pts = new THREE.Points(pg, pm); pts.name = 'dockLights'; pts.onBeforeRender = () => { pm.opacity = U.uNight.value * 0.9; }; scene.add(pts);
  }
  return list.length;
}
