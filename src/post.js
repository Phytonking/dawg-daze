// Realistic post pipeline. The scene renders at native resolution (times a quality / auto-scale factor) into an HDR
// target with MSAA on capable machines. Shaders write display-encoded HDR colour, so the composite linearizes it
// (^2.2), applies screen-space ambient occlusion (depth-only SAO, half resolution, depth-aware blur), exposure
// (from the atmosphere model, sky.js) and a soft bloom, then tone-maps with ACES and encodes to sRGB with a little
// blue-noise dither against banding. Machines without MSAA get FXAA on the final image.
import * as THREE from 'three';

const FS_QUAD = new THREE.BufferGeometry();
FS_QUAD.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const VS = `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function pass(fs, uniforms) {
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(FS_QUAD, m); mesh.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(mesh);
  return { m, sc };
}
const LIN = `vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }`;
const VIEWPOS = `uniform sampler2D tDepth; uniform mat4 projInv;
  vec3 viewPos(vec2 uv){ float d = texture2D(tDepth, uv).r; vec4 p = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.opts = { pr: 1, msaa: 0, ao: true };
    this.makeScene();
    this.b1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.b2 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.a1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.a2 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.ldr = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false });
    // bright pass on the exposed linear image
    this.bright = pass(`uniform sampler2D t; uniform float expo; varying vec2 vUv; ${LIN}
      void main(){ vec3 c = lin(texture2D(t, vUv).rgb) * expo; float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(min(c * smoothstep(1.1, 3.0, l), vec3(40.0)), 1.0); }`, { t: { value: null }, expo: { value: 1 } });
    this.blur = pass(`uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
        c += (texture2D(t, vUv + dir * 1.38).rgb + texture2D(t, vUv - dir * 1.38).rgb) * 0.316;
        c += (texture2D(t, vUv + dir * 3.23).rgb + texture2D(t, vUv - dir * 3.23).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, dir: { value: new THREE.Vector2() } });
    // SAO (Alchemy-style) from depth only: view-space position from depth, normal from its derivatives
    this.sao = pass(`${VIEWPOS} uniform vec2 res; uniform float projScale; uniform float radius; varying vec2 vUv;
      void main(){
        float d0 = texture2D(tDepth, vUv).r; if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
        vec3 P = viewPos(vUv);
        vec3 N = normalize(cross(dFdx(P), dFdy(P)));
        float rPx = clamp(radius * projScale / -P.z, 3.0, 70.0);
        float ang = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
        float occ = 0.0;
        for (int i = 0; i < 12; i++) {
          float t = (float(i) + 0.5) / 12.0; float a = ang + t * 6.2831853 * 3.0;
          vec2 o = vec2(cos(a), sin(a)) * rPx * t / res;
          vec3 v = viewPos(vUv + o) - P;
          float vv = dot(v, v);
          occ += max(dot(v, N) + P.z * 0.0015, 0.0) / (vv + 0.02) * (1.0 - smoothstep(radius * radius * 0.6, radius * radius * 1.6, vv));
        }
        float ao = max(0.0, 1.0 - occ * 0.42 / 12.0);
        gl_FragColor = vec4(vec3(ao * ao), 1.0);
      }`, { tDepth: { value: null }, projInv: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, projScale: { value: 500 }, radius: { value: 1.3 } });
    this.aoBlur = pass(`uniform sampler2D t; uniform sampler2D tDepth; uniform vec2 dir; uniform float near; uniform float far; varying vec2 vUv;
      float lz(float d){ float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
      void main(){ float z0 = lz(texture2D(tDepth, vUv).r); float s = 0.0, w = 0.0;
        for (int i = -3; i <= 3; i++) { vec2 uv = vUv + dir * float(i); float z = lz(texture2D(tDepth, uv).r);
          float k = exp(-abs(z - z0) / (0.03 * z0 + 0.05)) * (1.0 - abs(float(i)) / 4.5); s += texture2D(t, uv).r * k; w += k; }
        gl_FragColor = vec4(vec3(s / max(w, 1e-4)), 1.0); }`, { t: { value: null }, tDepth: { value: null }, dir: { value: new THREE.Vector2() }, near: { value: 0.3 }, far: { value: 9000 } });
    this.comp = pass(`uniform sampler2D t; uniform sampler2D bl; uniform sampler2D tAO; uniform float useAO; uniform float expo; uniform float bloomK; uniform float flash;
      varying vec2 vUv; ${LIN}
      // ACES filmic (Stephen Hill's fit of the RRT + ODT)
      vec3 aces(vec3 c){ const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        c = I * c; vec3 a = c * (c + 0.0245786) - 0.000090537; vec3 b = c * (0.983729 * c + 0.4329510) + 0.238081; return clamp(O * (a / b), 0.0, 1.0); }
      void main(){
        vec3 c = lin(texture2D(t, vUv).rgb);
        if (useAO > 0.5) c *= mix(1.0, texture2D(tAO, vUv).r, 0.85);
        c *= expo;
        c += texture2D(bl, vUv).rgb * bloomK;
        c = aces(c * 1.35);
        c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.86); // photographic saturation (game albedos run hot)
        c = pow(c, vec3(1.0 / 2.2));
        vec2 d = vUv - 0.5; c *= 1.0 - dot(d, d) * 0.22;
        c += flash;
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`, { t: { value: null }, bl: { value: null }, tAO: { value: null }, useAO: { value: 0 }, expo: { value: 1 }, bloomK: { value: 0.06 }, flash: { value: 0 } });
    // FXAA 3.11-lite on the final LDR image (when there's no MSAA)
    this.fxaa = pass(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
      void main(){
        vec3 m = texture2D(t, vUv).rgb; float lm = L(m);
        float ln = L(texture2D(t, vUv + vec2(0.0, px.y)).rgb), ls = L(texture2D(t, vUv - vec2(0.0, px.y)).rgb);
        float le = L(texture2D(t, vUv + vec2(px.x, 0.0)).rgb), lw = L(texture2D(t, vUv - vec2(px.x, 0.0)).rgb);
        float mn = min(lm, min(min(ln, ls), min(le, lw))), mx = max(lm, max(max(ln, ls), max(le, lw)));
        if (mx - mn < max(0.0312, mx * 0.125)) { gl_FragColor = vec4(m, 1.0); return; }
        vec2 dir = vec2(-(ln - ls), le - lw);
        float rd = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((ln + ls + le + lw) * 0.03125, 0.0078));
        dir = clamp(dir * rd, -8.0, 8.0) * px;
        vec3 a = 0.5 * (texture2D(t, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(t, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
        vec3 b = a * 0.5 + 0.25 * (texture2D(t, vUv - dir * 0.5).rgb + texture2D(t, vUv + dir * 0.5).rgb);
        float lb = L(b);
        gl_FragColor = vec4((lb < mn || lb > mx) ? a : b, 1.0);
      }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.exposure = 1; this.scale = 1; this.iw = 4; this.ih = 4;
  }
  makeScene() {
    this.scene?.dispose();
    const samples = this.opts.msaa;
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    if (this.iw > 4) this.resize();
  }
  /** quality: { pr: max render pixels per CSS pixel, msaa: 0 | 4, ao: bool } */
  setQuality(q) {
    const msaaChanged = q.msaa !== this.opts.msaa;
    this.opts = { pr: q.pr, msaa: q.msaa, ao: q.ao };
    if (msaaChanged) this.makeScene(); else this.resize();
  }
  resize() {
    const w = this.r.domElement.clientWidth || innerWidth, h = this.r.domElement.clientHeight || innerHeight;
    const pr = Math.min(devicePixelRatio, this.opts.pr) * this.scale;
    const iw = Math.max(64, Math.round(w * pr)), ih = Math.max(64, Math.round(h * pr));
    this.iw = iw; this.ih = ih;
    this.scene.setSize(iw, ih);
    const bw = Math.max(16, iw >> 2), bh = Math.max(16, ih >> 2);
    this.b1.setSize(bw, bh); this.b2.setSize(bw, bh);
    const aw = Math.max(16, iw >> 1), ah = Math.max(16, ih >> 1);
    this.a1.setSize(aw, ah); this.a2.setSize(aw, ah);
    this.ldr.setSize(iw, ih);
    this.r.setPixelRatio(1);
    this.r.setSize(iw, ih, false);
    this.sao.m.uniforms.res.value.set(aw, ah);
    this.fxaa.m.uniforms.px.value.set(1 / iw, 1 / ih);
  }
  render(scene, camera, night) {
    const r = this.r;
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    const expo = this.exposure;
    // bloom
    this.bright.m.uniforms.t.value = this.scene.texture; this.bright.m.uniforms.expo.value = expo;
    r.setRenderTarget(this.b1); r.render(this.bright.sc, this.cam);
    for (let i = 0; i < 2; i++) {
      this.blur.m.uniforms.t.value = this.b1.texture; this.blur.m.uniforms.dir.value.set(1.5 / this.b1.width, 0); r.setRenderTarget(this.b2); r.render(this.blur.sc, this.cam);
      this.blur.m.uniforms.t.value = this.b2.texture; this.blur.m.uniforms.dir.value.set(0, 1.5 / this.b1.height); r.setRenderTarget(this.b1); r.render(this.blur.sc, this.cam);
    }
    // ambient occlusion
    const u = this.comp.m.uniforms;
    u.useAO.value = this.opts.ao ? 1 : 0;
    if (this.opts.ao) {
      const s = this.sao.m.uniforms;
      s.tDepth.value = this.scene.depthTexture; s.projInv.value.copy(camera.projectionMatrixInverse);
      s.projScale.value = camera.projectionMatrix.elements[5] * 0.5 * this.a1.height;
      r.setRenderTarget(this.a1); r.render(this.sao.sc, this.cam);
      const b = this.aoBlur.m.uniforms; b.tDepth.value = this.scene.depthTexture; b.near.value = camera.near; b.far.value = camera.far;
      b.t.value = this.a1.texture; b.dir.value.set(1 / this.a1.width, 0); r.setRenderTarget(this.a2); r.render(this.aoBlur.sc, this.cam);
      b.t.value = this.a2.texture; b.dir.value.set(0, 1 / this.a1.height); r.setRenderTarget(this.a1); r.render(this.aoBlur.sc, this.cam);
      u.tAO.value = this.a1.texture;
    }
    u.t.value = this.scene.texture; u.bl.value = this.b1.texture; u.expo.value = expo;
    u.bloomK.value = 0.05 + night * 0.12;
    if (this.opts.msaa) { r.setRenderTarget(null); r.render(this.comp.sc, this.cam); }
    else {
      r.setRenderTarget(this.ldr); r.render(this.comp.sc, this.cam);
      this.fxaa.m.uniforms.t.value = this.ldr.texture; r.setRenderTarget(null); r.render(this.fxaa.sc, this.cam);
    }
  }
}
