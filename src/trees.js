// Trees as instanced crossed alpha cards (the PS2 way) with a low-poly trunk.
// OSM-mapped trees (incl. the Quad's Yoshino cherries) + clustered scatter in lawns, woods and along streets.
import * as THREE from 'three';
import { makeLit, rng, hash2 } from './shared.js';
import { leafCard } from './textures.js';
import { ground } from './data.js';
import { Spatial } from './spatial.js';

function crownGeo(kind) {
  // three vertical cards at 60 deg + a horizontal card, unit size (1 wide, 1 tall), base at y=0
  const g = new THREE.BufferGeometry();
  const pos = [], uv = [], nrm = [], col = [];
  const card = (ang) => {
    const c = Math.cos(ang) * 0.5, s = Math.sin(ang) * 0.5;
    const v = [[-c, 0, -s], [c, 0, s], [c, 1, s], [-c, 1, -s]];
    const t = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]); uv.push(...t[i]); nrm.push(0, 1, 0); const k = 0.6 + 0.4 * v[i][1]; col.push(k, k, k); }
  };
  card(0); card(Math.PI / 3); card(2 * Math.PI / 3);
  if (kind !== 'conifer') {
    const y = 0.55; const v = [[-0.45, y, -0.45], [0.45, y, -0.45], [0.45, y, 0.45], [-0.45, y, 0.45]];
    const t = [[0, 0.15], [1, 0.15], [1, 0.95], [0, 0.95]];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]); uv.push(...t[i]); nrm.push(0, 1, 0); col.push(0.85, 0.85, 0.85); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function buildTrees(scene, world, spatial, quality, season = 'spring', colliders = true) {
  const pts = { decid: [], conifer: [], cherry: [], everg: [] };
  // UW campus tree inventory (UW Facilities BIT): real positions, types and heights. Where it has trees, the
  // OSM trees, scattered groves and generated street trees are dropped so the campus isn't double-planted.
  const uw = world.uwTrees || [], CELL = 30, uwCells = new Set();
  const cellKey = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  for (let i = 0; i < uw.length; i += 5) {
    const x = uw[i] / 10, z = uw[i + 1] / 10, kind = uw[i + 2], h = uw[i + 3] / 10, tint = uw[i + 4];
    uwCells.add(cellKey(x, z));
    if (spatial.buildingAt(x, z) >= 0) continue;
    pts[['decid', 'conifer', 'cherry', 'everg'][kind] || 'decid'].push([x, z, h, tint + 1]);
  }
  const covered = (x, z) => { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (uwCells.has(`${cx + a},${cz + b}`)) return true; return false; };
  // mapped trees
  for (let i = 0; i < world.trees.length; i += 4) {
    const x = world.trees[i] / 10, z = world.trees[i + 1] / 10, s = world.trees[i + 2], h = world.trees[i + 3];
    if (spatial.buildingAt(x, z) >= 0 || covered(x, z)) continue;
    (s === 1 ? pts.conifer : s === 2 ? pts.cherry : pts.decid).push([x, z, h || 0]);
  }
  for (const [x, z, h] of (world.extraTrees || [])) if (!covered(x, z)) pts.decid.push([x, z, h || 0]);
  const r = rng(2024);
  const ok = (x, z, clear = 2) => {
    if (covered(x, z)) return false;
    if (world.isWater && world.isWater(x, z)) return false;
    if (spatial.buildingAt(x, z) >= 0) return false;
    const nb = spatial.nearestBuilding(x, z, 4); if (nb) return false;
    const rd = spatial.nearRoad(x, z); if (rd.d < clear) return false;
    return true;
  };
  // scatter in lawns, parks and woods: clustered groves
  const dens = quality.treeDensity;
  for (const a of world.areas) {
    if (a.k !== 'grass' && a.k !== 'wood' && a.k !== 'scrub') continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < a.r.length; k += 2) { x0 = Math.min(x0, a.r[k] / 10); x1 = Math.max(x1, a.r[k] / 10); z0 = Math.min(z0, a.r[k + 1] / 10); z1 = Math.max(z1, a.r[k + 1] / 10); }
    const area = (x1 - x0) * (z1 - z0);
    if (area > 4e6) continue;
    const per = a.k === 'wood' ? 70 : a.k === 'scrub' ? 300 : 650;
    const groves = Math.max(0, Math.round(area / per / 6 * dens));
    for (let gI = 0; gI < groves; gI++) {
      const gx = x0 + r() * (x1 - x0), gz = z0 + r() * (z1 - z0);
      if (!Spatial.pip(gx, gz, a.r, 0.1)) continue;
      const n = 2 + (r() * 7 | 0);
      for (let k = 0; k < n; k++) {
        const x = gx + (r() - 0.5) * 22, z = gz + (r() - 0.5) * 22;
        if (!Spatial.pip(x, z, a.r, 0.1) || !ok(x, z)) continue;
        const conifer = a.k === 'wood' ? r() < 0.55 : r() < 0.28; // PNW: plenty of Douglas fir and cedar
        (conifer ? pts.conifer : pts.decid).push([x, z, 0]);
      }
    }
  }
  // street trees along residential streets and The Ave
  for (const rd of world.roads) {
    if (rd.k !== 'road' || rd.w > 12) continue;
    const ave = /University Way|Brooklyn|17th Avenue|NE 4[2-7]th|Northeast 4[0-9]th/.test(rd.n || '');
    const p = rd.p;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i] / 10, z0 = p[i + 1] / 10, x1 = p[i + 2] / 10, z1 = p[i + 3] / 10;
      const L = Math.hypot(x1 - x0, z1 - z0); const nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
      for (let d = 6; d < L; d += ave ? 11 : 14) {
        if (r() > (ave ? 0.8 : 0.45) * dens) continue;
        for (const side of [-1, 1]) {
          const off = rd.w / 2 + 2.2;
          const x = x0 + (x1 - x0) * d / L + nx * off * side, z = z0 + (z1 - z0) * d / L + nz * off * side;
          if (ok(x, z, 0.8)) pts.decid.push([x, z, 0]);
        }
      }
    }
  }

  // landmarks can keep lawns open (e.g. Sylvan Grove)
  const ex = world.treeExclude || [];
  if (ex.length) for (const k of Object.keys(pts)) pts[k] = pts[k].filter(([x, z]) => !ex.some((e) => Math.hypot(x - e.x, z - e.z) < e.r));
  const kinds = {
    decid: { tex: leafCard(season === 'autumn' ? 'autumn' : season === 'winter' ? 'cherryBare' : 'decid'), h: [9, 22], w: 0.78 },
    conifer: { tex: leafCard('conifer'), h: [14, 30], w: 0.42 },
    cherry: { tex: leafCard(season === 'spring' ? 'cherry' : season === 'summer' ? 'decid' : 'cherryBare'), h: [7.5, 10], w: 1.75 },
    everg: { tex: leafCard('decid'), h: [6, 14], w: 0.85 }, // madrone, holly, evergreen magnolia: leafy all year
  };
  const group = new THREE.Group(); group.name = 'trees';
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1, 5, 1, true).translate(0, 0.5, 0);
  const trunkMat = makeLit({ color: 0x5a4636 });
  const allTrunks = [];
  let count = 0;
  for (const [kind, list] of Object.entries(pts)) {
    if (!list.length) continue;
    const K = kinds[kind];
    const mat = makeLit({ map: K.tex, alphaTest: 0.5, side: THREE.DoubleSide, vcol: true, flat: true, wind: true });
    const mesh = new THREE.InstancedMesh(crownGeo(kind), mat, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    list.forEach(([x, z, hTag, tint], i) => {
      const hr = hash2(x * 10, z * 10);
      const h = hTag > 2 ? hTag : K.h[0] + (K.h[1] - K.h[0]) * (kind === 'decid' ? hr * hr * 0.6 + hr * 0.4 : hr); // most mid-size, a few big old planes/oaks
      const w = h * K.w * (0.85 + 0.3 * hash2(z * 7, x * 3));
      const y = ground(x, z);
      const trunkH = kind === 'conifer' ? h * 0.12 : kind === 'cherry' ? h * 0.2 : h * 0.3;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hr * 6.28);
      p.set(x, y + trunkH * 0.8, z); s.set(w, h - trunkH * 0.6, w);
      m.compose(p, q, s); mesh.setMatrixAt(i, m);
      const v = 0.82 + 0.3 * hash2(x * 3, z * 11);
      c.setRGB(v * (0.95 + 0.1 * hr), v, v * (0.95 + 0.1 * (1 - hr)));
      if (kind === 'everg') c.setRGB(v * 0.66, v * 0.74, v * 0.62);
      else if (kind === 'decid' && season !== 'winter' && tint) { // inventory species: 1 default, 2 dark (oak, elm, sycamore), 3 yellow-green (locust, birch, linden)
        if (tint === 2) c.setRGB(v * 0.7, v * 0.76, v * 0.68); else if (tint === 3) c.setRGB(v * 1.1, v * 1.1, v * 0.8);
      } else if (kind === 'decid' && season !== 'winter') { const sp = hash2(x * 13 + 5, z * 17 + 9); // species mix: dark oaks, yellow-green maples/locusts, copper beech / red maple
        if (sp < 0.07) c.setRGB(v * 0.62, v * 0.66, v * 0.62); else if (sp < 0.27) c.setRGB(v * 0.78, v * 0.86, v * 0.8); else if (sp < 0.42) c.setRGB(v * 1.12, v * 1.12, v * 0.78); }
      mesh.setColorAt(i, c);
      allTrunks.push(x, y, z, trunkH + 1.2, Math.max(0.8, w * 0.08));
      if (colliders && (kind !== 'conifer' || h > 0)) spatial.addCircle(x, z, 0.35, y + trunkH + 1);
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere();
    group.add(mesh); count += list.length;
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, allTrunks.length / 5);
  { const m = new THREE.Matrix4(); for (let i = 0; i < allTrunks.length; i += 5) { m.makeScale(allTrunks[i + 4], allTrunks[i + 3], allTrunks[i + 4]); m.setPosition(allTrunks[i], allTrunks[i + 1] - 0.2, allTrunks[i + 2]); trunks.setMatrixAt(i / 5, m); } }
  trunks.computeBoundingSphere();
  group.add(trunks);
  // Spring: fallen blossom carpets under the cherries (one instanced alpha decal)
  if (season === 'spring' && pts.cherry.length) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    for (let i = 0; i < 420; i++) { const a = Math.random() * 6.283, d = Math.pow(Math.random(), 0.6) * 30; x.fillStyle = Math.random() < 0.5 ? 'rgba(248,206,220,0.9)' : 'rgba(255,236,242,0.9)'; x.fillRect(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
    const pm = makeLit({ map: t, alphaTest: 0.5, flat: true });
    pm.polygonOffset = true; pm.polygonOffsetFactor = -2;
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const im = new THREE.InstancedMesh(pg, pm, pts.cherry.length); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p0 = new THREE.Vector3();
    pts.cherry.forEach(([x2, z2], i) => { const w = 9 + hash2(x2, z2) * 4; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash2(z2, x2) * 6.28); p0.set(x2, ground(x2, z2) + 0.06, z2); sc.set(w, 1, w); m.compose(p0, q, sc); im.setMatrixAt(i, m); });
    im.computeBoundingSphere(); im.name = 'petals'; group.add(im);
  }
  scene.add(group);
  const culler = new InstanceCuller();
  const crowns = group.children.filter((ch) => ch.isInstancedMesh && ch !== trunks && ch.name !== 'petals');
  for (const ch of group.children) if (ch.isInstancedMesh) culler.add(ch, crowns.includes(ch) ? quality.treeRange || 700 : ch === trunks ? 260 : 220);
  culler.shadowR = quality.shadowCastR || 0;
  // free everything this build made on the GPU (season change rebuilds the trees)
  const dispose = () => {
    scene.remove(group);
    group.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); o.material.uniforms?.map?.value?.dispose(); o.material.dispose(); o.dispose?.(); });
    culler.items.length = 0;
  };
  // crown draw distance (auto quality steps it down); applied at the next culler.update
  const setRange = (r) => { for (const it of culler.items) if (crowns.includes(it.mesh)) it.r2 = r * r; culler.last.set(1e9, 0, 0); };
  return { group, count, cherry: pts.cherry, culler, dispose, setRange };
}

