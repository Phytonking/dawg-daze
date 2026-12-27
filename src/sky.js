// Physically based sky and light. One atmosphere model (Preetham-style Rayleigh + Mie single scattering, after the
// three.js Sky shader, MIT) drives everything: the sky dome, the sun and sky light that every shader receives
// (shared.js twoTone), the fog/reflection colour (a small sky look-up texture sampled by horizonColor), and the
// exposure the post pass uses. Sun position is the real solar position over Seattle; drizzle blends to a CIE
// overcast sky. Mountain backdrop: Mount Rainier at its true bearing and size, Olympics west, Cascades east.
//
// Units: every light value here is LINEAR and HDR. Shaders work in display (gamma) space, so the uniforms they
// multiply by are pre-encoded (pow 1/2.2) where needed; the post pass linearizes, exposes and tone-maps the frame.
import * as THREE from 'three';
import { U, GLSL_COMMON, rng } from './shared.js';
import { proj } from './data.js';

const LAT = 47.656;
// Time-of-day keys by sun elevation (degrees): only what the physical model can't give: fog distances and how much
// of the night lighting (lamps, lit windows) is on.
const KEYS = [
  { e: -18, fog: [90, 1100], night: 1 },
  { e: -6, fog: [110, 1300], night: 0.85 },
  { e: 0, fog: [130, 1600], night: 0.35 },
  { e: 6, fog: [150, 1900], night: 0 },
  { e: 40, fog: [170, 2300], night: 0 },
];

export const TOD = { hour: 10.5, dayOfYear: 95, rain: 0, sunDir: new THREE.Vector3(), elev: 30, night: 0, exposure: 1 };

export function sunPosition(dayOfYear, hourLocal) {
  // Simple solar position (accurate to ~1 deg); Pacific Daylight Time in spring/summer.
  const dst = dayOfYear > 70 && dayOfYear < 308 ? 1 : 0;
  const g = 2 * Math.PI / 365 * (dayOfYear - 1 + (hourLocal - 12) / 24);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const tz = -8 + dst, lon = -122.31;
  const tst = (hourLocal * 60 + eqt + 4 * lon - 60 * tz);
  const ha = (tst / 4 - 180) * Math.PI / 180;
  const lat = LAT * Math.PI / 180;
  const cz = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const zen = Math.acos(Math.max(-1, Math.min(1, cz)));
  const el = Math.PI / 2 - zen;
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(lat) * Math.cos(zen) - Math.sin(decl)) / (Math.cos(lat) * Math.sin(zen)))));
  az = ha > 0 ? (az + Math.PI) % (2 * Math.PI) : (3 * Math.PI - az) % (2 * Math.PI); // from north, clockwise
  return { el, az, dir: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) };
}

function lerpKeys(e) {
  let a = KEYS[0], b = KEYS[0];
  if (e <= KEYS[0].e) a = b = KEYS[0];
  else if (e >= KEYS.at(-1).e) a = b = KEYS.at(-1);
  else for (let i = 0; i < KEYS.length - 1; i++) if (e >= KEYS[i].e && e <= KEYS[i + 1].e) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const t = a === b ? 0 : (e - a.e) / (b.e - a.e);
  return { fog: [a.fog[0] + (b.fog[0] - a.fog[0]) * t, a.fog[1] + (b.fog[1] - a.fog[1]) * t], night: a.night + (b.night - a.night) * t };
}

// ---------------- atmosphere model (same maths in JS and GLSL) ----------------
const TOTAL_RAYLEIGH = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MIE_CONST = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];
const CUTOFF = 1.70, STEEP = 1.6, EE = 1000; // cutoff ~97 deg zenith: civil twilight lasts until the sun is ~6 deg down
const MIE_G = 0.78;
// Seattle: hazy marine air
const TURBIDITY = 4.2, RAYLEIGH = 1.6, MIE_COEF = 0.006;

