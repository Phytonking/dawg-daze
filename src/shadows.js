// Sun shadows: one orthographic depth map from the sun, re-centred on the player every frame and snapped to whole
// texels so edges don't crawl. Every custom shader samples it through GLSL_SHADOW (shared.js) and darkens only
// sun-facing surfaces, so walls already turned away from the sun are not darkened twice.
// Casters: opaque meshes (buildings, landmarks, props, cars) draw with a plain depth material; alpha-tested leaf
// cards (trees) draw with an alpha-tested depth material so canopies cast leafy shadows, not squares. Terrain, water,
// sky, people and transparent things don't cast. Instanced casters drawn by an InstanceCuller only draw their
// instances near the map (userData.shadowCount); phones redraw the map every other frame (opts.every).
import * as THREE from 'three';
import { U } from './shared.js';

const L_PLAIN = 1, L_ALPHA = 2;
const DEPTH_VS = `
#ifdef ALPHA
varying vec2 vUv;
#endif
void main(){ vec4 p = vec4(position, 1.0);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
#ifdef ALPHA
  vUv = uv;
#endif
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * p; }`;
const DEPTH_FS = `
#ifdef ALPHA
uniform sampler2D map; uniform float uAlphaTest; uniform vec2 uUvScale; varying vec2 vUv;
#endif
void main(){
#ifdef ALPHA
  if (texture2D(map, vUv * uUvScale).a < uAlphaTest) discard;
#endif
  gl_FragColor = vec4(1.0);
}`;

export function initShadows(renderer, scene, opts) {
  const size = opts.size, R = opts.radius, D = 350;
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, 1, D * 2);
  const plain = new THREE.ShaderMaterial({ vertexShader: DEPTH_VS, fragmentShader: DEPTH_FS, side: THREE.DoubleSide });
  const alphaMats = new Map();
  const alphaFor = (m) => {
    let d = alphaMats.get(m);
    if (!d) { d = new THREE.ShaderMaterial({ defines: { ALPHA: '' }, uniforms: { map: m.uniforms.map, uAlphaTest: m.uniforms.uAlphaTest, uUvScale: m.uniforms.uUvScale }, vertexShader: DEPTH_VS, fragmentShader: DEPTH_FS, side: THREE.DoubleSide }); alphaMats.set(m, d); }
    return d;
  };
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  U.uShadowMap.value = rt.depthTexture;
  U.uShadowTexel.value = 1 / size;

  let alpha = [], counted = [], tick = 0, frame = 0, stale = true;
  const every = opts.every || 1;
  function classify() {
    alpha = []; counted = [];
    const live = new Set();
    scene.traverse((o) => {
      o.layers.disable(L_PLAIN); o.layers.disable(L_ALPHA);
      if (!o.isMesh || o.userData.noCast) return;
      const m = o.material; if (!m || Array.isArray(m) || m.transparent || m.depthWrite === false || o.renderOrder < 0) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere && o.geometry.boundingSphere.radius > 3000 && !o.isInstancedMesh) return; // sky dome etc.
      if (o.isInstancedMesh) counted.push(o); // InstanceCuller puts the casters near the map first (userData.shadowCount)
      if (m.uniforms?.uAlphaTest?.value > 0 && m.uniforms.map?.value) { o.layers.enable(L_ALPHA); alpha.push(o); live.add(m); }
      else o.layers.enable(L_PLAIN);
    });
    for (const [m, d] of alphaMats) if (!live.has(m)) { d.dispose(); alphaMats.delete(m); } // materials of removed meshes (season rebuilds)
  }
  classify();

  const right = new THREE.Vector3(), up = new THREE.Vector3(), focus = new THREE.Vector3(), fwd = new THREE.Vector3();
  const api = {
    enabled: true,
    reclassify: classify,
    update(camera, target) {
      const sun = U.uSunDir.value;
      const k = api.enabled ? (1 - U.uNight.value) * THREE.MathUtils.smoothstep(sun.y, 0.04, 0.2) : 0;
      U.uShadowStr.value = k * opts.strength();
      if (U.uShadowStr.value <= 0.01) { stale = true; return; }
      // phones redraw the map every `every` frames (matrix and map always change together, so they stay in step)
      if (!stale && ++frame % every) return;
      stale = false;
      if (++tick % 120 === 0) classify(); // pick up meshes added later (season rebuilds, streamed chunks)
      // focus a little ahead of the camera so more of the visible ground is covered
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      focus.copy(target).addScaledVector(fwd, R * 0.35);
      // light basis, snap focus to whole texels in light space
      right.crossVectors(new THREE.Vector3(0, 1, 0), sun).normalize(); if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
      up.crossVectors(sun, right).normalize();
      const tx = (2 * R) / size, a = Math.round(focus.dot(right) / tx) * tx, b = Math.round(focus.dot(up) / tx) * tx, c = focus.dot(sun);
      focus.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(sun, c);
      cam.position.copy(focus).addScaledVector(sun, D); cam.up.copy(up); cam.lookAt(focus); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      U.uShadowMat.value.multiplyMatrices(bias, cam.projectionMatrix).multiply(cam.matrixWorldInverse);

      const prevTarget = renderer.getRenderTarget(), prevOverride = scene.overrideMaterial, prevBg = scene.background, prevAuto = renderer.autoClear;
      scene.background = null;
      renderer.setRenderTarget(rt); renderer.autoClear = false; renderer.clear(false, true, false);
      const counts = counted.map((o) => o.count);
      counted.forEach((o) => { const c = o.userData.shadowCount; if (c !== undefined) o.count = Math.min(o.count, c); });
      cam.layers.set(L_PLAIN); scene.overrideMaterial = plain; renderer.render(scene, cam);
      scene.overrideMaterial = null;
      if (alpha.length) {
        const saved = alpha.map((o) => o.material);
        alpha.forEach((o) => { o.material = alphaFor(o.material); });
        cam.layers.set(L_ALPHA); renderer.render(scene, cam);
        alpha.forEach((o, i) => { o.material = saved[i]; });
      }
      counted.forEach((o, i) => { o.count = counts[i]; });
      scene.overrideMaterial = prevOverride; scene.background = prevBg; renderer.autoClear = prevAuto; renderer.setRenderTarget(prevTarget);
    },
  };
  return api;
}