export function buildProps(scene, world) {
  const group = new THREE.Group(); group.name = 'props';
  const kinds = { bench: [], lamp: [], bike: [], bin: [] };
  for (let i = 0; i < world.props.length; i += 3) { const k = world.props[i]; if (kinds[k]) kinds[k].push([world.props[i + 1] / 10, world.props[i + 2] / 10]); }
  // geometries
  const bench = new THREE.Group();
  const wood = new THREE.BoxGeometry(1.8, 0.08, 0.45).translate(0, 0.45, 0);
  const back = new THREE.BoxGeometry(1.8, 0.4, 0.06).translate(0, 0.75, -0.22);
  const leg = new THREE.BoxGeometry(0.08, 0.45, 0.4).translate(-0.8, 0.22, 0);
  const leg2 = leg.clone().translate(1.6, 0, 0);
  const benchGeo = mergeGeos([wood, back, leg, leg2]);
  const lampGeo = mergeGeos([new THREE.CylinderGeometry(0.06, 0.09, 4.2, 6).translate(0, 2.1, 0), new THREE.CylinderGeometry(0.28, 0.18, 0.45, 6).translate(0, 4.35, 0)]);
  const binGeo = new THREE.CylinderGeometry(0.28, 0.25, 0.9, 6).translate(0, 0.45, 0);
  const bikeGeo = mergeGeos([0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.4, 0.04, 3, 6, Math.PI).translate(k * 0.8 - 1.2, 0, 0)));
  const mk = (geo, list, mat, rot = true) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    list.forEach(([x, z], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot ? hash2(x * 10, z * 10) * 6.28 : 0); p.set(x, ground(x, z), z); m.compose(p, q, s); im.setMatrixAt(i, m); });
    im.computeBoundingSphere(); group.add(im); return im;
  };
  mk(benchGeo, kinds.bench, makeLit({ color: 0x6b5540 }));
  mk(lampGeo, kinds.lamp, makeLit({ color: 0x2f4a40, emissive: 0x000000 })); // U District lamp posts are dark green
  mk(binGeo, kinds.bin, makeLit({ color: 0x3a4a3e }));
  mk(bikeGeo, kinds.bike, makeLit({ color: 0x8a8c90 }));
  // lamp glow sprites (visible at night)
  if (kinds.lamp.length) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(0.25, 'rgba(255,190,110,0.5)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(kinds.lamp.length * 3); kinds.lamp.forEach(([x2, z2], i) => { pos[i * 3] = x2; pos[i * 3 + 1] = ground(x2, z2) + 4.2; pos[i * 3 + 2] = z2; });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: t, size: 5, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff });
    const pts = new THREE.Points(geo, mat); pts.name = 'lampGlow'; group.add(pts);
    group.userData.glow = mat;
  }
  scene.add(group);
  const culler = new InstanceCuller();
  for (const ch of group.children) if (ch.isInstancedMesh) culler.add(ch, 180);
  group.userData.culler = culler;
  return group;
}

