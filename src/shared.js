// Shared uniforms, GLSL chunks and the one lit-material factory every mesh uses.
// Lighting is physically based: linear sun / sky / ground-bounce irradiance from the atmosphere model (sky.js).
// Albedos are authored in display (sRGB) space, so shaders return display-encoded HDR colour (albedo x light^(1/2.2));
// the post pass (post.js) linearizes it (^2.2), exposes, adds AO and bloom, and tone-maps (ACES).
import * as THREE from 'three';

THREE.ColorManagement.enabled = false;

export const U = {
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4).normalize() },
  uSunTint: { value: new THREE.Color(1, 0.97, 0.92) },
  uShadeMul: { value: new THREE.Color(0.5, 0.56, 0.68) },
  uBounce: { value: new THREE.Color(0.1, 0.07, 0.04) },
  uSkyAmb: { value: new THREE.Color(0.0, 0.0, 0.0) },
  uSunLin: { value: new THREE.Vector3(1.35, 1.3, 1.2) }, // linear sun irradiance (HDR)
  uSkyIrr: { value: new THREE.Vector3(0.25, 0.3, 0.38) }, // linear sky irradiance on an up-facing surface
  uGndIrr: { value: new THREE.Vector3(0.05, 0.05, 0.045) }, // linear ground bounce on a down-facing surface
  uSkyLut: { value: null }, // sky radiance look-up (sky.js): fog and reflection colour
  uCamPos: { value: new THREE.Vector3() },
  uHorizon: { value: new THREE.Color(0.8, 0.85, 0.9) },
  uHorizonSun: { value: new THREE.Color(0.95, 0.9, 0.82) },
  uFog: { value: new THREE.Vector4(120, 900, 0.92, 0.2) }, // start, end, max, desat
  uNight: { value: 0 },
  uTime: { value: 0 },
  uWet: { value: 0 },
  uWind: { value: 1 },
  uNoise: { value: null },
  uLightMap: { value: null },
  uLightDet: { value: new THREE.Vector4(0, 0, 1, 1) },
  uShadowMap: { value: null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowStr: { value: 0 },
  uShadowTexel: { value: 1 / 2048 },
};

// Fragment-shader only (uses derivatives): sun shadow lookup with 3x3 PCF, faded out at the edge of the shadow box.
export const GLSL_SHADOW = /* glsl */`
uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowStr; uniform float uShadowTexel;
float facetLit(vec3 wp){ vec3 n = normalize(cross(dFdx(wp), dFdy(wp))); return smoothstep(-0.08, 0.28, dot(n, uSunDir)); }
// 12-tap rotated Poisson PCF: soft penumbrae instead of a hard 3x3 box
const vec2 PD[12] = vec2[12](vec2(-0.326,-0.406), vec2(-0.840,-0.074), vec2(-0.696,0.457), vec2(-0.203,0.621), vec2(0.962,-0.195), vec2(0.473,-0.480),
  vec2(0.519,0.767), vec2(0.185,-0.893), vec2(0.507,0.064), vec2(0.896,0.412), vec2(-0.322,-0.933), vec2(-0.792,-0.598));
float shadowAt(vec3 wp, float lit){
  vec4 s = uShadowMat * vec4(wp, 1.0);
  vec3 c = s.xyz;
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float b = 0.0004 + 0.0014 * (1.0 - lit);
  float a = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) * 6.2831853;
  mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  float sum = 0.0;
  for (int i = 0; i < 12; i++) sum += step(c.z - b, texture2D(uShadowMap, c.xy + R * PD[i] * uShadowTexel * 1.8).r);
  vec2 e = min(c.xy, 1.0 - c.xy);
  return mix(1.0, sum / 12.0, smoothstep(0.0, 0.07, min(e.x, e.y)));
}
// Where the sun is blocked, take away the direct-sun share of the light and keep the sky/bounce share.
// 'lit' = how much direct sun the surface gets (0 = already facing away).
vec3 sunShadow(vec3 col, vec3 wp, float lit){
  if (uShadowStr <= 0.0 || lit <= 0.001) return col;
  float s = shadowAt(wp, lit);
  float ny = normalize(cross(dFdx(wp), dFdy(wp))).y;
  vec3 amb = uSkyIrr * (0.5 + 0.5 * ny) + uGndIrr * (0.5 - 0.5 * ny) + 1e-4;
  vec3 keep = pow(amb / (amb + uSunLin * lit * max(uSunDir.y + 0.25, 0.35)), vec3(1.0 / 2.2));
  return col * mix(vec3(1.0), keep, (1.0 - s) * uShadowStr);
}
`;

