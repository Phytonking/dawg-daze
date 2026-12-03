// Sky dome, sun, time-of-day table (keyed by real solar elevation over Seattle), clouds, stars,
// and the mountain backdrop: Mount Rainier at its true bearing down Rainier Vista, Olympics west, Cascades east.
import * as THREE from 'three';
import { U, GLSL_COMMON, rng } from './shared.js';
import { proj } from './data.js';

const LAT = 47.656;
const C = (h) => new THREE.Color(h);
// Keys by sun elevation (degrees). Seattle: hazy, cool, soft.
const KEYS = [
  { e: -18, top: C(0x0b1330), mid: C(0x15224a), hor: C(0x2a3a66), horS: C(0x2e3d6a), sun: C(0x48578a), shade: C(0x34437a), bounce: C(0x050608), amb: C(0x141c34), fog: [80, 620], night: 1 },
  { e: -6, top: C(0x1d2a5c), mid: C(0x3b4c86), hor: C(0x8c87b0), horS: C(0xd08a78), sun: C(0x6a6a96), shade: C(0x3e4a7c), bounce: C(0x0a0808), amb: C(0x101428), fog: [90, 700], night: 0.85 },
  { e: 0, top: C(0x3a5ea8), mid: C(0x7f93c4), hor: C(0xe0b9a2), horS: C(0xffb070), sun: C(0xf0a070), shade: C(0x5a6290), bounce: C(0x1a0e06), amb: C(0x0c0c14), fog: [110, 820], night: 0.35 },
  { e: 6, top: C(0x4a78c0), mid: C(0x92b0d8), hor: C(0xe9d2b8), horS: C(0xffd09a), sun: C(0xffcf96), shade: C(0x66739e), bounce: C(0x241408), amb: C(0x080808), fog: [130, 900], night: 0 },
  { e: 18, top: C(0x4f84cc), mid: C(0x8fb6df), hor: C(0xcddbe4), horS: C(0xeee6d4), sun: C(0xfff1dc), shade: C(0x7b88ad), bounce: C(0x1e1408), amb: C(0x060606), fog: [140, 960], night: 0 },
  { e: 40, top: C(0x4d86d0), mid: C(0x8ab6e2), hor: C(0xc8d8e4), horS: C(0xe4e6e2), sun: C(0xfffaf0), shade: C(0x7d8cb2), bounce: C(0x1c140a), amb: C(0x060606), fog: [150, 1000], night: 0 },
];
const OVERCAST = { top: C(0x8c96a4), mid: C(0xa6aeb8), hor: C(0xbfc5cc), horS: C(0xc9ccd0), sun: C(0xc8ccd2), shade: C(0xa2a8b4), bounce: C(0x0a0a0a), amb: C(0x0a0a0c) };

export const TOD = { hour: 10.5, dayOfYear: 95, rain: 0, sunDir: new THREE.Vector3(), elev: 30, night: 0 };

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
  const L = (p) => a[p].clone().lerp(b[p], t);
  return { top: L('top'), mid: L('mid'), hor: L('hor'), horS: L('horS'), sun: L('sun'), shade: L('shade'), bounce: L('bounce'), amb: L('amb'),
    fog: [a.fog[0] + (b.fog[0] - a.fog[0]) * t, a.fog[1] + (b.fog[1] - a.fog[1]) * t], night: a.night + (b.night - a.night) * t };
}

