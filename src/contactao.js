// Contact ambient occlusion where walls meet the ground: a thin strip hugging every building footprint, drawn with
// multiply blending over the terrain (darkens whatever ground is there, never lightens). Crisper than the soft halo
// baked into the terrain paint, which is limited to ~1 m texels. Batched per 256 m chunk, faded out with distance;
// chunks are built lazily (one per frame) the first time the camera comes near, so boot pays nothing.
import * as THREE from 'three';
import { U, GLSL_COMMON } from './shared.js';
import { ground } from './data.js';

export function buildContactAO(scene, world, opts = {}) {
  const terrH = ground; // buildings never stand in the carved lake/pool basins, so the plain DEM is enough
  const W = opts.width ?? 2.2, STR = opts.strength ?? 0.55, FAR = opts.far ?? 170, SEG = 4;
  const CH = 256, chunks = new Map();
  for (const b of world.buildings) {
    if (b.hidden || b.h < 2.5 || b.r.length < 6) continue;
    const k = Math.floor(b.r[0] / 10 / CH) + ',' + Math.floor(b.r[1] / 10 / CH);
    if (!chunks.has(k)) { const [i, j] = k.split(',').map(Number); chunks.set(k, { list: [], cx: (i + 0.5) * CH, cz: (j + 0.5) * CH, mesh: null }); }
    chunks.get(k).list.push(b);
  }
  function strips(b, P, A) {
    const r = b.r, n = r.length / 2;
    const pts = []; let area = 0, cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { const x = r[i * 2] / 10, z = r[i * 2 + 1] / 10; pts.push([x, z]); cx += x / n; cz += z / n; }
    for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n]; area += a[0] * c[1] - c[0] * a[1]; }
    if (Math.abs(area) < 8) return;
    // only buildings standing on the terrain (not podium parts floating over plazas or decks)
    if (b.y !== undefined && Math.abs(b.y - terrH(cx, cz)) > 3) return;
    const sg = area > 0 ? 1 : -1;
    const nrm = []; // outward unit normal per edge
    for (let i = 0; i < n; i++) { const a = pts[i], c = pts[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; nrm.push([sg * (c[1] - a[1]) / L, -sg * (c[0] - a[0]) / L, L]); }
    // vertices are [x, z, alpha, y]
    const tri = (p, q, r) => { P.push(p[0], p[3], p[1], q[0], q[3], q[1], r[0], r[3], r[1]); A.push(p[2], q[2], r[2]); };
    const V = (x, z, a) => [x, z, a, terrH(x, z) + 0.07];
    for (let i = 0; i < n; i++) {
      const a = pts[i], c = pts[(i + 1) % n], [nx, nz, L] = nrm[i]; if (L < 0.2) continue;
      const k = Math.max(1, Math.ceil(L / SEG));
      for (let s = 0; s < k; s++) {
        const t0 = s / k, t1 = (s + 1) / k;
        const x0 = a[0] + (c[0] - a[0]) * t0, z0 = a[1] + (c[1] - a[1]) * t0, x1 = a[0] + (c[0] - a[0]) * t1, z1 = a[1] + (c[1] - a[1]) * t1;
        // winding: counter-clockwise seen from above (normal up)
        const q = [V(x0, z0, 1), V(x1, z1, 1), V(x1 + nx * W, z1 + nz * W, 0), V(x0 + nx * W, z0 + nz * W, 0)];
        const up = ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0])) < 0;
        const o = up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (let t = 0; t < 6; t += 3) tri(q[o[t]], q[o[t + 1]], q[o[t + 2]]);
      }
      // convex corner: fill the wedge between this edge's normal and the next one's
      const [mx, mz] = nrm[(i + 1) % n], cross = nx * mz - nz * mx;
      if (nx * mx + nz * mz < 0.999 && cross * sg < 0) {
        const steps = 3, c0 = V(c[0], c[1], 1); let px = nx, pz = nz, prev = V(c[0] + nx * W, c[1] + nz * W, 0);
        for (let s = 1; s <= steps; s++) {
          const f = s / steps; let qx = nx * (1 - f) + mx * f, qz = nz * (1 - f) + mz * f; const l = Math.hypot(qx, qz) || 1; qx /= l; qz /= l;
          const v = [c0, prev, V(c[0] + qx * W, c[1] + qz * W, 0)];
          const upw = ((v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0])) < 0;
          if (upw) tri(v[0], v[1], v[2]); else tri(v[0], v[2], v[1]);
          px = qx; pz = qz; prev = v[2];
        }
      }
    }
  }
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
  return { group, update };
}