function atmosphere(sunDir) {
  const y = Math.max(-1, Math.min(1, sunDir.y));
  const sunE = EE * Math.max(0, 1 - Math.exp(-((CUTOFF - Math.acos(y)) / STEEP)));
  const sunfade = y > 0 ? 1 : Math.exp(y * 6);
  const rc = RAYLEIGH - (1 - sunfade);
  const betaR = TOTAL_RAYLEIGH.map((v) => v * rc);
  const c = 0.2 * TURBIDITY * 10e-18;
  const betaM = MIE_CONST.map((v) => 0.434 * c * v * MIE_COEF);
  return { sunE, betaR, betaM, sunDir: sunDir.clone() };
}
const optical = (cosZ) => { const z = Math.acos(Math.max(0, cosZ)); return 1 / (Math.cos(z) + 0.15 * Math.pow(Math.max(93.885 - z * 180 / Math.PI, 1e-3), -1.253)); };
/** linear in-scattered sky radiance (model units) toward unit direction d */
function skyRadianceJS(A, d) {
  const inv = optical(d.y), sR = 8.4e3 * inv, sM = 1.25e3 * inv;
  const ct = d.x * A.sunDir.x + d.y * A.sunDir.y + d.z * A.sunDir.z;
  const rPhase = (3 / (16 * Math.PI)) * (1 + Math.pow(ct * 0.5 + 0.5, 2));
  const g2 = MIE_G * MIE_G, mPhase = (1 / (4 * Math.PI)) * ((1 - g2) / Math.pow(1 - 2 * MIE_G * ct + g2, 1.5));
  const out = [0, 0, 0];
  const horizonMix = Math.min(1, Math.max(0, Math.pow(1 - A.sunDir.y, 5)));
  for (let i = 0; i < 3; i++) {
    const bR = A.betaR[i], bM = A.betaM[i];
    const Fex = Math.exp(-(bR * sR + bM * sM));
    const ratio = (bR * rPhase + bM * mPhase) / (bR + bM);
    let Lin = Math.pow(A.sunE * ratio * (1 - Fex), 1.5);
    Lin *= 1 + (Math.pow(A.sunE * ratio * Fex, 0.5) - 1) * horizonMix;
    out[i] = Lin * 0.04;
  }
  return out;
}
/** sun colour/irradiance through the atmosphere (model units, before calibration) */
function sunIrradianceJS(A) {
  const inv = optical(A.sunDir.y), sR = 8.4e3 * inv, sM = 1.25e3 * inv;
  return A.betaR.map((bR, i) => A.sunE * Math.exp(-(bR * sR + A.betaM[i] * sM)));
}
// Hemisphere sample directions for sky irradiance (cosine weighted sum)
const HEMI = [];
for (let i = 0; i < 6; i++) for (let j = 0; j < 12; j++) {
  const y = (i + 0.5) / 6, r = Math.sqrt(1 - y * y), a = (j + 0.5) / 12 * Math.PI * 2;
  HEMI.push(new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r));
}
function skyIrradianceJS(A) {
  const s = [0, 0, 0];
  for (const d of HEMI) { const L = skyRadianceJS(A, d); for (let i = 0; i < 3; i++) s[i] += L[i] * d.y; }
  return s.map((v) => v * 2 * Math.PI / HEMI.length); // integral of L cos over the hemisphere (y-stratified: dω = 2π/N per sample, weight cosθ)
}
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// Calibration: on a clear late-spring midday the sun gives 1.35 and the sky 0.30 on a horizontal surface (about the
// real 4-5 : 1 ratio). Everything else follows from the model.
const CAL = (() => {
  const d = new THREE.Vector3(0, Math.sin(55 * Math.PI / 180), -Math.cos(55 * Math.PI / 180));
  const A = atmosphere(d);
  return { sun: 1.35 / (lum(sunIrradianceJS(A)) * d.y), sky: 0.30 / lum(skyIrradianceJS(A)) };
})();