function cloudTexture() {
  const W = 1024, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const r = rng(99);
  x.clearRect(0, 0, W, H);
  for (let k = 0; k < 140; k++) {
    const cx = r() * W, cy = H * (0.25 + r() * 0.6), s = 18 + r() * 46;
    for (let j = 0; j < 9; j++) {
      const px = cx + (r() - 0.5) * s * 3, py = cy + (r() - 0.5) * s * 0.6;
      for (const off of [-W, 0, W]) {
        const g = x.createRadialGradient(px + off, py, 1, px + off, py, s);
        g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.beginPath(); x.ellipse(px + off, py, s * 1.6, s * 0.7, 0, 0, 7); x.fill();
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; // no mips: avoids a seam line where the azimuth wraps (due south)
  return t;
}

export function createSky(scene) {
  const skyU = {
    ...U,
    uSkyTop: { value: new THREE.Color() }, uSkyMid: { value: new THREE.Color() }, uSunColor: { value: new THREE.Color() },
    uClouds: { value: cloudTexture() }, uCloudAmt: { value: 0.55 }, uOvercast: { value: 0 },
  };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8000, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${GLSL_COMMON}
      uniform vec3 uSkyTop, uSkyMid, uSunColor; uniform sampler2D uClouds; uniform float uCloudAmt, uOvercast;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 hor = horizonColor(d);
        vec3 sky = h < 0.16 ? mix(hor, uSkyMid, smoothstep(0.0, 0.16, h)) : mix(uSkyMid, uSkyTop, smoothstep(0.16, 0.85, h));
        float away = 0.5 - 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4));
        sky *= 1.0 - 0.10 * away * smoothstep(0.0, 0.5, h);
        float c = max(dot(d, uSunDir), 0.0);
        sky += uSunColor * (0.22 * pow(c, 8.0) + 0.35 * pow(c, 64.0)) * (1.0 - uOvercast * 0.8);
        sky += uSunColor * smoothstep(0.9993, 0.9996, c) * 2.0 * (1.0 - uOvercast);
        // clouds: painted panorama, coloured from the sky (shade = sky lightened)
        float az = atan(d.x, -d.z) / 6.28318 + 0.5;
        float el = clamp(h / 0.55, 0.0, 1.0);
        vec4 cl = texture2D(uClouds, vec2(az * 2.0 + uTime * 0.0015, 1.0 - el));
        float ca = cl.a * uCloudAmt * smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.5, 1.0, el));
        vec3 cloudCol = mix(mix(uSkyMid, vec3(1.0), 0.65), uSunColor, 0.25 * pow(c, 3.0)) * mix(1.0, 0.45, uNight);
        // golden hour: low sun lights the cloud bottoms pink/orange (strongest toward the sun, lavender-grey away)
        float gh = smoothstep(0.28, 0.03, uSunDir.y) * (1.0 - smoothstep(-0.02, -0.14, uSunDir.y)) * (1.0 - uOvercast);
        vec3 glow = mix(vec3(0.78, 0.58, 0.72), mix(vec3(1.0, 0.52, 0.42), vec3(1.0, 0.76, 0.42), c), smoothstep(0.0, 0.7, c));
        cloudCol = mix(cloudCol, glow * (0.55 + 0.6 * c), gh * (0.45 + 0.5 * c));
        sky = mix(sky, cloudCol, clamp(ca + uOvercast * 0.0, 0.0, 1.0));
        // stars
        if (uNight > 0.05 && h > 0.05) {
          vec2 g = d.xz / (d.y + 0.6) * 220.0;
          float s = ihash(g); float tw = step(0.9965, s) * (0.6 + 0.4 * sin(uTime * 3.0 + s * 60.0));
          sky += vec3(tw) * smoothstep(0.55, 0.95, uNight) * (1.0 - uOvercast) * smoothstep(0.05, 0.3, h);
        }
        sky = mix(sky, mix(uHorizon, uSkyMid, smoothstep(-0.05, 0.5, h)), uOvercast * 0.85);
        gl_FragColor = vec4(sky, 1.0);
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  scene.add(dome);

  // --- Mountain backdrop ---
  const R = 6200;
  const [rx, rz] = proj(46.8529, -121.7604);
  const rainierAz = Math.atan2(rx, -rz); // from north, clockwise
  const rainierDist = Math.hypot(rx, rz);
  const scale = R / rainierDist;
  const ridgeH = (az) => {
    // Olympics (west, az ~ 260-330 deg) and Cascades (east, az ~ 40-140 deg). Heights in metres at radius R.
    const deg = (az * 180 / Math.PI + 360) % 360;
    const bump = (c, w, hgt) => hgt * Math.exp(-((deg - c) ** 2) / (2 * w * w));
    let hh = 18 + 10 * Math.sin(az * 9.0) + 6 * Math.sin(az * 23.0);
    hh += bump(295, 28, 150) * (0.75 + 0.25 * Math.sin(az * 41));
    hh += bump(85, 50, 95) * (0.7 + 0.3 * Math.sin(az * 37));
    return hh;
  };
  const segs = 256, pos = [], col = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const az = i / segs * Math.PI * 2;
    const x = Math.sin(az) * R, z = -Math.cos(az) * R, hh = ridgeH(az);
    pos.push(x, -80, z, x, hh, z);
    const snow = hh > 120 ? 1 : 0;
    col.push(0.35, 0.42, 0.5, snow ? 0.92 : 0.5, snow ? 0.94 : 0.58, snow ? 1 : 0.66);
    if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  rg.setIndex(idx);
  // Rainier: a broad snow cone, true angular size.
  const peakH = 4392 * scale * 2.7, baseR = 22000 * scale * 1.7; // exaggerated ~2.5x, as console-era backdrops were
  const cone = [], ccol = [], cidx = [];
  const ring = 40, rings = 6;
  const cx = Math.sin(rainierAz) * R * 0.98, cz = -Math.cos(rainierAz) * R * 0.98;
  const rnd = rng(4392);
  for (let j = 0; j <= rings; j++) {
    const t = j / rings; // 0 base .. 1 top
    for (let i = 0; i < ring; i++) {
      const a = i / ring * Math.PI * 2;
      const rr = baseR * Math.pow(1 - t, 1.35) * (1 + (rnd() - 0.5) * 0.18 * (1 - t)) + (j === rings ? baseR * 0.04 : 0);
      const y = -60 + peakH * (t === 1 ? 1 : (1 - Math.pow(1 - t, 1.6))) * (j === rings ? 1 : 0.97);
      cone.push(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr);
      const snow = t > 0.28 ? 1 : t > 0.15 ? 0.6 : 0;
      ccol.push(0.38 + 0.6 * snow, 0.44 + 0.54 * snow, 0.52 + 0.48 * snow);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < ring; i++) { const a = j * ring + i, b = j * ring + (i + 1) % ring, c2 = a + ring, d2 = b + ring; cidx.push(a, c2, b, b, c2, d2); }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(cone, 3));
  cg.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 3));
  cg.setIndex(cidx); cg.computeVertexNormals();
  const backMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uSunColor: skyU.uSunColor, uOvercast: skyU.uOvercast },
    vertexColors: true, depthWrite: true, side: THREE.DoubleSide,
    vertexShader: `${GLSL_COMMON} varying vec3 vC; varying vec3 vW; varying float vL;
      void main(){ vC = color; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz - modelMatrix[3].xyz;
        vL = 0.55 + 0.45 * max(dot(normalize(normal), normalize(uSunDir + vec3(0.0,0.3,0.0))), 0.0);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} uniform vec3 uSunColor; uniform float uOvercast; varying vec3 vC; varying vec3 vW; varying float vL;
      void main(){ vec3 hor = horizonColor(vW);
        vec3 c = vC * mix(vec3(0.65,0.72,0.9), uSunTint, vL) ;
        c = mix(c, hor, mix(0.36, 0.92, uOvercast) - 0.14 * smoothstep(100.0, 600.0, vW.y));
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const back = new THREE.Group();
  const ridge = new THREE.Mesh(rg, backMat); ridge.geometry.computeVertexNormals();
  const rainier = new THREE.Mesh(cg, backMat);
  back.add(ridge, rainier); ridge.renderOrder = -9; rainier.renderOrder = -8;
  ridge.frustumCulled = rainier.frustumCulled = false;
  scene.add(back);

  function update(camera, dt) {
    const s = sunPosition(TOD.dayOfYear, TOD.hour);
    const elDeg = s.el * 180 / Math.PI;
    TOD.elev = elDeg;
    const k = lerpKeys(elDeg);
    const rain = TOD.rain;
    const oc = rain * 0.85;
    const mixC = (c, o) => c.lerp(o.clone().multiplyScalar(0.25 + 0.75 * Math.max(0.15, 1 - k.night)), oc);
    mixC(k.top, OVERCAST.top); mixC(k.mid, OVERCAST.mid); mixC(k.hor, OVERCAST.hor); mixC(k.horS, OVERCAST.horS);
    k.sun.lerp(OVERCAST.sun.clone().multiplyScalar(Math.max(0.3, 1 - k.night)), oc); k.shade.lerp(OVERCAST.shade.clone().multiplyScalar(Math.max(0.3, 1 - k.night)), oc);
    // Light comes from the sun by day, the moon (opposite-ish, high) by night.
    const d = elDeg > -4 ? s.dir.clone() : new THREE.Vector3(-s.dir.x, Math.max(0.35, -s.dir.y), -s.dir.z).normalize();
    if (elDeg > -4 && d.y < 0.05) d.y = 0.05;
    d.normalize();
    TOD.sunDir.copy(d);
    U.uSunDir.value.copy(d);
    U.uSunTint.value.copy(k.sun); U.uShadeMul.value.copy(k.shade); U.uBounce.value.copy(k.bounce); U.uSkyAmb.value.copy(k.amb);
    U.uHorizon.value.copy(k.hor); U.uHorizonSun.value.copy(k.horS);
    const fogK = 1 - 0.45 * rain;
    U.uFog.value.set(k.fog[0] * fogK, k.fog[1] * fogK, 0.86 + 0.08 * rain, 0.18 + 0.2 * rain);
    U.uNight.value = Math.max(k.night, rain * 0.3 * (elDeg < 10 ? 1 : 0));
    U.uWet.value += ((rain > 0.2 ? 1 : 0) - U.uWet.value) * Math.min(1, dt * 0.2);
    TOD.night = k.night;
    skyU.uSkyTop.value.copy(k.top); skyU.uSkyMid.value.copy(k.mid);
    skyU.uSunColor.value.copy(k.sun).multiplyScalar(elDeg > -3 ? 1 : 0);
    skyU.uOvercast.value = oc;
    skyU.uCloudAmt.value = 0.68 + 0.3 * rain;
    dome.position.copy(camera.position);
    back.position.set(camera.position.x, 0, camera.position.z);
  }
  return { update, rainierAz, dome };
}
