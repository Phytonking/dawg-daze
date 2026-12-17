// Low-poly characters animated in the vertex shader from per-instance state, so the whole crowd is one draw call.
// Humanoid: ~400 tris, bones = torso, head, armL, armR, legL, legR. Quadruped (Dubs) and ducks use the same idea.
import * as THREE from 'three';
import { U, GLSL_COMMON, GLSL_SHADOW } from './shared.js';

// ---------- geometry builders ----------
function addBox(B, w, h, d, cx, cy, cz, bone, slot, taper = 1) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0) { x *= taper; z *= taper; }
    B.pos.push(x + cx, y + cy, z + cz); B.nrm.push(n.getX(i), n.getY(i), n.getZ(i)); B.bone.push(bone); B.slot.push(slot);
  }
}
function addSphere(B, r, cx, cy, cz, bone, slot, ws = 7, hs = 5, phiLen = Math.PI, sy = 1) {
  const g = new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, phiLen).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { B.pos.push(p.getX(i) + cx, p.getY(i) * sy + cy, p.getZ(i) + cz); B.nrm.push(n.getX(i), n.getY(i), n.getZ(i)); B.bone.push(bone); B.slot.push(slot); }
}
// open cone (umbrella canopy): outer shell plus a reversed inner shell so it reads from below too
function addCanopy(B, r, h, cx, cy, cz, bone, slot) {
  const g = new THREE.ConeGeometry(r, h, 8, 1, true).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal;
  for (const flip of [false, true]) for (let i = 0; i < p.count; i++) {
    const v = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
    B.pos.push(p.getX(v) + cx, p.getY(v) + cy - (flip ? 0.01 : 0), p.getZ(v) + cz); B.nrm.push(flip ? -n.getX(v) : n.getX(v), flip ? 0.6 : n.getY(v), flip ? -n.getZ(v) : n.getZ(v)); B.bone.push(bone); B.slot.push(slot);
  }
}
function finish(B) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nrm, 3));
  const bs = []; for (let i = 0; i < B.bone.length; i++) bs.push(B.bone[i], B.slot[i]);
  g.setAttribute('aBS', new THREE.Float32BufferAttribute(bs, 2)); // bone, colour slot (one attribute: WebGL caps at 16)
  return g;
}
// slots: 0 skin 1 hair 2 shirt 3 pants 4 shoes 5 pack/accent
export function humanGeometry() {
  const B = { pos: [], nrm: [], bone: [], slot: [] };
  addBox(B, 0.40, 0.52, 0.22, 0, 1.22, 0, 0, 2, 0.88);          // torso
  addBox(B, 0.36, 0.16, 0.21, 0, 0.92, 0, 0, 3);                // hips
  addBox(B, 0.09, 0.08, 0.09, 0, 1.51, 0, 1, 0);                // neck
  addSphere(B, 0.125, 0, 1.66, 0.0, 1, 0, 8, 6, Math.PI, 1.12);  // head
  addSphere(B, 0.135, 0, 1.69, -0.012, 1, 1, 8, 4, Math.PI * 0.55, 1.1); // hair cap
  addBox(B, 0.03, 0.03, 0.03, 0, 1.64, 0.125, 1, 0);           // nose
  addBox(B, 0.30, 0.36, 0.14, 0, 1.24, -0.18, 0, 8);            // backpack (slot 8 = pack, optional)
  addBox(B, 0.27, 0.30, 0.10, 0, 1.52, -0.09, 1, 6);            // long hair down the back (slot 6, optional)
  addBox(B, 0.29, 0.16, 0.06, 0, 1.62, -0.11, 1, 6);
  addSphere(B, 0.145, 0, 1.71, -0.01, 1, 7, 8, 4, Math.PI * 0.5, 1.15); // beanie (slot 7, optional)
  addBox(B, 0.27, 0.04, 0.27, 0, 1.70, 0, 1, 7);            // folded cuff
  addBox(B, 0.025, 1.12, 0.025, 0.26, 1.52, 0.30, 0, 9);      // umbrella pole (slot 9 = umbrella, optional; rides the torso)
  addCanopy(B, 0.62, 0.26, 0.16, 2.18, 0.14, 0, 9);
  for (const s of [-1, 1]) {
    const bone = s < 0 ? 2 : 3;
    addBox(B, 0.10, 0.30, 0.11, s * 0.255, 1.32, 0, bone, 2);   // upper arm (sleeve)
    addBox(B, 0.085, 0.27, 0.09, s * 0.255, 1.04, 0, bone, 0);  // forearm
    addBox(B, 0.09, 0.08, 0.10, s * 0.255, 0.87, 0.01, bone, 0); // hand
    const lb = s < 0 ? 4 : 5;
    addBox(B, 0.15, 0.44, 0.16, s * 0.095, 0.64, 0, lb, 3, 0.85); // thigh
    addBox(B, 0.12, 0.38, 0.13, s * 0.095, 0.24, 0, lb, 3, 0.9);  // shin
    addBox(B, 0.13, 0.08, 0.26, s * 0.095, 0.04, 0.05, lb, 4);    // shoe
  }
  return finish(B);
}
// far-crowd humanoid (~150 tris): same bones and colour slots as humanGeometry, boxes only, one box per arm
export function lowHumanGeometry() {
  const B = { pos: [], nrm: [], bone: [], slot: [] };
  addBox(B, 0.40, 0.52, 0.22, 0, 1.22, 0, 0, 2, 0.88);          // torso
  addBox(B, 0.36, 0.16, 0.21, 0, 0.92, 0, 0, 3);                // hips
  addBox(B, 0.22, 0.27, 0.24, 0, 1.66, 0, 1, 0);                // head
  addBox(B, 0.25, 0.09, 0.27, 0, 1.79, -0.01, 1, 1);            // hair
  addBox(B, 0.30, 0.36, 0.14, 0, 1.24, -0.18, 0, 8);            // backpack
  addBox(B, 0.25, 0.30, 0.08, 0, 1.55, -0.12, 1, 6);            // long hair
  addBox(B, 0.27, 0.12, 0.29, 0, 1.78, 0, 1, 7);                // beanie / hood
  addBox(B, 0.025, 1.12, 0.025, 0.26, 1.52, 0.30, 0, 9);        // umbrella
  addCanopy(B, 0.62, 0.26, 0.16, 2.18, 0.14, 0, 9);
  for (const s of [-1, 1]) {
    addBox(B, 0.10, 0.62, 0.10, s * 0.255, 1.15, 0, s < 0 ? 2 : 3, 2); // arm
    const lb = s < 0 ? 4 : 5;
    addBox(B, 0.15, 0.44, 0.16, s * 0.095, 0.64, 0, lb, 3, 0.85); // thigh
    addBox(B, 0.13, 0.40, 0.14, s * 0.095, 0.22, 0.02, lb, 4, 0.9); // shin + shoe
  }
  return finish(B);
}
// Alaskan malamute: grey saddle, white legs and belly, mask face, curled plume tail. slots: 0 white 1 grey 2 dark 3 nose/eyes 5 collar(purple)
export function dogGeometry() {
  const B = { pos: [], nrm: [], bone: [], slot: [] };
  addBox(B, 0.36, 0.34, 0.86, 0, 0.62, 0, 0, 1);         // body (grey saddle)
  addBox(B, 0.30, 0.14, 0.74, 0, 0.47, 0.02, 0, 0);      // belly white
  addBox(B, 0.38, 0.36, 0.30, 0, 0.66, 0.36, 0, 1);      // chest ruff
  addBox(B, 0.34, 0.16, 0.26, 0, 0.53, 0.40, 0, 0);      // chest white
  addBox(B, 0.40, 0.08, 0.10, 0, 0.80, 0.50, 0, 5);      // collar (purple)
  // head (bone 1): broad malamute head, grey cap with dark mask over the eyes, white muzzle and cheeks
  addBox(B, 0.36, 0.30, 0.30, 0, 0.94, 0.62, 1, 1);
  addBox(B, 0.22, 0.06, 0.04, 0, 1.03, 0.775, 1, 1);       // grey brow cap over the eyes (malamute mask)
  addBox(B, 0.26, 0.14, 0.10, 0, 0.86, 0.75, 1, 0);       // white cheeks
  addBox(B, 0.18, 0.13, 0.20, 0, 0.86, 0.86, 1, 0);       // muzzle
  addBox(B, 0.07, 0.05, 0.04, 0, 0.90, 0.965, 1, 3);      // nose
  addBox(B, 0.10, 0.04, 0.13, 0, 1.08, 0.70, 1, 0);       // white blaze up the forehead
  for (const s of [-1, 1]) {
    addBox(B, 0.085, 0.11, 0.05, s * 0.12, 1.135, 0.58, 1, 1, 1.8); // triangular ears (wide base)
    addBox(B, 0.04, 0.035, 0.02, s * 0.075, 1.0, 0.785, 1, 3);   // eyes
  }
  // neck ruff
  addBox(B, 0.44, 0.34, 0.20, 0, 0.78, 0.48, 0, 0);
  // legs: bones 2 FL, 3 FR, 4 BL, 5 BR
  const legs = [[-0.12, 0.30, 2], [0.12, 0.30, 3], [-0.12, -0.30, 4], [0.12, -0.30, 5]];
  for (const [x, z, b] of legs) { addBox(B, 0.10, 0.46, 0.11, x, 0.24, z, b, 0, 0.8); addBox(B, 0.11, 0.05, 0.14, x, 0.025, z + 0.02, b, 0); }
  // tail (bone 6): big plume curled over the back
  addBox(B, 0.14, 0.16, 0.22, 0, 0.84, -0.48, 6, 1);
  addBox(B, 0.18, 0.16, 0.20, 0, 0.98, -0.42, 6, 1);
  addBox(B, 0.18, 0.12, 0.18, 0, 1.06, -0.30, 6, 0);
  return finish(B);
}
export function duckGeometry() {
  // mallard: slot 0 body brown/grey, 1 head green, 2 beak yellow, 3 white ring
  const B = { pos: [], nrm: [], bone: [], slot: [] };
  addBox(B, 0.18, 0.14, 0.32, 0, 0.12, 0, 0, 0, 0.8);
  addBox(B, 0.08, 0.06, 0.12, 0, 0.16, -0.18, 0, 0);
  addBox(B, 0.11, 0.11, 0.11, 0, 0.27, 0.13, 1, 1);
  addBox(B, 0.06, 0.03, 0.08, 0, 0.25, 0.22, 1, 2);
  addBox(B, 0.12, 0.025, 0.12, 0, 0.215, 0.12, 1, 3);
  return finish(B);
}