const SKY_GLSL = /* glsl */`
uniform vec3 uAtmBetaR; uniform vec3 uAtmBetaM; uniform float uAtmSunE; uniform vec3 uAtmSun; uniform float uSkyCal;
uniform float uOvercastK; uniform vec3 uOvercastZen; uniform vec3 uNightSky;
float optLen(float cz){ float z = acos(max(cz, 0.0)); return 1.0 / (cos(z) + 0.15 * pow(max(93.885 - z * 57.29578, 1e-3), -1.253)); }
// linear, calibrated sky radiance toward d (clear model blended toward overcast; night sky floor)
vec3 skyRadiance(vec3 d){
  float inv = optLen(d.y);
  vec3 Fex = exp(-(uAtmBetaR * 8.4e3 * inv + uAtmBetaM * 1.25e3 * inv));
  float ct = dot(d, uAtmSun);
  float rPhase = 0.05968310 * (1.0 + pow(ct * 0.5 + 0.5, 2.0));
  float g2 = ${(MIE_G * MIE_G).toFixed(5)};
  float mPhase = 0.07957747 * ((1.0 - g2) / pow(1.0 - 2.0 * ${MIE_G.toFixed(3)} * ct + g2, 1.5));
  vec3 ratio = (uAtmBetaR * rPhase + uAtmBetaM * mPhase) / (uAtmBetaR + uAtmBetaM);
  vec3 Lin = pow(uAtmSunE * ratio * (1.0 - Fex), vec3(1.5));
  Lin *= mix(vec3(1.0), pow(uAtmSunE * ratio * Fex, vec3(0.5)), clamp(pow(1.0 - uAtmSun.y, 5.0), 0.0, 1.0));
  vec3 clear = Lin * 0.04 * uSkyCal;
  // CIE overcast: zenith three times the horizon, no sun direction
  vec3 oc = uOvercastZen * (1.0 + 2.0 * max(d.y, 0.0)) / 3.0;
  return mix(clear, oc, uOvercastK) + uNightSky * (0.6 + 0.4 * max(d.y, 0.0));
}`;

