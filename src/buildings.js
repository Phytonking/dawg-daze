// All ordinary buildings: footprints extruded, batched into 256 m chunks (one wall + one roof draw call each),
// drawn by a single facade shader (windows, floor lines, storefronts, cornice, base course, lit windows at night).
import * as THREE from 'three';
import { U, GLSL_COMMON, GLSL_SHADOW, hash2, makeLit } from './shared.js';
const makeLitLocal = () => makeLit({ color: 0xa8a9a6 });
import { facadeAtlas, roofTex, flatRoofTex } from './textures.js';
import { styleFor, NAMED, BY_ID } from './styles.js';

export const SKIP = new Set(); // OSM ids replaced by hand-built landmarks
export const DROP = new Set(); // ...whose footprint collision is also dropped

const WALL_VS = /* glsl */`
${GLSL_COMMON}
attribute vec3 aUV; attribute vec3 aWall; attribute vec3 aTrim; attribute vec4 aF; attribute vec4 aG; attribute vec3 aAwn; attribute vec3 aFrm; attribute vec4 aLow; attribute vec4 aFin; attribute vec3 aBase; attribute vec3 aSur;
varying vec3 vW; varying vec3 vL; varying vec3 vUVv; varying vec3 vWall; varying vec3 vTrim; varying vec4 vF; varying vec4 vG; varying vec3 vN; varying vec3 vAwn; varying vec3 vFrm; varying vec4 vLow; varying vec4 vFin; varying vec3 vBase; varying vec3 vSur;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normal; vL = twoTone(normal, 1.0);
  vUVv = aUV; vWall = aWall; vTrim = aTrim; vF = aF; vG = aG; vAwn = aAwn; vFrm = aFrm; vLow = aLow; vFin = aFin; vBase = aBase; vSur = aSur;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const WALL_FS = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
uniform sampler2D uAtlas;
varying vec3 vW; varying vec3 vL; varying vec3 vUVv; varying vec3 vWall; varying vec3 vTrim; varying vec4 vF; varying vec4 vG; varying vec3 vN; varying vec3 vAwn; varying vec3 vFrm; varying vec4 vLow; varying vec4 vFin; varying vec3 vBase; varying vec3 vSur;
vec3 atlas(float id, vec2 uv){
  vec2 t = vec2(mod(id, 4.0), floor(id / 4.0));
  vec2 f = fract(uv) * (120.0 / 128.0) + 4.0 / 128.0;
  vec2 duvx = dFdx(uv) * (120.0/128.0) / vec2(4.0, 2.0), duvy = dFdy(uv) * (120.0/128.0) / vec2(4.0, 2.0);
  return textureGrad(uAtlas, (t + f) / vec2(4.0, 2.0), duvx, duvy).rgb;
}
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(ihash(i), ihash(i + vec2(1.0, 0.0)), f.x), mix(ihash(i + vec2(0.0, 1.0)), ihash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  float u = vUVv.x, v = vUVv.y, L = vUVv.z;
  float floorH = vF.x, winW = vF.y, bay = vF.z, tile = vF.w;
  float ground = vG.x, H = vG.z, wstyle = vG.w, seed = vG.y;
  vec3 wall = vWall * atlas(tile, vec2(u, v) / (tile < 0.5 || tile > 5.5 ? 2.2 : 3.2));
  if (vLow.a > 0.0 && v < vLow.a) wall = vLow.rgb * atlas(tile, vec2(u, v) / 2.2) * 1.15;
  // storefront strips: each ~11 m bay is its own shop with its own paint (The Ave, UVillage)
  if (ground > 0.5 && ground < 1.5 && L > 20.0) {
    float sh = ihash(vec2(floor(u / 11.0), seed * 37.0));
    vec3 paint = sh < 0.17 ? vec3(0.86, 0.84, 0.79) : sh < 0.33 ? vec3(0.22, 0.32, 0.5) : sh < 0.5 ? vec3(0.27, 0.45, 0.42) : sh < 0.67 ? vec3(0.62, 0.36, 0.27) : sh < 0.83 ? vec3(0.32, 0.33, 0.35) : vec3(0.8, 0.7, 0.45);
    float k = sh > 0.12 ? 0.6 : 0.0;
    wall = mix(wall, paint * atlas(4.0, vec2(u, v) / 3.2) * 1.12, k);
    // a thin pilaster between shops
    if (fract(u / 11.0) < 0.035) wall = vTrim * 0.9;
  }
  vec3 col = wall;
  float emit = 0.0;
  // weathering mottle (every material) and, up close, a fine grain so brick/stone/concrete don't go flat
  float camD = distance(vW, uCamPos), nearK = 1.0 - smoothstep(10.0, 40.0, camD);
  col *= 0.93 + 0.13 * (vnoise(vec2(u, v) * 0.42 + seed * 17.0) * 0.65 + vnoise(vec2(u * 1.3, v * 2.1) + seed * 5.0) * 0.35);
  if (nearK > 0.0) col *= 1.0 + (ihash(floor(vec2(u, v) * 22.0) + seed * 3.0) - 0.5) * 0.11 * nearK;
  // base course and cornice
  float isBase = step(v, 0.7);
  float isCornice = step(H - 0.55, v);
  float bandB = step(H - 0.9, v) * (1.0 - isCornice);
  // windows
  float fi = floor(v / floorH), fv = fract(v / floorH);
  float bi = floor(u / bay), bu = fract(u / bay);
  bool inside = u > 0.0 && u < L && v > 0.8 && v < H - 0.9 && !(wstyle > 4.5 && !(ground > 0.5 && v < 4.3));
  float win = 0.0, frame = 0.0, surround = 0.0, wy01 = 0.0, sillStreak = 0.0;
  if (inside) {
    float y0 = 0.30, y1 = 0.84, hw = winW * 0.5;
    if (wstyle > 1.5 && wstyle < 2.5) { y0 = 0.16; y1 = 0.9; }             // tall gothic
    if (wstyle > 0.5 && wstyle < 1.5) { hw = 0.47; y0 = 0.34; y1 = 0.8; }   // ribbon
    if (wstyle > 3.5) { hw = 0.08; y0 = 0.25; y1 = 0.85; }                  // slits
    float wx = step(0.5 - hw, bu) * step(bu, 0.5 + hw);
    float wy = step(y0, fv) * step(fv, y1);
    win = wx * wy;
    float fx = step(0.5 - hw - 0.04, bu) * step(bu, 0.5 + hw + 0.04), fy = step(y0 - 0.05, fv) * step(fv, y1 + 0.04);
    frame = fx * fy * (1.0 - win);
    if (vSur.r >= 0.0) {
      float sx = step(0.5 - hw - 0.11, bu) * step(bu, 0.5 + hw + 0.11), sy = step(y0 - 0.1, fv) * step(fv, y1 + 0.09);
      float sill = step(0.5 - hw - 0.15, bu) * step(bu, 0.5 + hw + 0.15) * step(y0 - 0.16, fv) * step(fv, y0 - 0.05);
      surround = max(sx * sy * (1.0 - fx * fy), sill);
    }
    wy01 = clamp((fv - y0) / (y1 - y0), 0.0, 1.0);
    // dirty runoff streaks washing down from each sill
    if (wstyle < 2.5 && ground < 0.5) { float below = y0 - 0.05 - fv; sillStreak = step(abs(bu - 0.5), hw + 0.06) * step(0.0, below) * (1.0 - smoothstep(0.0, 0.3 + 0.25 * ihash(vec2(bi, fi + seed)), below)) * step(0.35, ihash(vec2(floor(bu * 14.0) + bi * 14.0, fi + seed * 3.0))); }
    if (wstyle > 2.5 && wstyle < 3.5) { float mull = step(fract(u / 1.6), 0.06); float span = step(fv, 0.16); win = clamp(1.0 - mull - span, 0.0, 1.0); frame = mull * (1.0 - span); surround = span; }
    // tall gothic: pointed head via a narrowing at the top of the opening
    // (with stone surrounds the corners the arch cuts away are cut-stone spandrels, as on Savery / Smith / Gowen, not brick)
    if (wstyle > 1.5 && wstyle < 2.5) { float top = smoothstep(0.75, 0.9, fv); float keep = step(abs(bu - 0.5), hw * (1.0 - top * 0.9)); if (vSur.r >= 0.0) surround = max(surround, win * (1.0 - keep)); win *= keep; }
    // mullion cross
    win *= 1.0 - step(abs(bu - 0.5), 0.012) * step(wstyle, 2.5);
    // storefront ground floor
    if (ground > 0.5 && v < 4.3) {
      float sf = step(0.9, v) * step(v, 3.2) * (1.0 - step(fract(u / 4.0), 0.06));
      win = sf; frame = 1.0 - sf;
      if (ground < 1.5 && v > 3.25 && v < 4.1) { // awning band
        float hue = ihash(vec2(floor(u / 8.0), seed * 97.0));
        vec3 aw = hue < 0.25 ? vec3(0.45, 0.18, 0.55) : hue < 0.5 ? vec3(0.62, 0.16, 0.14) : hue < 0.75 ? vec3(0.12, 0.36, 0.26) : vec3(0.15, 0.22, 0.42);
        if (vAwn.r >= 0.0) aw = vAwn;
        col = aw * (fract(u * 1.0) < 0.5 ? 1.0 : 0.85); win = 0.0; frame = 0.0;
      }
    }
  }
  vec3 trim = vTrim;
  col = mix(col, trim, max(isCornice, bandB * 0.6));
  col = mix(col, vBase.r >= 0.0 ? vBase : trim, isBase * 0.85);
  // floor lines on brick / stone
  if (inside && (tile < 1.5) && fv < 0.04 && fi > 0.5 && ground < 0.5) col = mix(col, trim, 0.55);
  col = mix(col, vSur.r >= 0.0 ? vSur : (wstyle > 2.5 && wstyle < 3.5 ? trim * 0.9 : col), surround);
  col = mix(col, (vFrm.r >= 0.0 ? vFrm : trim) * 0.95, frame);
  if (vFin.a > 0.0 && v > 0.9 && v < H - 0.3) { float fp = fract(u / vFin.a); float fin = step(fp, 0.22); col = mix(col, vFin.rgb, fin); win *= 1.0 - fin; }
  // weathering: splash-back grime at the foot, runoff streaks from the cornice line, streaks under sills
  float sc = ihash(vec2(floor(u * 1.6), seed * 11.0));
  float runoff = smoothstep(0.6, 1.0, sc) * exp(-max(H - 0.6 - v, 0.0) / (1.5 + 5.0 * ihash(vec2(floor(u * 1.6), seed + 2.0))));
  float splash = (1.0 - smoothstep(0.0, 1.4, v)) * (0.55 + 0.45 * vnoise(vec2(u * 0.9, seed * 7.0)));
  col *= 1.0 - clamp(0.11 * splash + 0.12 * runoff * (1.0 - isCornice) + 0.10 * sillStreak, 0.0, 0.24) * (1.0 - win);
  // glass: dark tinted, slight sky gradient
  vec3 V = normalize(vW - uCamPos);
  float fres = pow(1.0 - abs(dot(V, vN)), 2.0);
  float gd = smoothstep(40.0, 450.0, distance(vW, uCamPos));
  vec3 glass = mix(vec3(0.16, 0.19, 0.22), horizonColor(V) * 0.75, clamp(0.22 + 0.5 * fres + 0.3 * gd, 0.0, 0.85));
  // lit windows at night
  float lit = step(0.52, ihash(vec2(bi + seed * 13.0, fi + seed * 7.0)));
  float shop = ground > 0.5 && v < 3.3 ? 1.0 : 0.0;
  emit = win * max(lit, shop) * uNight;
  if (wstyle > 2.5 && wstyle < 3.5) glass = mix(glass, horizonColor(V) * 0.9 + vec3(0.02, 0.03, 0.05), 0.42) * (0.92 + 0.12 * ihash(vec2(bi, fi + seed * 3.0)));
  else if (shop < 0.5) { // daytime pane variety: blinds part-way down, the odd sky-mirror pane, a few offices lit inside
    float wh = ihash(vec2(bi * 1.7 + seed * 5.0, fi * 3.1 + seed));
    float drop = wh < 0.3 ? mix(0.2, 0.95, ihash(vec2(bi + seed, fi * 7.0 + 1.0))) : 0.0;
    vec3 blind = ihash(vec2(seed, 3.0)) < 0.5 ? vec3(0.80, 0.76, 0.66) : vec3(0.70, 0.73, 0.76);
    blind *= 0.8 - 0.1 * step(0.5, fract(wy01 * 14.0)) * (1.0 - smoothstep(20.0, 70.0, camD));
    glass = mix(glass, blind * mix(0.75, 1.05, lit * uNight), step(1.0 - drop, wy01) * (1.0 - 0.6 * gd));
    if (wh > 0.88) glass = mix(glass, horizonColor(reflect(V, vN)) * 0.95, 0.55 * (1.0 - uNight));
    else if (wh > 0.6 && wh < 0.68) glass += vec3(0.07, 0.08, 0.075) * (1.0 - uNight) * (1.0 - gd);
    glass *= 0.86 + 0.28 * ihash(vec2(bi + seed * 3.0, fi + 11.0));
  }
  col = mix(col, glass, win);
  vec3 c = col * vL;
  // ambient occlusion at the foot of walls
  c *= 0.72 + 0.28 * smoothstep(0.0, 2.5, v + 0.3);
  c *= 1.0 - 0.15 * uWet;
  c = sunShadow(c, vW, smoothstep(-0.08, 0.28, dot(normalize(vN), uSunDir))); // interpolated normal: curved walls shade smoothly
  c = applyFog(c, vW);
  float ff = fogAmount(vW);
  c += emit * vec3(1.0, 0.8, 0.52) * mix(0.62, 0.72, shop) * (0.55 + 0.45 * ihash(vec2(floor(u / 1.3), fi + seed * 5.0))) * (1.0 - 0.5 * ff);
  gl_FragColor = vec4(c, 1.0);
}`;

