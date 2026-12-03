// Parked cars filling surface lots (E1 and the other big UW lots): rows on a 2.7 x 12 m stall grid, ~65% occupancy,
// instanced (one draw call), distance-culled like the other props.
import * as THREE from 'three';
import { makeLit, rng } from './shared.js';
import { ground } from './data.js';
import { Spatial } from './spatial.js';
import { InstanceCuller } from './trees.js';

export function buildParking(scene, world, spatial) {
  // low-poly car: body + cabin + dark wheels hint
  const body = new THREE.BoxGeometry(1.8, 0.7, 4.4).translate(0, 0.55, 0);
  const cab = new THREE.BoxGeometry(1.6, 0.55, 2.3).translate(0, 1.17, -0.2);
  const parts = [body, cab].map((g) => g.toNonIndexed());
  const pos = [], nrm = [], col = [];
  parts.forEach((g, i) => { pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); for (let k = 0; k < g.attributes.position.count; k++) col.push(...(i ? [0.55, 0.6, 0.66] : [1, 1, 1])); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const PAINT = [0xe8e8e6, 0x1c1d20, 0x8a8e94, 0x3a4a66, 0x7a1e22, 0x2f4a3a, 0xc9c3b6, 0x4a4e54, 0xd0d4d8];
  const r = rng(45);
  const cars = [];
  for (const a of world.areas) {
    if (a.k !== 'parking') continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < a.r.length; k += 2) { x0 = Math.min(x0, a.r[k] / 10); x1 = Math.max(x1, a.r[k] / 10); z0 = Math.min(z0, a.r[k + 1] / 10); z1 = Math.max(z1, a.r[k + 1] / 10); }
    if ((x1 - x0) * (z1 - z0) < 1500) continue;
    // stalls aligned to the lot's long axis
    const alongX = (x1 - x0) > (z1 - z0);
    for (let u = (alongX ? z0 : x0) + 4; u < (alongX ? z1 : x1) - 3; u += 12) {          // row lines (double rows every 12 m)
      for (let v = (alongX ? x0 : z0) + 2; v < (alongX ? x1 : z1) - 2; v += 2.7) {
        for (const side of [-2.6, 2.6]) {
          if (r() > 0.65) continue;
          const x = alongX ? v : u + side, z = alongX ? u + side : v;
          if (!Spatial.pip(x, z, a.r, 0.1) || spatial.buildingAt(x, z) >= 0) continue;
          cars.push([x, z, (alongX ? 0 : Math.PI / 2) + (side > 0 ? Math.PI : 0) + (r() - 0.5) * 0.06, PAINT[Math.floor(r() * PAINT.length)]]);
        }
      }
    }
  }
  if (!cars.length) return null;
  const mesh = new THREE.InstancedMesh(geo, makeLit({ vcol: true }), cars.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  cars.forEach(([x, z, yaw, paint], i) => { q.setFromAxisAngle(up, yaw); p.set(x, ground(x, z), z); m.compose(p, q, s); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setHex(paint)); spatial.addCircle(x, z, 1.1, ground(x, z) + 1.6); });
  mesh.name = 'parkedCars';
  scene.add(mesh);
  const culler = new InstanceCuller(); culler.add(mesh, 220);
  return { mesh, culler, count: cars.length };
}