// tileable value noise for the cloud layer (linear filtered + mipmapped, so fBm octaves are smooth)
function cloudNoise() {
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(7177);
  for (let i = 0; i < N * N; i++) { const v = (r() * 255) | 0; d[i * 4] = v; d[i * 4 + 1] = (r() * 255) | 0; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export function createSky(scene, renderer) {
  const atmU = {
    uAtmBetaR: { value: new THREE.Vector3() }, uAtmBetaM: { value: new THREE.Vector3() }, uAtmSunE: { value: 0 }, uAtmSun: { value: new THREE.Vector3(0, 1, 0) },
    uSkyCal: { value: CAL.sky * Math.PI }, /* radiance in the units surfaces are lit in (albedo x irradiance): pi x physical */ uOvercastK: { value: 0 }, uOvercastZen: { value: new THREE.Vector3() }, uNightSky: { value: new THREE.Vector3() },
  };
  const skyU = { ...U, ...atmU, uCloudNoise: { value: cloudNoise() }, uCloudAmt: { value: 0.5 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8000, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${GLSL_COMMON}${SKY_GLSL}
      uniform sampler2D uCloudNoise; uniform float uCloudAmt;
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * texture2D(uCloudNoise, p).r; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 0.31; a *= 0.5; } return s; }
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec3 dd = vec3(d.x, max(d.y, 0.0), d.z);
        vec3 L = skyRadiance(normalize(dd + vec3(0.0, 1e-3, 0.0)));
        float h = d.y;
        // the sun's disc (true angular size) and a tight aureole, both dimmed by the atmosphere and by overcast
        float c = dot(d, uAtmSun);
        float disc = smoothstep(0.99996, 0.99998, c);
        L += uSunLin * (disc * 3200.0 + pow(max(c, 0.0), 900.0) * 6.0) * (1.0 - uOvercastK) * step(0.0, h);
        // clouds: an fBm layer projected onto a flat cloud deck (so they shrink and crowd toward the horizon), lit
        // like white Lambertian surfaces by the same sun and sky as the city; thick parts get darker undersides
        float ca = 0.0;
        if (h > 0.0) {
          vec2 cp = d.xz / (h + 0.035) * 0.11 + vec2(uTime * 0.0009, uTime * 0.0004);
          float n = fbm(cp * 0.16);
          float cov = uCloudAmt;
          ca = smoothstep(1.02 - cov, 1.32 - cov, n) * smoothstep(0.0, 0.10, h);
          float thick = smoothstep(1.1 - cov, 1.55 - cov, n);
          float fwd = pow(max(c, 0.0), 5.0);
          vec3 cloud = (uSkyIrr * 0.95 + uSunLin * (0.30 + 1.3 * fwd) * (1.0 - 0.6 * thick)) * 0.8 * mix(1.0, 0.55, thick);
          L = mix(L, cloud, ca * 0.94);
        }
        // below the horizon (behind the backdrop ridge): haze
        if (h < 0.0) L = skyRadiance(normalize(vec3(d.x, 0.002, d.z))) * 0.85;
        // stars
        if (uNight > 0.05 && h > 0.05) {
          vec2 g = d.xz / (d.y + 0.6) * 260.0;
          float s = ihash(g); float tw = step(0.9972, s) * (0.6 + 0.4 * sin(uTime * 3.0 + s * 60.0));
          L += vec3(0.9, 0.95, 1.0) * tw * 0.012 * smoothstep(0.6, 0.98, uNight) * (1.0 - uOvercastK) * smoothstep(0.05, 0.3, h) * (1.0 - ca);
        }
        gl_FragColor = vec4(pow(max(L, 0.0), vec3(1.0 / 2.2)), 1.0);
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  scene.add(dome);

  // ---- sky look-up texture: gamma-encoded radiance over the upper hemisphere (u = azimuth, v = sqrt(sin elevation)).
  // horizonColor() in every shader samples it for fog (aerial perspective) and reflections, so haze always matches the sky.
  const LW = 128, LH = 32;
  const lut = new THREE.WebGLRenderTarget(LW, LH, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false });
  lut.texture.wrapS = THREE.RepeatWrapping;
  const lutMat = new THREE.ShaderMaterial({
    uniforms: { ...U, ...atmU }, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `${GLSL_COMMON}${SKY_GLSL} varying vec2 vUv;
      void main(){ float a = (vUv.x - 0.5) * 6.2831853; float y = max(vUv.y * vUv.y, 0.002); float r = sqrt(1.0 - y * y);
        vec3 d = vec3(sin(a) * r, y, -cos(a) * r);
        gl_FragColor = vec4(pow(max(skyRadiance(d), 0.0), vec3(1.0 / 2.2)), 1.0); }`,
  });
  const lutGeo = new THREE.BufferGeometry(); lutGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const lutQuad = new THREE.Mesh(lutGeo, lutMat); lutQuad.frustumCulled = false;
  const lutScene = new THREE.Scene(); lutScene.add(lutQuad);
  const lutCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  U.uSkyLut.value = lut.texture;
  let lutKey = '';

  // --- Mountain backdrop (true angular size: from Seattle Rainier rises ~1.5 degrees over the horizon) ---
  const R = 6200;
  const [rx, rz] = proj(46.8529, -121.7604);
  const rainierAz = Math.atan2(rx, -rz); // from north, clockwise
  const rainierDist = Math.hypot(rx, rz);
  const scale = R / rainierDist;
  const ridgeH = (az) => {
    // Olympics (west, az ~ 260-330 deg) and Cascades (east, az ~ 40-140 deg). Heights in metres at radius R.
    const deg = (az * 180 / Math.PI + 360) % 360;
    const bump = (c, w, hgt) => hgt * Math.exp(-((deg - c) ** 2) / (2 * w * w));
    let hh = 12 + 7 * Math.sin(az * 9.0) + 4 * Math.sin(az * 23.0) + 2.5 * Math.sin(az * 61.0);
    hh += bump(295, 28, 105) * (0.75 + 0.25 * Math.sin(az * 41)) * (0.85 + 0.15 * Math.sin(az * 97));
    hh += bump(85, 50, 62) * (0.7 + 0.3 * Math.sin(az * 37)) * (0.85 + 0.15 * Math.sin(az * 89));
    return hh;
  };
  const segs = 512, pos = [], col = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const az = i / segs * Math.PI * 2;
    const x = Math.sin(az) * R, z = -Math.cos(az) * R, hh = ridgeH(az);
    pos.push(x, -80, z, x, hh, z);
    const snow = hh > 85 ? Math.min(1, (hh - 85) / 25) : 0;
    col.push(0.22, 0.27, 0.30, 0.30 + 0.62 * snow, 0.34 + 0.6 * snow, 0.38 + 0.58 * snow);
    if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  rg.setIndex(idx);
  // Rainier: a broad snow cone at its true size
  const peakH = 4392 * scale, baseR = 22000 * scale;
  const cone = [], ccol = [], cidx = [];
  const ring = 64, rings = 10;
  const cx = Math.sin(rainierAz) * R * 0.98, cz = -Math.cos(rainierAz) * R * 0.98;
  const rnd = rng(4392);
  for (let j = 0; j <= rings; j++) {
    const t = j / rings; // 0 base .. 1 top
    for (let i = 0; i < ring; i++) {
      const a = i / ring * Math.PI * 2;
      const rr = baseR * Math.pow(1 - t, 1.25) * (1 + (rnd() - 0.5) * 0.22 * (1 - t)) + (j === rings ? baseR * 0.05 : 0);
      const y = -60 + peakH * (t === 1 ? 1 : (1 - Math.pow(1 - t, 1.7))) * (j === rings ? 1 : 0.97);
      cone.push(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr);
      const snow = t > 0.3 ? 1 : t > 0.18 ? 0.55 + 0.45 * rnd() : 0;
      ccol.push(0.24 + 0.68 * snow, 0.28 + 0.65 * snow, 0.32 + 0.64 * snow);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < ring; i++) { const a = j * ring + i, b = j * ring + (i + 1) % ring, c2 = a + ring, d2 = b + ring; cidx.push(a, c2, b, b, c2, d2); }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cone, 3));
  cg.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 3));
  cg.setIndex(cidx); cg.computeVertexNormals();
  // distant mountains: lit by the same sun and sky, then mostly hidden in ~60-90 km of haze (aerial perspective)
  const backMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uOvercastK: atmU.uOvercastK },
    vertexColors: true, depthWrite: true, side: THREE.DoubleSide,
    vertexShader: `${GLSL_COMMON} varying vec3 vC; varying vec3 vW; varying vec3 vL;
      void main(){ vC = color; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz - modelMatrix[3].xyz;
        vL = twoTone(normalize(normal + vec3(0.0, 0.25, 0.0)), 1.0);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} uniform float uOvercastK; varying vec3 vC; varying vec3 vW; varying vec3 vL;
      void main(){ vec3 hor = horizonColor(vW);
        vec3 c = vC * vL;
        float haze = mix(0.62, 0.97, uOvercastK) - 0.22 * smoothstep(60.0, 260.0, vW.y);
        gl_FragColor = vec4(mix(c, hor, haze), 1.0); }`,
  });
  const back = new THREE.Group();
  const ridge = new THREE.Mesh(rg, backMat); ridge.geometry.computeVertexNormals();
  const rainier = new THREE.Mesh(cg, backMat);
  back.add(ridge, rainier); ridge.renderOrder = -9; rainier.renderOrder = -8;
  ridge.frustumCulled = rainier.frustumCulled = false;
  scene.add(back);

  const enc = (v) => Math.pow(Math.max(v, 0), 1 / 2.2);
  let expoSmooth = 1;
  function update(camera, dt) {
    const s = sunPosition(TOD.dayOfYear, TOD.hour);
    const elDeg = s.el * 180 / Math.PI;
    TOD.elev = elDeg;
    const k = lerpKeys(elDeg);
    const rain = TOD.rain, oc = Math.min(1, rain * 0.95);
    const A = atmosphere(s.dir);
    // ---- light ----
    const sunRaw = sunIrradianceJS(A).map((v) => v * CAL.sun);
    const skyRaw = skyIrradianceJS(A).map((v) => v * CAL.sky);
    // overcast: the sun is diffused into the sky (about a third of the clear-sky total gets through)
    const total = lum(sunRaw) * Math.max(s.dir.y, 0) + lum(skyRaw);
    const ocSky = total * 0.42;
    // night: moonlight (a fixed, quarter-ish moon) and the city-glow sky; fades in as the twilight sky fades out
    const nightK = THREE.MathUtils.smoothstep(-elDeg, 4, 14);
    const moon = [0.030, 0.037, 0.052], nightSky = [0.008, 0.0095, 0.014];
    const sunLin = sunRaw.map((v, i) => v * (1 - oc) * (elDeg > -4 ? 1 : 0) + moon[i] * nightK * (1 - oc * 0.8));
    const ocCol = [0.92, 0.97, 1.05];
    const skyGrey = lum(skyRaw);
    const skyLin = skyRaw.map((v, i) => (v * 0.75 + skyGrey * 0.25) * (1 - oc) + ocSky * ocCol[i] * oc + nightSky[i] * nightK * 2.2); // a little less blue than the pure model: haze, buildings and trees fill in
    // ground bounce: the ground (~0.18 albedo) reflecting what falls on it
    const gndLin = [0, 1, 2].map((i) => 0.16 * (sunLin[i] * Math.max(s.dir.y, 0.05) + skyLin[i]) * [1.05, 1.0, 0.92][i]);
    U.uSunLin.value.set(...sunLin); U.uSkyIrr.value.set(...skyLin); U.uGndIrr.value.set(...gndLin);
    // light direction: the sun by day, the moon (high, opposite-ish) by night
    const d = elDeg > -4 ? s.dir.clone() : new THREE.Vector3(-s.dir.x, Math.max(0.45, -s.dir.y), -s.dir.z).normalize();
    if (elDeg > -4 && d.y < 0.03) d.y = 0.03;
    d.normalize();
    TOD.sunDir.copy(d); U.uSunDir.value.copy(d);
    // legacy display-space tints for shaders that colour things directly (water, far city, fountains)
    const sl = Math.max(lum(sunLin), 1e-4), kl = Math.max(lum(skyLin), 1e-4);
    U.uSunTint.value.setRGB(...sunLin.map((v) => Math.min(1.1, enc(v / 1.35))));
    U.uShadeMul.value.setRGB(...skyLin.map((v) => Math.min(1, enc(v / 0.3) * 0.7)));
    U.uBounce.value.setRGB(...gndLin.map((v) => enc(v) * 0.2)); U.uSkyAmb.value.setRGB(0, 0, 0);
    // ---- sky model uniforms ----
    atmU.uAtmBetaR.value.set(...A.betaR); atmU.uAtmBetaM.value.set(...A.betaM); atmU.uAtmSunE.value = A.sunE; atmU.uAtmSun.value.copy(s.dir);
    atmU.uOvercastK.value = oc;
    atmU.uOvercastZen.value.set(...ocCol.map((c) => c * ocSky * 1.29 * (1 - nightK * 0.9))); // CIE overcast: zenith = 1.29 x mean
    atmU.uNightSky.value.set(...nightSky.map((v) => v * nightK * 1.6));
    // horizon colours (encoded) for anything that still reads them directly
    const hor = (az) => { const dd = new THREE.Vector3(Math.sin(az), 0.03, -Math.cos(az)).normalize(); const Lc = skyRadianceJS(A, dd).map((v, i) => v * CAL.sky * Math.PI * (1 - oc) + ocSky * ocCol[i] * 1.29 / 3 * oc + nightSky[i] * nightK); return Lc.map(enc); };
    U.uHorizon.value.setRGB(...hor(s.az + Math.PI)); U.uHorizonSun.value.setRGB(...hor(s.az));
    // ---- fog, wetness, night lighting ----
    const fogK = 1 - 0.5 * rain;
    U.uFog.value.set(k.fog[0] * fogK, k.fog[1] * fogK, 0.9 + 0.06 * rain, 0.05 + 0.15 * rain);
    U.uNight.value = Math.max(k.night, rain * 0.3 * (elDeg < 10 ? 1 : 0));
    U.uWet.value += ((rain > 0.2 ? 1 : 0) - U.uWet.value) * Math.min(1, dt * 0.2);
    TOD.night = k.night;
    // ---- exposure: the eye adapts, but only partly (night stays night, overcast stays a bit grey) ----
    const E = sl * Math.max(s.dir.y, 0.15) * (elDeg > -4 ? 1 : 0.4) + kl;
    const target = Math.min(4.2, Math.max(0.55, Math.pow(1.4 / Math.max(E, 1e-4), 0.62)));
    expoSmooth += (target - expoSmooth) * Math.min(1, dt * 1.5 + (expoSmooth === 1 ? 1 : 0));
    TOD.exposure = expoSmooth;
    skyU.uCloudAmt.value = 0.42 + 0.5 * rain; // coverage: scattered cumulus on a dry day, closed deck in drizzle
    // ---- re-render the sky LUT when the sun or weather changed ----
    const key = `${s.dir.x.toFixed(3)},${s.dir.y.toFixed(3)},${oc.toFixed(2)},${nightK.toFixed(2)}`;
    if (key !== lutKey && renderer) {
      lutKey = key;
      const prev = renderer.getRenderTarget(); renderer.setRenderTarget(lut); renderer.render(lutScene, lutCam); renderer.setRenderTarget(prev);
    }
    dome.position.copy(camera.position);
    back.position.set(camera.position.x, 0, camera.position.z);
  }
  return { update, rainierAz, dome };
}