// ---------- shader ----------
const VS = /* glsl */`
${GLSL_COMMON}
attribute vec2 aBS;
attribute vec4 aAnim;   // phase, stride(0..1), pose, talk/extra
attribute vec4 aStyle;  // long hair, beanie, backpack, umbrella (0/1)
attribute vec3 aC0; attribute vec3 aC1; attribute vec3 aC2; attribute vec3 aC3; attribute vec3 aC4; attribute vec3 aC5;
uniform float uKind; // 0 human, 1 dog, 2 duck
varying vec3 vCol; varying vec3 vL; varying vec3 vW;
mat3 rx(float a){ float c = cos(a), s = sin(a); return mat3(1.0,0.0,0.0, 0.0,c,s, 0.0,-s,c); }
mat3 rz(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0.0, -s,c,0.0, 0.0,0.0,1.0); }
mat3 ry(float a){ float c = cos(a), s = sin(a); return mat3(c,0.0,-s, 0.0,1.0,0.0, s,0.0,c); }
void main(){
  vec3 p = position; vec3 n = normal;
  float aBone = aBS.x, aSlot = aBS.y;
  int sl = int(aSlot + 0.5);
  if ((sl == 6 && aStyle.x < 0.5) || (sl == 7 && aStyle.y < 0.5) || (sl == 8 && aStyle.z < 0.5) || (sl == 9 && aStyle.w < 0.5)) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vCol = vec3(0.0); vL = vec3(0.0); vW = vec3(0.0); return; }
  float ph = aAnim.x, st = aAnim.y, pose = aAnim.z, ex = aAnim.w;
  int b = int(aBone + 0.5);
  if (uKind < 0.5) {
    // poses: 0 walk/stand, 1 sit on a bench, 2 talk (gesture), 3 cheer (both arms up), 4 lie on the back, 5 sit on the grass,
    // 6 throw/catch (right arm out front)
    int po = int(pose + 0.5);
    bool seat = po == 1, gsit = po == 5, lie = po == 4;
    float sw = sin(ph) * 0.62 * st;
    float bob = abs(cos(ph)) * 0.045 * st;
    vec3 piv; mat3 R = mat3(1.0);
    if (b == 4 || b == 5) { float s = (b == 4 ? sw : -sw); piv = vec3(0.0, 0.86, 0.0); R = rx(-s);
      if (seat || gsit) R = rx(-1.45) * rz(gsit ? (b == 4 ? -0.12 : 0.12) : 0.0); // sitting (legs straight out on the grass)
      if (lie && b == 5) R = rx(-0.25); // one knee up
      // knee bend on the back swing
      if (p.y < 0.44 && po == 0) { float k = max(0.0, (b == 4 ? -sin(ph) : sin(ph))) * 0.9 * st; vec3 kp = vec3(0.0, 0.44, 0.0); p = rx(k) * (p - kp) + kp; n = rx(k) * n; }
      if (seat && p.y < 0.44) { vec3 kp = vec3(0.0, 0.44, 0.0); p = rx(1.45) * (p - kp) + kp; n = rx(1.45) * n; }
      if (lie && b == 5 && p.y < 0.44) { vec3 kp = vec3(0.0, 0.44, 0.0); p = rx(0.6) * (p - kp) + kp; n = rx(0.6) * n; }
      p = R * (p - piv) + piv; n = R * n; }
    if (b == 2 || b == 3) { float s = (b == 2 ? -sw : sw) * 0.85; piv = vec3((b == 2 ? -0.255 : 0.255), 1.45, 0.0);
      R = rx(-s) * rz((b == 2 ? -0.06 : 0.06));
      if (b == 3 && po == 2) R = rx(-0.9 - 0.35 * sin(ex * 6.0)) * rz(0.25 + 0.15 * sin(ex * 4.0)); // gesturing while talking
      if (b == 3 && po == 3) R = rz(2.6 + 0.3 * sin(ex * 10.0)); // waving / cheering
      if (b == 2 && po == 3) R = rz(-2.6 - 0.3 * sin(ex * 10.0 + 1.0));
      if (seat) R = rx(-0.5);
      if (gsit) R = rx(0.55) * rz(b == 2 ? -0.25 : 0.25); // leaning back on the hands
      if (lie) R = rx(-2.9) * rz(b == 2 ? 0.5 : -0.5); // hands behind the head
      if (po == 6 && b == 3) R = rx(-1.35) * rz(-0.2);
      if (b == 3 && aStyle.w > 0.5 && po != 4 && po != 6) R = rx(-0.62) * rz(0.02); // holding the umbrella
      p = R * (p - piv) + piv; n = R * n; }
    if (b == 1) { piv = vec3(0.0, 1.5, 0.0); float nod = po == 2 ? sin(ex * 3.0) * 0.08 : 0.0; R = rx(nod) * ry(sin(ph * 0.25) * 0.05 * st); p = R * (p - piv) + piv; n = R * n; }
    if (gsit && b <= 3) { vec3 hp = vec3(0.0, 0.9, 0.0); mat3 L = rx(-0.22); p = L * (p - hp) + hp; n = L * n; } // torso leans back
    p.y += bob;
    if (seat) p.y -= 0.42;
    if (gsit) p.y -= 0.76;
    if (lie) { mat3 L = rx(-1.5708); p = L * (p - vec3(0.0, 0.9, 0.0)); n = L * n; p.y += 0.13; } // on the back, hips at the origin, head toward -z
  } else if (uKind < 1.5) {
    // dog: diagonal trot, tail wag, head bob; pose 1 = sit, 2 = lie down
    float sw = sin(ph) * 0.55 * st;
    if (b >= 2 && b <= 5) {
      float s = (b == 2 || b == 5) ? sw : -sw;
      vec3 piv = vec3(0.0, 0.48, (b < 4 ? 0.30 : -0.30));
      mat3 R = rx(s);
      if (pose > 0.5 && pose < 1.5 && b >= 4) R = rx(1.2);
      if (pose > 1.5) R = rx(b < 4 ? -1.35 : 1.35);
      p = R * (p - piv) + piv; n = R * n;
    }
    if (b == 6) { vec3 piv = vec3(0.0, 0.76, -0.40); mat3 R = ry(sin(ex * 12.0) * 0.55); p = R * (p - piv) + piv; n = R * n; }
    if (b == 1) { vec3 piv = vec3(0.0, 0.82, 0.48); mat3 R = rx(-0.08 * sin(ph * 2.0) * st + (pose > 2.5 ? 0.5 : 0.0)); p = R * (p - piv) + piv; n = R * n; }
    if (pose > 0.5 && pose < 1.5) { if (b != 2 && b != 3) { vec3 piv = vec3(0.0, 0.0, 0.3); p = rx(-0.5) * (p - piv) + piv; } p.y -= 0.08; }
    if (pose > 1.5 && pose < 2.5) p.y -= 0.3;
    p.y += abs(cos(ph)) * 0.03 * st;
  } else {
    // duck: paddle bob, head dip
    p.y += sin(ph * 2.0) * 0.015;
    if (b == 1 && pose > 0.5) { vec3 piv = vec3(0.0, 0.18, 0.1); p = rx(0.9 + 0.3 * sin(ex * 5.0)) * (p - piv) + piv; }
  }
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vec3 N = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n);
  vL = twoTone(N, 1.0) * 1.05;
  int s = int(aSlot + 0.5);
  vCol = s == 0 ? aC0 : (s == 1 || s == 6) ? aC1 : s == 2 ? aC2 : s == 3 ? aC3 : s == 4 ? aC4 : s == 7 ? aC2 * 0.88 : s == 9 ? aC5 * 0.9 + 0.05 : aC5; // beanie / rain hood takes the top (hoodie) colour
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
varying vec3 vCol; varying vec3 vL; varying vec3 vW;
void main(){ vec3 c = sunShadow(vCol * vL, vW, facetLit(vW)); gl_FragColor = vec4(applyFog(c, vW), 1.0); }`;

