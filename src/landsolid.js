// Make hand-built landmark geometry physical:
//  - vertical faces that stand on the ground (bottom within 0.6 m of terrain, top > 1 m above it) become wall
//    colliders, so the player can't walk through towers, terraces, plinths, balustrades, columns or parked cars;
//  - upward faces 0.2-1.5 m above terrain (steps, terraces, plinths, low decks) become walkable triangles, so the
//    player climbs stairs and stands on top instead of sinking through them.
// Runs once after the landmarks are built.
import * as THREE from 'three';
import { ground } from './data.js';

export function solidifyLandmarks(root, spatial, world, groundAt) {
  const surfaces = (world.surfaces ||= []); const add = []; // pushed at the end so callers' surface grids aren't rebuilt per triangle
  root.updateMatrixWorld(true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  let walls = 0, tops = 0;
  root.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.userData.noCollide) return;
    const pos = m.geometry.attributes.position; if (!pos) return;
    const idx = m.geometry.index; const triN = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < triN; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2); const area2 = n.length(); if (area2 < 0.02) continue; n.divideScalar(area2);
      const mx = (a.x + b.x + c.x) / 3, mz = (a.z + b.z + c.z) / 3, g = groundAt ? groundAt(mx, mz) : ground(mx, mz); // walkable height (decks, plazas) not bare terrain
      const ylo = Math.min(a.y, b.y, c.y), yhi = Math.max(a.y, b.y, c.y);
      if (Math.abs(n.y) < 0.3) {
        // wall: take the bottom edge (the two lowest vertices)
        // the floor this wall stands on may be a deck/court on one side only: test both sides of the face
        let gg = g; if (groundAt) { const s1 = groundAt(mx + n.x * 0.6, mz + n.z * 0.6), s2 = groundAt(mx - n.x * 0.6, mz - n.z * 0.6); for (const c2 of [s1, s2]) if (Math.abs(c2 - ylo) < Math.abs(gg - ylo)) gg = c2; }
        if (ylo > gg + 0.6 || yhi < gg + 1.0) continue;
        const v = [a, b, c].sort((p, q) => p.y - q.y);
        const L = Math.hypot(v[1].x - v[0].x, v[1].z - v[0].z);
        if (L < 0.2) { // tall thin triangle: use the horizontal extent of the whole face
          const xs = [a.x, b.x, c.x], zs = [a.z, b.z, c.z]; const i = xs.indexOf(Math.min(...xs)), j = xs.indexOf(Math.max(...xs));
          if (Math.hypot(xs[j] - xs[i], zs[j] - zs[i]) < 0.2) continue;
          spatial.addSegRaw(xs[i], zs[i], xs[j], zs[j], yhi); walls++; continue;
        }
        spatial.addSegRaw(v[0].x, v[0].z, v[1].x, v[1].z, yhi); walls++;
      } else if (n.y > 0.85) {
        const y = (a.y + b.y + c.y) / 3; if (y < g + 0.2 || y > g + 1.5) continue;
        add.push({ tri: [a.x, a.z, b.x, b.z, c.x, c.z], y0: y, y1: y, name: 'landmark' }); tops++;
      }
    }
  });
  for (const s of add) surfaces.push(s);
  return { walls, tops };
}
