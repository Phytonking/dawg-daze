// Far city: the neighbourhoods beyond the mapped core as cheap instanced blocks on the outer terrain (land only), and
// the downtown Seattle skyline (Columbia Center, the Space Needle area) at its real bearing ~5 km south-west.
// One draw call each; everything sits in the fog band so it reads as distant city, never as detail.
import * as THREE from 'three';
import { makeLit, rng, U, GLSL_COMMON } from './shared.js';
import { ground, proj, heightInfo } from './data.js';

export function buildFarCity(scene, world, DET) {
  const H = heightInfo(); const W = world.height.water;
  const r = rng(1901);
  // open-bottom box (10 tris): the underside is never seen
  const box = (() => { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); const idx = g.index.array; const keep = []; for (let f = 0; f < 6; f++) if (f !== 3) for (let k = 0; k < 6; k++) keep.push(idx[f * 6 + k]); g.setIndex(keep); return g; })();
  const items = [];
  const OUT = [H.minX, H.minZ, H.minX + (H.nx - 1) * H.step, H.minZ + (H.nz - 1) * H.step];
  for (let x = OUT[0] + 20; x < OUT[2] - 20; x += 46) for (let z = OUT[1] + 20; z < OUT[3] - 20; z += 46) {
    if (x > DET[0] - 40 && x < DET[2] + 40 && z > DET[1] - 40 && z < DET[3] + 40) continue; // mapped area
    const jx = x + (r() - 0.5) * 20, jz = z + (r() - 0.5) * 20; const g = ground(jx, jz);
    if (g < W + 1.5 || r() < 0.35) continue;      // water / parks
    const tall = r() < 0.06;
    items.push([jx, g, jz, 12 + r() * 14, 12 + r() * 14, tall ? 14 + r() * 20 : 5 + r() * 6, r()]);
  }
  // downtown skyline (real bearing; heights scaled to read through the fog)
  const DT = [[47.6050, -122.3305, 284], [47.6060, -122.3340, 235], [47.6075, -122.3360, 210], [47.6110, -122.3370, 180], [47.6040, -122.3330, 190],
    [47.6090, -122.3330, 170], [47.6020, -122.3300, 150], [47.6125, -122.3400, 140], [47.6155, -122.3425, 120], [47.6100, -122.3300, 130],
    [47.6070, -122.3290, 165], [47.6030, -122.3355, 120], [47.6190, -122.3460, 100], [47.6205, -122.3493, 184]];
  const tallItems = DT.map(([la, lo, h], i) => { const [x, z] = proj(la, lo); return [x, -2, z, (i === DT.length - 1 ? 14 : 28 + r() * 14) * 2.2, (i === DT.length - 1 ? 14 : 28 + r() * 14) * 2.2, h * 2.2, r()]; }); // exaggerated like the Rainier backdrop
  const mk = (list, mat, name) => {
    const im = new THREE.InstancedMesh(box, mat, list.length); const m = new THREE.Matrix4(), c = new THREE.Color();
    list.forEach(([x, y, z, sx, sz, sy, t], i) => { m.makeScale(sx, sy, sz); m.setPosition(x, y, z); im.setMatrixAt(i, m); im.setColorAt(i, c.setHSL(0.08 + t * 0.5, 0.08 + t * 0.1, 0.55 + t * 0.15)); });
    im.computeBoundingSphere(); im.name = name; scene.add(im); return im;
  };
  // far past the sun shadow map (and drawn whole by any frustum that touches it): never a shadow caster
  mk(items, makeLit({ color: 0xc9c4ba }), 'farCity').userData.noCast = true;
  // downtown: backdrop haze instead of distance fog (it is ~6 km away, far past the fog wall, like Rainier)
  const dtMat = new THREE.ShaderMaterial({ uniforms: { ...U },
    vertexShader: `${GLSL_COMMON} varying vec3 vW; varying float vL; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position,1.0); vW = w.xyz; vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vL = 0.6 + 0.4 * max(dot(n, uSunDir), 0.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} varying vec3 vW; varying float vL; void main(){ vec3 c = vec3(0.62, 0.66, 0.72) * vL * (uSunTint * 0.8 + 0.2); float win = step(0.5, fract(vW.y * 0.25)) * step(0.3, fract(vW.x * 0.2 + vW.z * 0.2)); c *= 0.9 + 0.1 * win; c += win * uNight * vec3(0.9, 0.75, 0.45) * 0.6; gl_FragColor = vec4(mix(c, horizonColor(vW - uCamPos), 0.58), 1.0); }` });
  const dt = mk(tallItems, dtMat, 'downtown'); dt.frustumCulled = false; dt.userData.noCast = true;
  return { count: items.length };
}