export const GLSL_COMMON = /* glsl */`
uniform vec3 uSunDir; uniform vec3 uSunTint; uniform vec3 uShadeMul; uniform vec3 uBounce; uniform vec3 uSkyAmb;
uniform vec3 uSunLin; uniform vec3 uSkyIrr; uniform vec3 uGndIrr; uniform sampler2D uSkyLut;
uniform vec3 uCamPos; uniform vec3 uHorizon; uniform vec3 uHorizonSun; uniform vec4 uFog;
uniform float uNight; uniform float uTime; uniform float uWet; uniform float uWind;
uniform sampler2D uLightMap; uniform vec4 uLightDet;
vec3 nightLight(vec3 wp){ return texture2D(uLightMap, (wp.xz - uLightDet.xy) / uLightDet.zw).rgb * uNight; }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// Lamp pools on a lit colour col with albedo a. The light map sums every pool with 'lighter' compositing (lamp rows on
// the Ave, shopfront washes, window spill), so dense areas clip to white; take its intensity through a soft shoulder
// and keep the sodium/LED-warm hue, and turn the blue moonlight down where the warm light dominates (warm + blue
// otherwise sums to a flat lavender white).
vec3 lampLit(vec3 col, vec3 a, vec3 lit){ float i = luma(lit) * 4.0; i /= 1.0 + 0.8 * i;
  return col * (1.0 - 0.6 * clamp(i, 0.0, 1.0)) + a * vec3(1.0, 0.74, 0.46) * i; }
// Per-vertex light: Lambert sun + hemispheric sky (full from above, half on walls) + ground bounce from below.
// Returns a display-space multiplier (linear light ^ 1/2.2) for display-space albedos; ao darkens the ambient part.
vec3 twoTone(vec3 n, float ao){
  float ndl = max(dot(n, uSunDir), 0.0);
  vec3 amb = uSkyIrr * (0.5 + 0.5 * n.y) + uGndIrr * (0.5 - 0.5 * n.y);
  vec3 L = uSunLin * ndl * mix(1.0, ao, 0.4) + amb * ao;
  return pow(L, vec3(1.0 / 2.2));
}
// Sky radiance toward dir (display-encoded HDR), from the atmosphere look-up; below the horizon: the horizon haze.
vec3 horizonColor(vec3 dir){
  vec3 d = normalize(dir + vec3(0.0, 1e-5, 0.0));
  float az = atan(d.x, -d.z) * 0.15915494 + 0.5;
  return texture2D(uSkyLut, vec2(az, sqrt(clamp(d.y, 0.012, 1.0)))).rgb;
}
// Aerial perspective: exponential extinction (uFog.y ~ the distance where the haze is ~95%), thicker low down.
float fogAmount(vec3 wp){
  float d = max(distance(wp, uCamPos) - uFog.x * 0.4, 0.0);
  float hgt = mix(1.25, 0.75, smoothstep(0.0, 120.0, wp.y));
  float f = 1.0 - exp(-d * hgt * 3.0 / uFog.y);
  return min(f, uFog.z);
}
vec3 applyFog(vec3 col, vec3 wp){
  float f = fogAmount(wp);
  vec3 g = vec3(luma(col));
  col = mix(col, g, uFog.w * f);
  return mix(col, horizonColor(wp - uCamPos), f);
}
// Cheap integer hash (no sin()).
float ihash(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 32768); uint h = q.x * 1597334677u ^ q.y * 3812015801u; h = (h ^ (h >> 16)) * 2246822519u; return float(h & 65535u) / 65535.0; }
`;