/** Keep only instances within `radius` of the camera (rebuilt every ~20 m of camera travel). */
export class InstanceCuller {
  constructor() { this.items = []; this.last = new THREE.Vector3(1e9, 0, 0); }
  add(mesh, radius) {
    const n = mesh.count, all = new Float32Array(n * 16), pos = new Float32Array(n * 3), m = new THREE.Matrix4();
    const cols = mesh.instanceColor ? new Float32Array(mesh.instanceColor.array) : null;
    for (let i = 0; i < n; i++) { mesh.getMatrixAt(i, m); m.toArray(all, i * 16); pos[i * 3] = all[i * 16 + 12]; pos[i * 3 + 1] = all[i * 16 + 13]; pos[i * 3 + 2] = all[i * 16 + 14]; }
    mesh.frustumCulled = false;
    this.items.push({ mesh, all, pos, cols, n, r2: radius * radius });
  }
  // shadowR: instances within this radius are written first and their count is left in mesh.userData.shadowCount,
  // so the sun shadow pass (shadows.js) draws only the casters near its map instead of every tree out to the fog
  update(cam, force) {
    if (!force && cam.position.distanceToSquared(this.last) < 400) return;
    this.last.copy(cam.position);
    const cx = cam.position.x, cz = cam.position.z, s2 = this.shadowR ? this.shadowR * this.shadowR : -1;
    for (const it of this.items) {
      const arr = it.mesh.instanceMatrix.array, ca = it.mesh.instanceColor ? it.mesh.instanceColor.array : null; let k = 0;
      const put = (i) => { arr.set(it.all.subarray(i * 16, i * 16 + 16), k * 16); if (ca && it.cols) { ca[k * 3] = it.cols[i * 3]; ca[k * 3 + 1] = it.cols[i * 3 + 1]; ca[k * 3 + 2] = it.cols[i * 3 + 2]; } k++; };
      const d2 = (i) => { const dx = it.pos[i * 3] - cx, dz = it.pos[i * 3 + 2] - cz; return dx * dx + dz * dz; };
      if (s2 > 0 && s2 < it.r2) {
        for (let i = 0; i < it.n; i++) if (d2(i) <= s2) put(i);
        it.mesh.userData.shadowCount = k;
        for (let i = 0; i < it.n; i++) { const d = d2(i); if (d > s2 && d <= it.r2) put(i); }
      } else {
        for (let i = 0; i < it.n; i++) if (d2(i) <= it.r2) put(i);
        delete it.mesh.userData.shadowCount;
      }
      it.mesh.count = k; it.mesh.instanceMatrix.needsUpdate = true; if (ca) it.mesh.instanceColor.needsUpdate = true;
    }
  }
}

export function mergeGeos(list) {
  // minimal non-indexed merge of position/normal/uv
  const pos = [], nrm = [], uv = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array);
    if (g.attributes.uv) uv.push(...g.attributes.uv.array); else uv.push(...new Array(g.attributes.position.count * 2).fill(0));
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}