export function buildBuildings(scene, world) {
  const atlas = facadeAtlas();
  const wallMat = new THREE.ShaderMaterial({ uniforms: { ...U, uAtlas: { value: atlas } }, vertexShader: WALL_VS, fragmentShader: WALL_FS });
  const roofMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uRoof: { value: roofTex() }, uFlat: { value: flatRoofTex() } }, vertexColors: true,
    vertexShader: `${GLSL_COMMON} attribute float aPitched; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vP; varying vec2 vR;
      attribute vec2 aR;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vC = color; vP = aPitched; vR = aR; vL = twoTone(normalize(normal), 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} ${GLSL_SHADOW} uniform sampler2D uRoof; uniform sampler2D uFlat; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vP; varying vec2 vR;
      void main(){ vec3 t = vP > 0.5 ? texture2D(uRoof, vR * 0.4).rgb : texture2D(uFlat, vW.xz * 0.08).rgb;
        vec3 c = sunShadow(vC * t * vL * (1.0 - 0.2 * uWet), vW, facetLit(vW)); gl_FragColor = vec4(applyFog(c, vW), 1.0); }`,
    side: THREE.DoubleSide,
  });

  const CH = 256;
  const chunks = new Map();
  const getChunk = (x, z) => {
    const k = Math.floor(x / CH) + ',' + Math.floor(z / CH);
    if (!chunks.has(k)) chunks.set(k, { w: { pos: [], nrm: [], uv: [], wall: [], trim: [], f: [], g: [], awn: [], frm: [], low: [], fin: [], base: [], sur: [] }, r: { pos: [], nrm: [], col: [], p: [], ruv: [] } });
    return chunks.get(k);
  };
  const tmpC = new THREE.Color(), tmpT = new THREE.Color(), tmpR = new THREE.Color();
  let tris = 0;
  const colliders = [];

  world.buildings.forEach((b, bi) => {
    if (b.hidden) return;
    if (SKIP.has(b.id)) {
      if (!DROP.has(b.id)) for (let i = 0; i < b.r.length; i += 2) { const j = (i + 2) % b.r.length; colliders.push(b.r[i] / 10, b.r[i + 1] / 10, b.r[j] / 10, b.r[j + 1] / 10, b.y + b.h, bi); }
      return;
    }
    const st = styleFor(b, bi);
    // lidar roof levels (b.g): drawn like their outline (same style, colour jitter, bays, shop-floor pad), standing on
    // the roof of the level below (b.sup), and colliding / naming as the outline
    const P = b.g && b.par ? b.par : b, cbi = b.g && b.pbi !== undefined ? b.pbi : bi;
    const ring = []; for (let i = 0; i < b.r.length; i += 2) ring.push([b.r[i] / 10, b.r[i + 1] / 10]);
    let cx = 0, cz = 0; ring.forEach((p) => { cx += p[0]; cz += p[1]; }); cx /= ring.length; cz /= ring.length;
    const ch = getChunk(cx, cz);
    const seed = hash2(P.r[0] * 3, P.r[1] * 7);
    // per-building colour jitter so blocks of the same archetype differ
    tmpC.setHex(st.wall).multiplyScalar(0.92 + seed * 0.16);
    if (P.bc && !(P.n && NAMED[P.n]) && !BY_ID[P.id]) { try { tmpC.set(P.bc); } catch { /* bad tag */ } }
    tmpT.setHex(st.trim);
    // storefront buildings on a slope: put the shop floor at street level (lowest ground), not the median pad
    const pad = st.ground === 1 && b.y - b.y0 > 0.8 ? b.y0 + 0.15 : b.y;
    const top = pad === b.y ? b.y + b.h : Math.max(pad + b.h, b.y + 2.5);
    const base = b.g && b.sup && b.sup._top !== undefined ? b.sup._top : b.mh ? b.y + b.mh : b.y0 - 0.6;
    b._top = top;
    const H = top - pad; // facade height above the shop floor
    const floorH = st.floor, bay = st.win === 3 ? 1.6 : (b.c === 'house' || b.c === 'greek' ? 3.2 : 2.6 + seed * 0.8);
    const winW = st.win === 0 ? 0.42 + seed * 0.12 : 0.5;
    const hx = (v) => { const c = new THREE.Color(v); return [c.r, c.g, c.b]; };
    const awn = st.awning != null ? hx(st.awning) : [-1, -1, -1], frm = st.frame != null ? hx(st.frame) : [-1, -1, -1];
    const low = st.lowerWall != null ? [...hx(st.lowerWall), st.lowerH || 4.2] : [0, 0, 0, 0];
    const fin = st.fins != null ? [...hx(st.fins), st.finSpacing || 1.6] : [0, 0, 0, 0];
    const bse = st.base != null ? hx(st.base) : [-1, -1, -1];
    const sur = st.surround != null ? hx(st.surround) : [-1, -1, -1];
    const rf = roofStyle(b, st);
    const pitched = rf.roof !== 'flat' && b.hl === undefined && ring.length < 40;
    const W = ch.w;
    const allRings = [ring, ...(b.hl || []).map((h) => { const q = []; for (let i = 0; i < h.length; i += 2) q.push([h[i] / 10, h[i + 1] / 10]); return q; })];
    for (const rg of allRings) {
      const lay = wallLayout(rg, bay);
      for (let i = 0; i < rg.length; i++) {
        const e = lay[i]; if (!e) continue;
        const p = rg[i], q = rg[(i + 1) % rg.length];
        // curved runs (see wallLayout): window bays run on across the facets and normals blend at shared vertices
        const u0 = e.u0, L = e.L, Leff = e.Leff;
        const v0 = base - pad, v1 = H;
        const quad = [[p, v0, u0, e.np], [q, v1, u0 + L, e.nq], [q, v0, u0 + L, e.nq], [p, v0, u0, e.np], [p, v1, u0, e.np], [q, v1, u0 + L, e.nq]];
        for (const [pt, v, u, n] of quad) {
          W.pos.push(pt[0], pad + v, pt[1]); W.nrm.push(n[0], 0, n[1]); W.uv.push(u, v, Leff);
          W.wall.push(tmpC.r, tmpC.g, tmpC.b); W.trim.push(tmpT.r, tmpT.g, tmpT.b);
          W.f.push(floorH, winW, bay, st.tile); W.g.push(st.ground || 0, seed, H, st.win); W.awn.push(...awn); W.frm.push(...frm); W.low.push(...low); W.fin.push(...fin); W.base.push(...bse); W.sur.push(...sur);
        }
        tris += 2;
        colliders.push(p[0], p[1], q[0], q[1], top, cbi);
      }
    }
    // Roof
    tmpR.setHex(st.roofC).multiplyScalar(0.9 + seed * 0.2);
    if (P.rc && !(P.n && NAMED[P.n]) && !BY_ID[P.id]) { try { tmpR.set(P.rc); } catch { /* */ } }
    const R = ch.r;
    let roof = null;
    // steep slate roofs (style.pitch, e.g. Tudor-Gothic halls): deeper, steeper skirt that nearly meets at a ridge; falls back to the default skirt
    const steep = () => (rf.pitch && (skirtRoof(ring, top, rf.pitch, 0.49, 9) || skirtRoof(ring, top, rf.pitch, 0.44, 7) || skirtRoof(ring, top, rf.pitch, 0.38, 5.5))) || skirtRoof(ring, top, rf.roof === 'gable' ? 0.75 : 0.6);
    if (pitched) { roof = hipRoof(ring, top, rf.pitch || (rf.roof === 'gable' ? 0.62 : 0.55), b.c === 'house' || b.c === 'greek' ? 0.45 : 0.3, rf.roof === 'gable', rf.rise, rf.ang); if (roof.fill < 0.92) roof = steep(); }
    else if (rf.roof !== 'flat' && !b.hl) roof = steep();
    if (roof) {
      for (let i = 0; i < roof.pos.length; i += 3) { R.pos.push(roof.pos[i], roof.pos[i + 1], roof.pos[i + 2]); R.col.push(tmpR.r, tmpR.g, tmpR.b); R.p.push(1); }
      R.nrm.push(...roof.nrm); R.ruv.push(...roof.uv); tris += roof.pos.length / 9;
      // gable-end / under-eave fill: flat cap at the eave so no hole shows under the hip
      if (!roof.skirt) capFlat(ring, top - 0.02, R, tmpR, 0);
    } else {
      capFlat(ring, top, R, tmpR, 0, b.hl);
      tris += ring.length;
    }
    if (b.mh > 0.5 && !b.g) { const under = tmpR.clone().multiplyScalar(0.6); capFlat(ring, base, R, under, 0, b.hl); }
  });

  // rooftop mechanical units on big flat roofs (one instanced draw call)
  const hv = [];
  world.buildings.forEach((b) => {
    if (b.hidden || SKIP.has(b.id) || b.hp || b.c === 'house' || b.c === 'greek' || b.h < 8) return;
    const st = styleFor(b); if (roofStyle(b, st).roof !== 'flat' || st.hvac === false) return;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < b.r.length; k += 2) { x0 = Math.min(x0, b.r[k] / 10); x1 = Math.max(x1, b.r[k] / 10); z0 = Math.min(z0, b.r[k + 1] / 10); z1 = Math.max(z1, b.r[k + 1] / 10); }
    const area = (x1 - x0) * (z1 - z0); if (area < 500) return;
    const n = Math.min(6, Math.floor(area / 600)); const seed = hash2(b.r[0], b.r[1]);
    for (let i = 0; i < n; i++) {
      const u = hash2(seed * 999 + i, 3), v = hash2(seed * 777 + i, 7);
      const x = x0 + (x1 - x0) * (0.2 + 0.6 * u), z = z0 + (z1 - z0) * (0.2 + 0.6 * v);
      let inside = false; for (let k = 0, j = b.r.length - 2; k < b.r.length; j = k, k += 2) { const xi = b.r[k] / 10, zi = b.r[k + 1] / 10, xj = b.r[j] / 10, zj = b.r[j + 1] / 10; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside; }
      if (!inside) continue;
      if (b.kids && b.kids.some((k) => pipFlat(x, z, k.r))) continue; // under a taller roof level
      hv.push([x, b.y + b.h, z, 2 + u * 4, 1.2 + v * 1.6, 2 + v * 4]);
    }
  });
  if (hv.length) {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), makeLitLocal(), hv.length); const m = new THREE.Matrix4();
    hv.forEach(([x, y, z, sx, sy, sz], i) => { m.makeScale(sx, sy, sz); m.setPosition(x, y, z); im.setMatrixAt(i, m); });
    im.computeBoundingSphere(); im.name = 'rooftops'; scene.add(im);
  }
  const group = new THREE.Group(); group.name = 'buildings';
  const meshes = [];
  for (const [k, c] of chunks) {
    if (c.w.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.w.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(c.w.nrm, 3));
      g.setAttribute('aUV', new THREE.Float32BufferAttribute(c.w.uv, 3));
      g.setAttribute('aWall', new THREE.Float32BufferAttribute(c.w.wall, 3));
      g.setAttribute('aTrim', new THREE.Float32BufferAttribute(c.w.trim, 3));
      g.setAttribute('aF', new THREE.Float32BufferAttribute(c.w.f, 4));
      g.setAttribute('aG', new THREE.Float32BufferAttribute(c.w.g, 4));
      g.setAttribute('aAwn', new THREE.Float32BufferAttribute(c.w.awn, 3));
      g.setAttribute('aFrm', new THREE.Float32BufferAttribute(c.w.frm, 3));
      g.setAttribute('aLow', new THREE.Float32BufferAttribute(c.w.low, 4));
      g.setAttribute('aFin', new THREE.Float32BufferAttribute(c.w.fin, 4));
      g.setAttribute('aBase', new THREE.Float32BufferAttribute(c.w.base, 3));
      g.setAttribute('aSur', new THREE.Float32BufferAttribute(c.w.sur, 3));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, wallMat); m.matrixAutoUpdate = false; group.add(m); meshes.push(m);
    }
    if (c.r.pos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.r.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(c.r.nrm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c.r.col, 3));
      g.setAttribute('aPitched', new THREE.Float32BufferAttribute(c.r.p, 1));
      g.setAttribute('aR', new THREE.Float32BufferAttribute(c.r.ruv, 2));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, roofMat); m.matrixAutoUpdate = false; group.add(m); meshes.push(m);
    }
  }
  scene.add(group);
  return { group, colliders: new Float32Array(colliders), tris, meshes, wallMat };
}