const VS = /* glsl */`
${GLSL_COMMON}
varying vec3 vWorld; varying vec3 vLight; varying vec2 vUv; varying vec3 vCol; varying float vNy;
#ifdef HAS_AO
attribute float aAO;
#endif
#ifdef HAS_EMIT
attribute float aEmit;
varying float vEmit;
#endif
void main(){
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
#endif
  vec4 w = modelMatrix * p;
#ifdef WIND
  float h = max(position.y, 0.0);
  float g = 0.5 + 0.5 * sin(uTime * 0.7 + w.x * 0.03 + w.z * 0.021);
  w.x += sin(uTime * 1.9 + w.z * 0.2) * 0.04 * h * uWind * (0.4 + g);
  w.z += cos(uTime * 1.6 + w.x * 0.2) * 0.03 * h * uWind * (0.4 + g);
#endif
  vWorld = w.xyz;
  vec3 N = normalize(mat3(modelMatrix) * n);
  float ao = 1.0;
#ifdef HAS_AO
  ao = aAO;
#endif
#ifdef FLATLIGHT
  vLight = twoTone(vec3(0.0, 1.0, 0.0), ao) * 0.92;
#else
  vLight = twoTone(N, ao);
#endif
  vNy = N.y;
  vCol = vec3(1.0);
#ifdef USE_COLOR
  vCol = color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
  vCol *= instanceColor;
#endif
#ifdef HAS_EMIT
  vEmit = aEmit;
#endif
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
uniform vec3 uColor; uniform float uAlphaTest; uniform vec3 uEmissive; uniform vec2 uUvScale;
#ifdef HAS_MAP
uniform sampler2D map;
#endif
#ifdef GRADIENT
uniform vec3 uBottom; uniform vec3 uTop; uniform vec2 uY;
#endif
#ifdef HAS_EMIT
varying float vEmit;
#endif
varying vec3 vWorld; varying vec3 vLight; varying vec2 vUv; varying vec3 vCol; varying float vNy;
void main(){
  vec4 tex = vec4(1.0);
#ifdef HAS_MAP
#ifdef WORLD_UV
  vec2 wuv = abs(vNy) > 0.6 ? vWorld.xz : vec2(vWorld.x + vWorld.z, vWorld.y);
  tex = texture2D(map, wuv * uUvScale);
#else
  tex = texture2D(map, vUv * uUvScale);
#endif
#endif
  if (tex.a < uAlphaTest) discard;
  vec3 albedo = tex.rgb * uColor * vCol;
#ifdef GRADIENT
  albedo *= mix(uBottom, uTop, smoothstep(uY.x, uY.y, vWorld.y));
#endif
  vec3 col = albedo * vLight;
#ifdef FLATLIGHT
  col = sunShadow(col, vWorld, 0.4); // foliage: soft self-shading, no hue shift into purple
#else
  col = sunShadow(col, vWorld, facetLit(vWorld));
#endif
#ifndef FLATLIGHT
  if (abs(vNy) > 0.6) col = lampLit(col, albedo, nightLight(vWorld));
#endif
#ifdef WETTABLE
  col *= 1.0 - 0.18 * uWet;
  if (uWet > 0.01 && vNy > 0.8) { // wet ground pieces (pavers, plazas): grazing-angle sky sheen
    vec3 vd = normalize(uCamPos - vWorld); float fr = pow(1.0 - clamp(vd.y, 0.0, 1.0), 4.0);
    col = mix(col, horizonColor(-vd * vec3(1.0, -1.0, 1.0)) * 0.7, uWet * 0.35 * fr);
  }
#endif
  col = applyFog(col, vWorld);
  vec3 e = uEmissive * uNight;
#ifdef HAS_EMIT
  e += vEmit * vec3(1.0, 0.78, 0.45) * uNight * 1.3;
#endif
  col += e * (1.0 - 0.6 * fogAmount(vWorld));
  gl_FragColor = vec4(col, 1.0);
}`;

/**
 * makeLit — one material model for the whole game.
 * opts: color, map, vcol, alphaTest, side, gradient {bottom, top, y:[y0,y1]}, emissive, wind, ao, emit, worldUv, uvScale, flat
 */
export function makeLit(opts = {}) {
  const defines = {};
  if (opts.map) defines.HAS_MAP = '';
  if (opts.gradient) defines.GRADIENT = '';
  if (opts.wind) defines.WIND = '';
  if (opts.ao) defines.HAS_AO = '';
  if (opts.emit) defines.HAS_EMIT = '';
  if (opts.worldUv) defines.WORLD_UV = '';
  if (opts.flat) defines.FLATLIGHT = '';
  if (opts.wet !== false) defines.WETTABLE = '';
  const uniforms = {
    ...U,
    uColor: { value: new THREE.Color(opts.color ?? 0xffffff) },
    uAlphaTest: { value: opts.alphaTest ?? 0 },
    uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000) },
    uUvScale: { value: new THREE.Vector2(...(opts.uvScale ?? [1, 1])) },
  };
  if (opts.map) uniforms.map = { value: opts.map };
  if (opts.gradient) {
    uniforms.uBottom = { value: new THREE.Color(opts.gradient.bottom) };
    uniforms.uTop = { value: new THREE.Color(opts.gradient.top) };
    uniforms.uY = { value: new THREE.Vector2(...opts.gradient.y) };
  }
  const m = new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: VS, fragmentShader: FS,
    vertexColors: !!opts.vcol, side: opts.side ?? THREE.FrontSide,
    transparent: !!opts.transparent, depthWrite: opts.depthWrite ?? true,
  });
  return m;
}

// Seeded RNG for deterministic scatter.
/** Saturday or Sunday (game.weekday, 0 = Sunday): no lectures, no work hours */
export const isWeekend = (weekday) => weekday === 0 || weekday === 6;
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const hash2 = (x, z) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
