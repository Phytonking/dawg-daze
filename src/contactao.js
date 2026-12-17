// Contact ambient occlusion where walls meet the ground: a thin strip hugging every building footprint, drawn with
// multiply blending over the terrain (darkens whatever ground is there, never lightens). Crisper than the soft halo
// baked into the terrain paint, which is limited to ~1 m texels. Batched per 256 m chunk, faded out with distance;
// chunks are built lazily (one per frame) the first time the camera comes near, so boot pays nothing.
// Landmarks with their own paving (Red Square's brick sits ~0.1 m above the DEM) register it with addPlaza so the
// building strips ride on top of it, and add their own occluders (seat walls, plinths, piers, steps) with addRing /
// addBlob; benches standing on a registered plaza get a soft blob (the terrain-baked one is hidden under the paving).
import * as THREE from 'three';
import { U, GLSL_COMMON } from './shared.js';
import { ground } from './data.js';

const pip = (x, z, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
  }
  return c;
};

export function buildContactAO(scene, world, opts = {}) {
  const terrH = ground; // buildings never stand in the carved lake/pool basins, so the plain DEM is enough
  const W = opts.width ?? 2.2, STR = opts.strength ?? 0.55, FAR = opts.far ?? 170, SEG = 4;
  const CH = 256, chunks = new Map();
  const chunkAt = (x, z) => {
    const k = Math.floor(x / CH) + ',' + Math.floor(z / CH);
    if (!chunks.has(k)) { const [i, j] = k.split(',').map(Number); chunks.set(k, { list: [], extra: [], cx: (i + 0.5) * CH, cz: (j + 0.5) * CH, mesh: null }); }
    return chunks.get(k);
  };
  for (const b of world.buildings) {
    if (b.hidden || b.g || b.h < 2.5 || b.r.length < 6) continue;
    chunkAt(b.r[0] / 10, b.r[1] / 10).list.push(b);
  }
  // raised landmark paving: { poly, lift, bb }. surfH = the walkable top at (x, z) (terrain + the paving's lift)
  const plazas = [];
  const plazaAt = (x, z) => { for (const p of plazas) if (x >= p.bb[0] && x <= p.bb[1] && z >= p.bb[2] && z <= p.bb[3] && pip(x, z, p.poly)) return p; return null; };
  const surfH = (x, z) => { const p = plazaAt(x, z); return terrH(x, z) + (p ? p.lift : 0); };
  // a ring of strips around the outline pts ([[x, z], ...], either winding); yAt(x, z) = surface height, w = strip
  // width, s = darkness at the wall (0..1). open: only the edges of a polyline, strips on the side of `toward`.
  function ring(pts, yAt, w, s, P, A, open = null) {
    const n = pts.length; let area = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n]; area += a[0] * c[1] - c[0] * a[1]; }
    if (!open && Math.abs(area) < 0.3) return;
    const sg = area > 0 ? 1 : -1;
    const ne = open ? n - 1 : n;
    const nrm = []; // outward unit normal per edge
    for (let i = 0; i < ne; i++) {
      const a = pts[i], c = pts[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      let nx = sg * (c[1] - a[1]) / L, nz = -sg * (c[0] - a[0]) / L;
      if (open && (open[0] - (a[0] + c[0]) / 2) * nx + (open[1] - (a[1] + c[1]) / 2) * nz < 0) { nx = -nx; nz = -nz; }
      nrm.push([nx, nz, L]);
    }
    // vertices are [x, z, alpha, y]
    const tri = (p, q, r) => { P.push(p[0], p[3], p[1], q[0], q[3], q[1], r[0], r[3], r[1]); A.push(p[2], q[2], r[2]); };
    const V = (x, z, a) => [x, z, a * s, yAt(x, z) + 0.07];
    for (let i = 0; i < ne; i++) {
      const a = pts[i], c = pts[(i + 1) % n], [nx, nz, L] = nrm[i]; if (L < 0.05) continue;
      const k = Math.max(1, Math.ceil(L / SEG));
      for (let q0 = 0; q0 < k; q0++) {
        const t0 = q0 / k, t1 = (q0 + 1) / k;
        const x0 = a[0] + (c[0] - a[0]) * t0, z0 = a[1] + (c[1] - a[1]) * t0, x1 = a[0] + (c[0] - a[0]) * t1, z1 = a[1] + (c[1] - a[1]) * t1;
        // winding: counter-clockwise seen from above (normal up)
        const q = [V(x0, z0, 1), V(x1, z1, 1), V(x1 + nx * w, z1 + nz * w, 0), V(x0 + nx * w, z0 + nz * w, 0)];
        const up = ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0])) < 0;
        const o = up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (let t = 0; t < 6; t += 3) tri(q[o[t]], q[o[t + 1]], q[o[t + 2]]);
      }
      if (open && i === ne - 1) continue;
      // convex corner: fill the wedge between this edge's normal and the next one's
      const [mx, mz] = nrm[(i + 1) % ne], cross = nx * mz - nz * mx;
      if (nx * mx + nz * mz < 0.999 && cross * sg < 0) {
        const steps = 3, c0 = V(c[0], c[1], 1); let prev = V(c[0] + nx * w, c[1] + nz * w, 0);
        for (let q0 = 1; q0 <= steps; q0++) {
          const f = q0 / steps; let qx = nx * (1 - f) + mx * f, qz = nz * (1 - f) + mz * f; const l = Math.hypot(qx, qz) || 1; qx /= l; qz /= l;
          const v = [c0, prev, V(c[0] + qx * w, c[1] + qz * w, 0)];
          const upw = ((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0])) < 0;
          if (upw) tri(v[0], v[1], v[2]); else tri(v[0], v[2], v[1]);
          prev = v[2];
        }
      }
    }
  }
  // soft round pool (under a bench, a planter): alpha s at the centre fading to 0 at radius r
  function blob(cx, cz, r, yAt, s, P, A) {
    const N = 10, y0 = yAt(cx, cz) + 0.07;
    for (let i = 0; i < N; i++) {
      const t0 = i / N * Math.PI * 2, t1 = (i + 1) / N * Math.PI * 2;
      const ax = cx + Math.cos(t0) * r, az = cz + Math.sin(t0) * r, bx = cx + Math.cos(t1) * r, bz = cz + Math.sin(t1) * r;
      // (c, b, a) is counter-clockwise seen from above
      P.push(cx, y0, cz, bx, yAt(bx, bz) + 0.07, bz, ax, yAt(ax, az) + 0.07, az); A.push(s, 0, 0);
    }
  }
  function strips(b, P, A) {
    const r = b.r, n = r.length / 2;
    const pts = []; let area = 0, cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { const x = r[i * 2] / 10, z = r[i * 2 + 1] / 10; pts.push([x, z]); cx += x / n; cz += z / n; }
    for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n]; area += a[0] * c[1] - c[0] * a[1]; }
    if (Math.abs(area) < 8) return;
    // only buildings standing on the terrain (not podium parts floating over plazas or decks)
    if (b.y !== undefined && Math.abs(b.y - terrH(cx, cz)) > 3) return;
    ring(pts, plazas.length ? surfH : terrH, W, 1, P, A);
  }
  // ---- landmark API (call during landmark build, before the first update() near them)
  const yFn = (y) => (y === undefined || y === null ? surfH : typeof y === 'number' ? () => y : y);
  const api = {
    // poly [[x, z], ...] of paving that sits `lift` m above the DEM
    addPlaza(poly, lift) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      plazas.push({ poly, lift, bb: [x0, x1, z0, z1] });
      // benches on the paving lost their terrain-baked shadow pool: give them a blob here
      const pr = world.props || [];
      for (let i = 0; i < pr.length; i += 3) if (pr[i] === 'bench') { const x = pr[i + 1] / 10, z = pr[i + 2] / 10; if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && pip(x, z, poly)) api.addBlob(x, z, 1.1, { s: 0.75 }); }
    },
    // occluder outline; o = { y: number | (x, z) => y (default: plaza/terrain surface), w: strip width, s: strength, open, toward }
    addRing(pts, o = {}) { chunkAt(pts[0][0], pts[0][1]).extra.push({ pts, o }); },
    addBox(cx, cz, L, Wd, ang, o = {}) {
      const c = Math.cos(ang), sn = Math.sin(ang), Pt = (u, v) => [cx + c * u - sn * v, cz + sn * u + c * v];
      api.addRing([Pt(-L / 2, -Wd / 2), Pt(L / 2, -Wd / 2), Pt(L / 2, Wd / 2), Pt(-L / 2, Wd / 2)], o);
    },
    addBlob(cx, cz, r, o = {}) { chunkAt(cx, cz).extra.push({ blob: [cx, cz, r], o }); },
    surfH,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uStr: { value: STR }, uFar: { value: FAR } },
    vertexShader: `${GLSL_COMMON} attribute float aA; varying float vA; varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vA = aA; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} uniform float uStr; uniform float uFar; varying float vA; varying vec3 vW;
      void main(){ float d = distance(vW, uCamPos); float k = vA * vA * (3.0 - 2.0 * vA) * uStr * (1.0 - smoothstep(uFar * 0.6, uFar, d)) * (1.0 - 0.5 * uNight);
        gl_FragColor = vec4(vec3(1.0 - k), 1.0); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
  });
  const group = new THREE.Group(); group.name = 'contactAO'; scene.add(group);
  const build = (C) => {
    const P = [], A = []; for (const b of C.list) strips(b, P, A);
    for (const e of C.extra) {
      const y = yFn(e.o.y), s = e.o.s ?? 1;
      if (e.blob) blob(e.blob[0], e.blob[1], e.blob[2], y, s, P, A);
      else ring(e.pts, y, e.o.w ?? 1.2, s, P, A, e.o.open ? e.o.toward : null);
    }
    C.mesh = true; if (!P.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.userData.noCast = true; m.renderOrder = -1;
    group.add(m); C.mesh = m;
  };
  const R = FAR + CH * 0.75;
  // build at most one new chunk per call (every chunk in range when 'all' is set); hide chunks past the fade distance
  const update = (cam, all = false) => {
    const px = cam.position.x, pz = cam.position.z; let built = 0;
    for (const C of chunks.values()) {
      const near = Math.hypot(C.cx - px, C.cz - pz) < R;
      if (near && !C.mesh && (all || !built)) { build(C); built++; }
      if (C.mesh && C.mesh !== true) C.mesh.visible = near;
    }
  };
  return { group, update, ...api };
}
