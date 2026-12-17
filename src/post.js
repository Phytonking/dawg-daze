// The "console" look: render at a low internal resolution, add a soft low-res glow, grade per era,
// then upscale. PS2: ~448 lines, nearest upscale, 4x4 ordered dither to ~5-6 bits. PS3: 720 lines, linear, filmic.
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

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const rtOpt = { type: THREE.HalfFloatType, depthBuffer: true, samples: 0 };
    this.scene = new THREE.WebGLRenderTarget(4, 4, rtOpt);
    this.b1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.b2 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.bright = pass(`uniform sampler2D t; uniform float th; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + 0.25, l), 1.0); }`, { t: { value: null }, th: { value: 0.8 } });
    this.blur = pass(`uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
        c += (texture2D(t, vUv + dir * 1.38).rgb + texture2D(t, vUv - dir * 1.38).rgb) * 0.316;
        c += (texture2D(t, vUv + dir * 3.23).rgb + texture2D(t, vUv - dir * 3.23).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, dir: { value: new THREE.Vector2() } });
    this.comp = pass(`uniform sampler2D t; uniform sampler2D bl; uniform float era; uniform float bloomK; uniform vec2 res; uniform float night; uniform float flash;
      varying vec2 vUv;
      float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
        int b[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(b[i]) / 16.0 - 0.5; }
      void main(){
        vec2 uv = vUv;
        vec3 c = texture2D(t, uv).rgb;
        vec3 b = texture2D(bl, uv).rgb;
        c += b * bloomK;
        if (era < 0.5) {
          // PS2: punchy, slightly over-saturated, gentle S-curve, glow already added
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, 1.12);
          c = c / (1.0 + max(c - 1.0, 0.0) * 0.6);
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
          // ordered dither + quantize to ~6 bits
          vec2 px = uv * res;
          c += bayer(px) / 48.0;
          c = floor(c * 48.0 + 0.5) / 48.0;
        } else {
          // PS3: filmic shoulder, mild teal shadows / warm highlights, a touch of desat
          c = c * (1.0 + c / 6.0) / (1.0 + c * 0.9) * 1.32;
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, 0.94);
          c += vec3(-0.012, 0.0, 0.018) * (1.0 - l) + vec3(0.02, 0.008, -0.015) * l;
        }
        // vignette
        vec2 d = uv - 0.5; c *= 1.0 - dot(d, d) * (era < 0.5 ? 0.55 : 0.75);
        c += flash;
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`, { t: { value: null }, bl: { value: null }, era: { value: 0 }, bloomK: { value: 0.5 }, res: { value: new THREE.Vector2() }, night: { value: 0 }, flash: { value: 0 } });
    this.era = 'ps2'; this.lines = 448; this.scale = 1;
  }
  setEra(era, lines) { this.era = era; this.lines = lines; this.resize(); }
  resize() {
    const w = this.r.domElement.clientWidth || innerWidth, h = this.r.domElement.clientHeight || innerHeight;
    // 'lines' is the era's resolution along the SHORT side of the screen, so a portrait phone gets the same pixel
    // budget as landscape (it used to apply to the height: 207x448 in portrait, very chunky).
    const short = Math.min(w, h), dpr = Math.min(devicePixelRatio, 2);
    const n = Math.max(200, Math.round(Math.min(this.lines * this.scale, short * dpr)));
    const iw = Math.round(n * w / short), ih = Math.round(n * h / short);
    this.iw = iw; this.ih = ih;
    this.scene.setSize(iw, ih);
    const bw = Math.max(16, iw >> 2), bh = Math.max(16, ih >> 2);
    this.b1.setSize(bw, bh); this.b2.setSize(bw, bh);
    const filt = this.era === 'ps2' ? THREE.NearestFilter : THREE.LinearFilter;
    this.scene.texture.magFilter = filt; this.scene.texture.minFilter = filt; this.scene.texture.needsUpdate = true;
    this.r.setPixelRatio(1);
    this.r.setSize(w * Math.min(devicePixelRatio, 2), h * Math.min(devicePixelRatio, 2), false);
    this.comp.m.uniforms.res.value.set(iw, ih);
  }
  render(scene, camera, night) {
    const r = this.r;
    r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera);
    // glow
    this.bright.m.uniforms.t.value = this.scene.texture; this.bright.m.uniforms.th.value = this.era === 'ps2' ? 0.78 : 0.85;
    r.setRenderTarget(this.b1); r.render(this.bright.sc, this.cam);
    for (let i = 0; i < 2; i++) {
      this.blur.m.uniforms.t.value = this.b1.texture; this.blur.m.uniforms.dir.value.set(1 / this.b1.width, 0); r.setRenderTarget(this.b2); r.render(this.blur.sc, this.cam);
      this.blur.m.uniforms.t.value = this.b2.texture; this.blur.m.uniforms.dir.value.set(0, 1 / this.b1.height); r.setRenderTarget(this.b1); r.render(this.blur.sc, this.cam);
    }
    const u = this.comp.m.uniforms;
    u.t.value = this.scene.texture; u.bl.value = this.b1.texture; u.era.value = this.era === 'ps2' ? 0 : 1;
    u.bloomK.value = (this.era === 'ps2' ? 0.55 : 0.4) + night * 0.35;
    r.setRenderTarget(null); r.render(this.comp.sc, this.cam);
  }
}