function InstancedBufferAttributeOnes(n) { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4 + 2] = 1; } return new THREE.InstancedBufferAttribute(a, 4); }

/** A pool of instanced creatures. Call set(i, ...) each frame for live ones, then commit(). */
export class Crowd {
  constructor(geo, max, kind) {
    this.max = max;
    const g = geo.clone();
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.anim.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAnim', this.anim);
    this.style = new InstancedBufferAttributeOnes(max); g.setAttribute('aStyle', this.style);
    this.cols = [];
    for (let k = 0; k < 6; k++) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('aC' + k, a); this.cols.push(a); }
    const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uKind: { value: kind } }, vertexShader: VS, fragmentShader: FS });
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.userData.noCast = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.p = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }
  setStyle(i, longHair, beanie, pack, umbrella = 0) { this.style.setXYZW(i, longHair ? 1 : 0, beanie ? 1 : 0, pack ? 1 : 0, umbrella ? 1 : 0); this.style.needsUpdate = true; }
  setColors(i, cols) { cols.forEach((c, k) => { if (c == null) return; const cc = c.isColor ? c : new THREE.Color(c); this.cols[k].setXYZ(i, cc.r, cc.g, cc.b); this.cols[k].needsUpdate = true; }); }
  set(i, x, y, z, yaw, scale, phase, stride, pose, extra) {
    this.q.setFromAxisAngle(this.up, yaw); this.p.set(x, y, z); this.s.setScalar(scale);
    this.m.compose(this.p, this.q, this.s); this.mesh.setMatrixAt(i, this.m);
    this.anim.setXYZW(i, phase, stride, pose, extra);
  }
  commit(n) { this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.anim.needsUpdate = true; }
}