// Roof form: researched per-id / named styles win; otherwise the USGS 3DEP lidar hint from tools/lidar_roofs.py
// (b.lr 'f' flat | 'g' gable | 'h' hip, b.lp pitch, b.lrh measured eave-to-ridge rise, b.la ridge bearing in degrees) beats the archetype.
function roofStyle(b, st) {
  const o = BY_ID[b.id] || (b.pid && BY_ID[b.pid]);
  if (!b.lr || (o && o.roof) || (b.n && NAMED[b.n])) return { roof: st.roof, pitch: st.pitch };
  if (b.lr === 'f') return { roof: 'flat' };
  return { roof: b.lr === 'g' ? 'gable' : 'hip', pitch: b.lp, rise: b.lrh, ang: b.la };
}

// Wall layout for one ring. OSM curves arrive as chains of short facets (the build simplifies outlines to 0.5 m, so a
// curved facade becomes 3-12 m facets turning 3-30 deg each). A vertex is "smooth" when it turns 2-32 deg and a
// neighbouring vertex turns the same way (a lone bend in a straight block stays a crisp corner). Edges joined by smooth
// vertices form one run: windows are laid out over the run's whole length (no re-centred bay per facet, fins and
// window columns keep their rhythm round the curve) and the normal at a smooth vertex is the average of its two
// facets, so the lighting rolls round the curve instead of banding facet by facet.
// Returns per edge { L, u0 (u at the start vertex), Leff (window-band length of the run), np, nq (normals) } or null.
function wallLayout(rg, bay) {
  const n = rg.length, E = [];
  for (let i = 0; i < n; i++) {
    const p = rg[i], q = rg[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
    E.push(L < 0.05 ? null : { L, n: [dz / L, -dx / L], a: Math.atan2(dz, dx) });
  }
  const live = E.map((e, i) => (e ? i : -1)).filter((i) => i >= 0);
  const out = new Array(n).fill(null); if (!live.length) return out;
  const m = live.length;
  // turn at the start vertex of live edge k (between live edge k-1 and k), signed degrees
  const turn = live.map((i, k) => { const a = E[live[(k - 1 + m) % m]], b = E[i]; return ((b.a - a.a) * 180 / Math.PI + 540) % 360 - 180; });
  const bend = (k) => { const t = turn[(k + m) % m]; return Math.abs(t) > 2 && Math.abs(t) < 32 && E[live[(k + m) % m]].L < 26 && E[live[(k - 1 + m) % m]].L < 26 ? Math.sign(t) : 0; };
  const smooth = live.map((_, k) => { const s = bend(k); return s !== 0 && (bend(k - 1) === s || bend(k + 1) === s); });
  // runs of live edges joined by smooth vertices; start after a crisp vertex (or anywhere for a closed curve)
  let s0 = smooth.findIndex((v) => !v); const closed = s0 < 0; if (closed) s0 = 0;
  const runs = []; let cur = null;
  for (let j = 0; j < m; j++) { const k = (s0 + j) % m; if (!cur || !smooth[k] || (closed && j === 0)) { cur = []; runs.push(cur); } cur.push(k); }
  for (const run of runs) {
    const Lrun = run.reduce((a, k) => a + E[live[k]].L, 0);
    const nb = Math.max(1, Math.floor(Lrun / bay)), Leff = nb * bay;
    let u = -(Lrun - Leff) / 2;
    for (let j = 0; j < run.length; j++) {
      const k = run[j], e = E[live[k]];
      const avg = (k2) => { const a = E[live[(k2 - 1 + m) % m]].n, b = E[live[k2]].n, x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
      const kn = (k + 1) % m;
      out[live[k]] = { L: e.L, u0: u, Leff, np: smooth[k] ? avg(k) : e.n, nq: smooth[kn] ? avg(kn) : e.n };
      u += e.L;
    }
  }
  return out;
}

function pipFlat(x, z, r) {
  let c = false;
  for (let k = 0, j = r.length - 2; k < r.length; j = k, k += 2) { const xi = r[k] / 10, zi = r[k + 1] / 10, xj = r[j] / 10, zj = r[j + 1] / 10; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; }
  return c;
}

function capFlat(ring, y, R, col, pitched, holes) {
  const contour = ring.map((p) => new THREE.Vector2(p[0], p[1]));
  const hs = (holes || []).map((h) => { const q = []; for (let i = 0; i < h.length; i += 2) q.push(new THREE.Vector2(h[i] / 10, h[i + 1] / 10)); return q; });
  let tri;
  try { tri = THREE.ShapeUtils.triangulateShape(contour, hs); } catch { return; }
  const all = contour.concat(...hs);
  for (const t of tri) for (const i of t) { R.pos.push(all[i].x, y, all[i].y); R.nrm.push(0, 1, 0); R.col.push(col.r, col.g, col.b); R.p.push(pitched); R.ruv.push(all[i].x, all[i].y); }
}

// Roof for irregular footprints (courtyards, L/T shapes): a sloped skirt rising from every eave edge to an inset
// ring, then a flat (or very low) top. Reads as hipped/slate roofs from the ground at any footprint shape.
function skirtRoof(ring, y, pitch, frac = 0.42, maxD = 5.5) {
  const n = ring.length;
  let minEdge = 1e9; for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; minEdge = Math.min(minEdge, Math.hypot(q[0] - p[0], q[1] - p[1])); }
  // inset distance: limited by the narrowest part of the footprint (approximated by area / half-perimeter)
  let A = 0, Pm = 0; for (let i = 0; i < n; i++) { const p = ring[i], q = ring[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; Pm += Math.hypot(q[0] - p[0], q[1] - p[1]); }
  const width = Math.abs(A / 2) / (Pm / 2);
  const d = Math.max(0.8, Math.min(maxD, width * frac)), rise = d * pitch, over = 0.35;
  const inner = [], outer = [];
  for (let i = 0; i < n; i++) {
    const a = ring[(i - 1 + n) % n], b = ring[i], c = ring[(i + 1) % n];
    const e1 = [b[0] - a[0], b[1] - a[1]], e2 = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    // inward normals for a CCW ring (z south): (-dz, dx)
    const n1 = [-e1[1] / l1, e1[0] / l1], n2 = [-e2[1] / l2, e2[0] / l2];
    let bx = n1[0] + n2[0], bz = n1[1] + n2[1]; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
    const cosH = Math.max(0.35, bx * n1[0] + bz * n1[1]);
    const k = Math.min(d / cosH, d * 2.2);
    inner.push([b[0] + bx * k, b[1] + bz * k]);
    outer.push([b[0] - bx * over / cosH, b[1] - bz * over / cosH]);
  }
  // reject insets that leave the footprint (concave corners) or self-cross: caller falls back to a flat roof
  const inside = (x, z) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const a = ring[i], b = ring[j]; if (((a[1] > z) !== (b[1] > z)) && (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; };
  if (inner.some((p) => !inside(p[0], p[1]))) return null;
  let ia = 0; for (let i = 0; i < n; i++) { const p = inner[i], q = inner[(i + 1) % n]; ia += p[0] * q[1] - q[0] * p[1]; }
  if (ia * A <= 0 || Math.abs(ia) < Math.abs(A) * 0.15) return null;
  const pos = [], nrm = [], uv = [];
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), nn = new THREE.Vector3();
  const tri = (P) => { vA.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]); vB.set(P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]); nn.crossVectors(vB, vA).normalize(); if (nn.y < 0) nn.negate();
    for (const v of P) { pos.push(...v); nrm.push(nn.x, nn.y, nn.z); uv.push(v[0] + v[2], v[1] * 2.2); } };
  const yo = y - over * pitch;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const o0 = [outer[i][0], yo, outer[i][1]], o1 = [outer[j][0], yo, outer[j][1]], i0 = [inner[i][0], y + rise, inner[i][1]], i1 = [inner[j][0], y + rise, inner[j][1]];
    tri([o0, o1, i1]); tri([o0, i1, i0]);
  }
  // top
  try {
    const t = THREE.ShapeUtils.triangulateShape(inner.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const f of t) tri(f.map((k) => [inner[k][0], y + rise, inner[k][1]]));
  } catch { /* degenerate inset */ }
  return { pos, nrm, uv, fill: 1, skirt: true };
}

