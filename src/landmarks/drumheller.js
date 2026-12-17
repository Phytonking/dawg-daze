// Drumheller Fountain ("Frosh Pond"): a ~60 m round pool with a low concrete coping, a tall central jet and a ring
// of arching jets on a pipe ring, at the head of Rainier Vista (Mount Rainier to the SSE).
// Photos used: Commons "Drumheller fountain and Mount Rainier", "Drumheller Fountain, May 2016".
// Centre and radius from the OSM water polygon (r ~ 29.7 m).
import { Kit, ashlarTex } from './suzzallo.js';

export default {
  name: 'Drumheller Fountain',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, ground, spatial, world, U, GLSL_COMMON } = ctx;
    // centre/radius from the OSM water area, fall back to the projected point
    let cx = 138.2, cz = 248.1, R = 29.7;
    const a = (world.areas || []).find((q) => q.n === 'Drumheller Fountain' || (q.k === 'water' && Math.hypot(q.r[0] / 10 - 110, q.r[1] / 10 - 245) < 8));
    if (a) { let sx = 0, sz = 0; const n = a.r.length / 2; for (let i = 0; i < a.r.length; i += 2) { sx += a.r[i] / 10; sz += a.r[i + 1] / 10; } cx = sx / n; cz = sz / n; let rr = 0; for (let i = 0; i < a.r.length; i += 2) rr += Math.hypot(a.r[i] / 10 - cx, a.r[i + 1] / 10 - cz); R = rr / n; }
    let gy = 1e9; for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; gy = Math.min(gy, ground(cx + Math.cos(t) * (R + 1), cz + Math.sin(t) * (R + 1))); }
    const wy = gy + 0.18, top = gy + 0.5;
    world.fountainWaterY = wy;

    // ---------- basin: coping ring + inner/outer faces + a paved apron
    const st = Kit(THREE); st.uvs = 1 / 2.4; st.frame(cx, 0, cz, 1, 0);
    const SEG = 64;
    const P = (r, y, t) => [Math.sin(t) * r, y, Math.cos(t) * r];
    for (let i = 0; i < SEG; i++) {
      const t0 = i / SEG * Math.PI * 2, t1 = (i + 1) / SEG * Math.PI * 2;
      // outer face (normal outward): bottom at r=R+0.7, going up
      st.color(0xbfb9ad); st.quad(P(R + 0.7, gy - 0.3, t1), P(R + 0.7, gy - 0.3, t0), P(R + 0.7, top, t0), P(R + 0.7, top, t1));
      // coping top (facing up)
      st.color(0xd3cdc0); st.quad(P(R + 0.7, top, t1), P(R + 0.7, top, t0), P(R - 0.35, top, t0), P(R - 0.35, top, t1));
      // inner face (facing the water)
      st.color(0x9c978c); st.quad(P(R - 0.35, top, t1), P(R - 0.35, top, t0), P(R - 0.35, wy - 0.4, t0), P(R - 0.35, wy - 0.4, t1));
      // concrete apron outside the coping (follows the terrain at its outer edge)
      const ga = ground(cx + Math.sin(t0) * (R + 4.5), cz + Math.cos(t0) * (R + 4.5)) + 0.06, gb = ground(cx + Math.sin(t1) * (R + 4.5), cz + Math.cos(t1) * (R + 4.5)) + 0.06;
      st.color(0xb5b0a6); st.quad(P(R + 4.5, gb, t1), P(R + 4.5, ga, t0), P(R + 0.7, Math.max(ga, gy + 0.06), t0), P(R + 0.7, Math.max(gb, gy + 0.06), t1));
    }
    // contact AO at the foot of the coping, following the apron's slope (it is built ~0.06 m over the terrain)
    if (ctx.ao) {
      const ring = []; for (let i = 0; i < 32; i++) { const t = i / 32 * Math.PI * 2; ring.push([cx + Math.sin(t) * (R + 0.7), cz + Math.cos(t) * (R + 0.7)]); }
      const apronY = (x, z) => {
        const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz) || 1, go = ground(cx + dx / r * (R + 4.5), cz + dz / r * (R + 4.5)) + 0.06;
        const gi = Math.max(go, gy + 0.06), f = Math.min(1, Math.max(0, (r - R - 0.7) / 3.8)); return gi + (go - gi) * f;
      };
      ctx.ao.addRing(ring, { y: apronY, w: 1.3, s: 0.8 });
    }
    // pipe ring + central nozzle housing
    st.color(0x55585a);
    const PR = 6.5;
    for (let i = 0; i < 24; i++) { const t0 = i / 24 * Math.PI * 2, t1 = (i + 1) / 24 * Math.PI * 2; const a0 = P(PR, wy + 0.12, t0), a1 = P(PR, wy + 0.12, t1); const b0 = P(PR + 0.25, wy + 0.12, t0), b1 = P(PR + 0.25, wy + 0.12, t1); st.quad(b1, b0, a0, a1); st.quad(P(PR + 0.25, wy - 0.2, t1), P(PR + 0.25, wy - 0.2, t0), b0, b1); }
    st.color(0x8a857c); st.cyl(0, 0, 1.2, 1.0, wy - 0.3, wy + 0.35, 10);

    // ---------- water: flat colour with a sky-gradient sheen and slow ripples (custom, still fogged)
    const water = new THREE.ShaderMaterial({
      uniforms: { ...U, uDeep: { value: new THREE.Color(0x355e70) }, uShallow: { value: new THREE.Color(0x5d8c96) } },
      vertexShader: `${GLSL_COMMON} varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${GLSL_COMMON} uniform vec3 uDeep; uniform vec3 uShallow; varying vec3 vW;
        void main(){
          vec3 V = normalize(vW - uCamPos);
          float fres = pow(1.0 - abs(V.y), 3.0);
          float rip = sin(vW.x * 0.9 + uTime * 1.3) * sin(vW.z * 0.8 - uTime * 1.1) + 0.5 * sin((vW.x + vW.z) * 2.3 + uTime * 2.0);
          vec3 c = mix(uDeep, uShallow, 0.35 + 0.15 * rip);
          vec3 sky = horizonColor(V) * 0.9;
          c = mix(c, sky, clamp(0.15 + 0.6 * fres, 0.0, 0.8));
          c *= mix(vec3(1.0), uSunTint, 0.6) * (0.85 + 0.15 * (1.0 - uNight));
          c *= 1.0 - 0.55 * uNight;
          float d = length(vW.xz - vec2(${cx.toFixed(2)}, ${cz.toFixed(2)}));
          c += vec3(0.9, 0.95, 1.0) * 0.25 * smoothstep(0.35, 0.9, rip) * smoothstep(9.0, 4.0, abs(d - 6.5));
          // night: underwater floods glow cool teal-white, brightest around the jet ring
          c = mix(c, vec3(0.22, 0.6, 0.66) * (0.8 + 0.2 * rip) + vec3(0.3) * smoothstep(9.0, 2.0, d), uNight * 0.75);
          gl_FragColor = vec4(applyFog(c, vW), 1.0);
        }`,
    });
    const wg = new THREE.CircleGeometry(R - 0.3, 48).rotateX(-Math.PI / 2).translate(cx, wy, cz);
    const wm = new THREE.Mesh(wg, water); group.add(wm);

    // ---------- jets: crossed spray cards animated in the shader (scrolling streaks, gentle pulse)
    const sc = document.createElement('canvas'); sc.width = 64; sc.height = 128; const x = sc.getContext('2d');
    let s = 7; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    for (let i = 0; i < 160; i++) { const px = 32 + (r() - 0.5) * 56 * Math.pow(r(), 0.6), py = r() * 128, len = 6 + r() * 26; x.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; x.lineWidth = 1 + r() * 2.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + len); x.stroke(); }
    const sprayT = new THREE.CanvasTexture(sc); sprayT.colorSpace = THREE.NoColorSpace; sprayT.wrapS = sprayT.wrapT = THREE.RepeatWrapping;
    const pos = [], uv = [], ph = [];
    // strip along a path; each strip is two crossed ribbons
    const strip = (pts, w0, w1, phase) => {
      const n = pts.length - 1;
      for (const which of [0, 1]) {
        for (let i = 0; i < n; i++) {
          const pa = pts[i], pb = pts[i + 1];
          let d = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]]; const l = Math.hypot(...d); d = d.map((q) => q / l);
          // side 1: horizontal, perpendicular to the path (or x for vertical paths); side 2: d x side1
          let s1 = Math.hypot(d[0], d[2]) < 0.2 ? [1, 0, 0] : [-d[2], 0, d[0]]; const l1 = Math.hypot(...s1); s1 = s1.map((q) => q / l1);
          const s2 = [d[1] * s1[2] - d[2] * s1[1], d[2] * s1[0] - d[0] * s1[2], d[0] * s1[1] - d[1] * s1[0]];
          const sv = which ? s2 : s1;
          const wa = (w0 + (w1 - w0) * i / n) / 2, wb = (w0 + (w1 - w0) * (i + 1) / n) / 2;
          const A = [pa[0] - sv[0] * wa, pa[1] - sv[1] * wa, pa[2] - sv[2] * wa], B = [pa[0] + sv[0] * wa, pa[1] + sv[1] * wa, pa[2] + sv[2] * wa];
          const C = [pb[0] + sv[0] * wb, pb[1] + sv[1] * wb, pb[2] + sv[2] * wb], D = [pb[0] - sv[0] * wb, pb[1] - sv[1] * wb, pb[2] - sv[2] * wb];
          const v0 = i / n, v1 = (i + 1) / n;
          pos.push(...A, ...B, ...C, ...A, ...C, ...D); uv.push(0, v0, 1, v0, 1, v1, 0, v0, 1, v1, 0, v1);
          for (let k = 0; k < 6; k++) ph.push(phase);
        }
      }
    };
    // central jet: ~11 m column widening and fading at the top
    const cpts = []; for (let i = 0; i <= 6; i++) cpts.push([cx, wy + 0.3 + i / 6 * 11.5, cz]);
    strip(cpts, 1.0, 4.2, 0);
    // a second, shorter crown around it
    for (let k = 0; k < 3; k++) { const t = k / 3 * Math.PI * 2; const p = []; for (let i = 0; i <= 5; i++) { const f = i / 5; p.push([cx + Math.sin(t) * f * 1.2, wy + 0.3 + Math.sin(f * Math.PI * 0.85) * 4.5, cz + Math.cos(t) * f * 1.2]); } strip(p, 0.5, 1.6, 0.3 + k); }
    // ring jets: arcs from the pipe ring leaning inward
    const NJ = 12;
    for (let k = 0; k < NJ; k++) {
      const t = k / NJ * Math.PI * 2, sx0 = Math.sin(t), sz0 = Math.cos(t);
      const p = []; for (let i = 0; i <= 7; i++) { const f = i / 7; const rr = PR - f * 3.6; p.push([cx + sx0 * rr, wy + 0.2 + 4 * 3.0 * f * (1 - f) + f * 0.2, cz + sz0 * rr]); }
      strip(p, 0.35, 1.1, k * 0.7);
    }
    const jg = new THREE.BufferGeometry();
    jg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); jg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); jg.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1));
    jg.computeBoundingSphere();
    const jetMat = new THREE.ShaderMaterial({
      uniforms: { ...U, uSpray: { value: sprayT } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `${GLSL_COMMON} attribute float aPh; varying vec2 vUv; varying vec3 vW; varying float vPh;
        void main(){ vUv = uv; vPh = aPh; vec3 p = position;
          float pulse = 1.0 + 0.05 * sin(uTime * 2.1 + aPh * 3.0);
          p.y = ${wy.toFixed(2)} + (p.y - ${wy.toFixed(2)}) * pulse;
          vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${GLSL_COMMON} uniform sampler2D uSpray; varying vec2 vUv; varying vec3 vW; varying float vPh;
        void main(){
          float a = texture2D(uSpray, vec2(vUv.x, vUv.y * 2.0 - uTime * 1.6 + vPh)).a;
          float core = 1.0 - abs(vUv.x - 0.5) * 2.0;
          a = (a * 0.8 + core * 0.35) * smoothstep(0.0, 0.25, core) * (1.0 - smoothstep(0.7, 1.0, vUv.y)) ;
          vec3 c = vec3(0.92, 0.96, 1.0) * (uSunTint * 0.9 + 0.15) * (1.0 - 0.6 * uNight) + uNight * vec3(0.55, 0.85, 0.9) * (1.0 - vUv.y * 0.7); // lit from below at night
          gl_FragColor = vec4(applyFog(c, vW), a * 0.85);
        }`,
    });
    const jets = new THREE.Mesh(jg, jetMat); jets.renderOrder = 2; group.add(jets);

    const stone = new THREE.Mesh(st.geo(), makeLit({ map: ashlarTex(THREE), vcol: true }));
    group.add(stone);
    [stone, wm, jets].forEach((m) => { m.matrixAutoUpdate = false; m.updateMatrix(); });

    // collision: a ring of walls at the coping so the player can't walk into the pool
    const seg = []; const NS = 40;
    for (let i = 0; i < NS; i++) { const t0 = i / NS * Math.PI * 2, t1 = (i + 1) / NS * Math.PI * 2; seg.push(cx + Math.sin(t0) * (R + 0.6), cz + Math.cos(t0) * (R + 0.6), cx + Math.sin(t1) * (R + 0.6), cz + Math.cos(t1) * (R + 0.6)); }
    spatial.addSegments(seg, top + 1.6);
    return { tris: st.count() + wg.index.count / 3 + pos.length / 9, calls: 3 };
  },
};