// Hip (or gable) roof over the footprint's minimum-area oriented rectangle, with an overhang.
function hipRoof(ring, y, pitch, over, gable, rise0, ang) {
  // convex hull
  const pts = ring.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1));
  let best = null;
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i], q = hull[(i + 1) % hull.length];
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]); const c = Math.cos(ang), s = Math.sin(ang);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const h of hull) { const a = h[0] * c + h[1] * s, b = -h[0] * s + h[1] * c; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) best = { area, c, s, a0, a1, b0, b1 };
  }
  let { c, s, a0, a1, b0, b1 } = best;
  let fa = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; fa += p[0] * q[1] - q[0] * p[1]; }
  const fill = Math.abs(fa / 2) / Math.max(1e-6, best.area);
  a0 -= over; a1 += over; b0 -= over; b1 += over;
  // long axis along a
  let swap = false;
  if (b1 - b0 > a1 - a0) { swap = true; }
  // measured ridge bearing: run the ridge along whichever rectangle axis it is closer to
  if (ang !== undefined) { const d = Math.abs(((Math.atan2(s, c) * 180 / Math.PI - ang) % 180 + 270) % 180 - 90); swap = d > 45; }
  const toW = (a, b) => [a * c - b * s, a * s + b * c];
  const La = a1 - a0, Lb = b1 - b0;
  const along = swap ? Lb : La, across = swap ? La : Lb;
  const rise = rise0 ? Math.min(rise0, across / 2 * 1.6) : Math.min(across / 2 * pitch, pitch > 0.9 ? 10 : 6);
  const inset = gable ? 0 : Math.min(across / 2, along / 2);
  // corners in (A along, B across) local frame
  const P = (A, B) => swap ? toW(a0 + B, b0 + A) : toW(a0 + A, b0 + B);
  const c0 = P(0, 0), c1 = P(along, 0), c2 = P(along, across), c3 = P(0, across);
  const r0 = P(inset, across / 2), r1 = P(along - inset, across / 2);
  const V = (p, h) => [p[0], y + h, p[1]];
  const tris = [
    [V(c0, 0), V(c1, 0), V(r1, rise)], [V(c0, 0), V(r1, rise), V(r0, rise)],   // side A
    [V(c2, 0), V(c3, 0), V(r0, rise)], [V(c2, 0), V(r0, rise), V(r1, rise)],   // side B
    [V(c1, 0), V(c2, 0), V(r1, rise)],                                         // end
    [V(c3, 0), V(c0, 0), V(r0, rise)],                                         // end
  ];
  const pos = [], nrm = [], uv = [];
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), n = new THREE.Vector3();
  for (const t of tris) {
    vA.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); vB.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]);
    n.crossVectors(vB, vA).normalize(); if (n.y < 0) n.negate();
    const ex = Math.abs(n.x) > Math.abs(n.z);
    for (const v of t) { pos.push(...v); nrm.push(n.x, n.y, n.z); uv.push(ex ? v[2] : v[0], v[1] * 1.6 + (ex ? v[0] : v[2]) * 0.0); }
  }
  // Rough slope-wise UV: across-the-slope coordinate and height. Good enough for chunky shingles.
  for (let i = 0; i < uv.length; i += 2) uv[i + 1] = pos[(i / 2) * 3 + 1] * 2.2;
  return { pos, nrm, uv, fill };
}
