// Terrain chunks (4 / 8 / 16 / 32 m grids, skirts, far chunks merged) over the walkable region, a coarse outer ring to the horizon,
// a painted land-cover texture (grass, paths, Red Square brick, roads, water), and the lake.
import * as THREE from 'three';
import { U, GLSL_COMMON, GLSL_SHADOW, rng } from './shared.js';
import { ground, heightInfo } from './data.js';
import { groundDetail, waterTex } from './textures.js';

export const PAL = {
  grass: '#5f8f3e', grass2: '#6f9c48', grassDark: '#4f7a34', wood: '#3a5a2c', scrub: '#5f7840', pitch: '#4f9a3c', track: '#a2553f', court: '#5a7a8a',
  sand: '#c9b38f', parking: '#7d7c7a', road: '#4a4a4e', roadEdge: '#8d8a84', walk: '#b9b2a4', mall: '#c4bcac', steps: '#a9a397', gravel: '#b5a283',
  trail: '#59585a', plaza: '#bdb6a8', brick: '#86493c', brickDark: '#6e3a30', water: '#6e6a62', building: '#3c3a36', line: '#e8e2c8',
};

export function buildTerrain(scene, world, quality) {
  const H = heightInfo();
  const [cx0, cz0, cx1, cz1] = world.core.map((v) => v / 10);
  const M = 160;
  const DET = [Math.floor((cx0 - M) / 256) * 256, Math.floor((cz0 - M) / 256) * 256, Math.ceil((cx1 + M) / 256) * 256, Math.ceil((cz1 + M) / 256) * 256];
  const detW = DET[2] - DET[0], detH = DET[3] - DET[1];
  const WATER = world.height.water;

  // ---------------- painted ground ----------------
  const PX = quality.groundTex; // e.g. 4096 desktop, 2048 phone
  const sx = PX / detW, sz = PX / detH;
  const cv = document.createElement('canvas'); cv.width = PX; cv.height = PX;
  const g = cv.getContext('2d');
  const toPx = (x, z) => [(x - DET[0]) * sx, (z - DET[1]) * sz];
  const poly = (r, holes) => {
    g.beginPath();
    const ring = (a) => { for (let i = 0; i < a.length; i += 2) { const [px, pz] = toPx(a[i] / 10, a[i + 1] / 10); i ? g.lineTo(px, pz) : g.moveTo(px, pz); } g.closePath(); };
    ring(r); if (holes) holes.forEach(ring);
  };
  const line = (p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) { const [px, pz] = toPx(p[i] / 10, p[i + 1] / 10); i ? g.lineTo(px, pz) : g.moveTo(px, pz); } };

  g.fillStyle = PAL.grass; g.fillRect(0, 0, PX, PX);
  // macro variation: big soft patches
  const r = rng(5);
  for (let i = 0; i < 900; i++) {
    const x = r() * PX, y = r() * PX, s = (20 + r() * 90) * (PX / 4096);
    const gr = g.createRadialGradient(x, y, 0, x, y, s);
    const c = r() < 0.5 ? 'rgba(40,70,20,0.18)' : 'rgba(140,170,80,0.14)';
    gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  // Off-campus urban blocks read as concrete/yards: lighten the base outside the campus polygon a little.
  g.save(); g.globalAlpha = 0.25; g.fillStyle = '#8c8a7c';
  g.beginPath(); g.rect(0, 0, PX, PX);
  for (const c of world.campus) { for (let i = 0; i < c.length; i += 2) { const [px, pz] = toPx(c[i] / 10, c[i + 1] / 10); i ? g.lineTo(px, pz) : g.moveTo(px, pz); } g.closePath(); }
  g.fill('evenodd'); g.restore();

  const order = { brick: 6.5, grass: 1, scrub: 1, wood: 2, sand: 2, parking: 3, plaza: 4, pitch: 5, track: 5, court: 5, bridge: 6, water: 7 };
  const areas = world.areas.slice().sort((a, b) => (order[a.k] || 0) - (order[b.k] || 0));
  for (const a of areas) {
    if (a.k === 'bridge') continue;
    poly(a.r, a.hl);
    g.fillStyle = a.k === 'grass' ? (r() < 0.5 ? PAL.grass2 : PAL.grass) : PAL[a.k] || PAL.plaza;
    if (a.k === 'water') { let cx = 0, cz = 0; const k = a.r.length / 2; for (let i = 0; i < a.r.length; i += 2) { cx += a.r[i]; cz += a.r[i + 1]; } g.fillStyle = ground(cx / k / 10, cz / k / 10) < WATER + 14 ? PAL.water : '#3f6c80'; } // lake-level: rip-rap under the water plane; raised pools stay blue
    if (a.k === 'brick') g.fillStyle = PAL.brick;
    g.fill('evenodd');
    if (a.k === 'pitch') { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(1, 0.3 * sx); g.stroke(); }
    if (a.k === 'parking') { g.save(); g.clip('evenodd'); g.strokeStyle = 'rgba(235,235,225,0.35)'; g.lineWidth = 1; let bx = 1e9, bz = 1e9, Bx = -1e9, Bz = -1e9; for (let i = 0; i < a.r.length; i += 2) { const [px, pz] = toPx(a.r[i] / 10, a.r[i + 1] / 10); bx = Math.min(bx, px); Bx = Math.max(Bx, px); bz = Math.min(bz, pz); Bz = Math.max(Bz, pz); } for (let x = bx; x < Bx; x += 2.7 * sx) { g.beginPath(); g.moveTo(x, bz); g.lineTo(x, Bz); g.stroke(); } for (let z = bz; z < Bz; z += 12 * sz) { g.fillStyle = PAL.parking; g.fillRect(bx, z, Bx - bx, 6 * sz); } g.restore(); }
  }
  // Roads and paths. Widths in metres -> pixels.
  const rk = { road: 0, trail: 1, gravel: 2, walk: 3, steps: 4, mall: 5 };
  const roads = world.roads.slice().sort((a, b) => rk[a.k] - rk[b.k]);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const rd of roads) if (rd.k !== 'road' && !rd.b && rd.k !== 'mall' && rd.k !== 'steps') {
    line(rd.p); g.strokeStyle = PAL[rd.k] || PAL.walk; g.lineWidth = Math.max(1.5, rd.w * sx); g.stroke();
  }
  for (const rd of roads) if (rd.k === 'road') { line(rd.p); g.strokeStyle = PAL.roadEdge; g.lineWidth = (rd.w + 1.6) * sx; g.stroke(); }
  for (const rd of roads) if (rd.k === 'road') { line(rd.p); g.strokeStyle = PAL.road; g.lineWidth = rd.w * sx; g.stroke(); }
  // junction pads: fill a disc at every road endpoint so intersections close without grass slivers
  { const ends = new Map();
    for (const rd of roads) if (rd.k === 'road' && !rd.b) for (const i of [0, rd.p.length - 2]) { const key = rd.p[i] + ',' + rd.p[i + 1]; ends.set(key, Math.max(ends.get(key) || 0, rd.w)); }
    g.fillStyle = PAL.road;
    for (const [key, w] of ends) { const [x, z] = key.split(',').map(Number); const [px, pz] = toPx(x / 10, z / 10); g.beginPath(); g.arc(px, pz, (w / 2 + 2.2) * sx, 0, 7); g.fill(); }
  }
  for (const rd of roads) if (rd.k === 'road' && rd.w >= 9) { line(rd.p); g.setLineDash([3 * sx, 4 * sx]); g.strokeStyle = 'rgba(232,226,180,0.55)'; g.lineWidth = Math.max(1, 0.18 * sx); g.stroke(); g.setLineDash([]); }
  // plazas / pedestrian malls / steps stay on top of roads; ordinary footways (sidewalks, crossings) go underneath
  for (const rd of roads) if (rd.k !== 'road' && !rd.b && (rd.k === 'mall' || rd.k === 'steps')) {
    line(rd.p); g.strokeStyle = PAL[rd.k] || PAL.walk; g.lineWidth = Math.max(1.5, rd.w * sx); g.stroke();
  }
  // Red Square: brick courses drawn over the brick areas (and paved plazas right by it).
  for (const a of world.areas) {
    if (a.k !== 'brick') continue;
    g.save(); poly(a.r, a.hl); g.clip('evenodd');
    const [ox, oz] = toPx(-140, -120), [ex, ez] = toPx(140, 120);
    const step = Math.max(2, 0.6 * sx);
    g.fillStyle = PAL.brick; g.fillRect(ox, oz, ex - ox, ez - oz);
    for (let y = oz; y < ez; y += step) { g.fillStyle = `rgba(60,20,12,${0.12 + r() * 0.1})`; g.fillRect(ox, y, ex - ox, Math.max(1, step * 0.18)); }
    for (let i = 0; i < 3000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(170,90,70,0.35)' : 'rgba(90,35,25,0.3)'; g.fillRect(ox + r() * (ex - ox), oz + r() * (ez - oz), step * 1.6, step * 0.8); }
    g.restore();
  }
  // Paved plazas immediately around Red Square are brick too.
  for (const a of world.areas) {
    if (a.k !== 'plaza') continue;
    let mx = 0, mz = 0; for (let i = 0; i < a.r.length; i += 2) { mx += a.r[i]; mz += a.r[i + 1]; } mx /= a.r.length * 5; mz /= a.r.length * 5;
    if (Math.hypot(mx, mz) < 110) { poly(a.r, a.hl); g.fillStyle = PAL.brickDark; g.globalAlpha = 0.85; g.fill('evenodd'); g.globalAlpha = 1; }
  }
  // Contact ambient occlusion baked into the paint (no runtime cost): soft dark pools under tree canopies and benches,
  // then building footprints with a wide skylight-occlusion halo plus a tight dark line where walls meet the ground.
  // Soft discs use the shadow-offset trick: shapes are drawn one canvas-width off to the left, only their blurred
  // shadow lands on the canvas (ctx.filter is not available on older iOS Safari).
  const softDiscs = (pts, color, blurM) => {
    if (!pts.length) return;
    g.save(); g.shadowColor = color; g.shadowBlur = Math.max(1, blurM * sx); g.shadowOffsetX = PX; g.fillStyle = '#000';
    g.beginPath();
    for (const [x, z, rad] of pts) { const [px, pz] = toPx(x, z); if (px < -20 || pz < -20 || px > PX + 20 || pz > PX + 20) continue; g.moveTo(px - PX + rad * sx, pz); g.arc(px - PX, pz, rad * sx, 0, 6.2832); }
    g.fill(); g.restore();
  };
  { const tr = [], uw = world.uwTrees || [];
    for (let i = 0; i < uw.length; i += 5) { const h = uw[i + 3] / 10 || 8; tr.push([uw[i] / 10, uw[i + 1] / 10, Math.min(3.2, 0.9 + h * 0.14)]); }
    if (!uw.length) for (let i = 0; i < world.trees.length; i += 4) tr.push([world.trees[i] / 10, world.trees[i + 1] / 10, 2.2]);
    softDiscs(tr, 'rgba(18,28,8,0.42)', 2.4);
    const bn = []; for (let i = 0; i < world.props.length; i += 3) if (world.props[i] === 'bench') bn.push([world.props[i + 1] / 10, world.props[i + 2] / 10, 0.9]);
    softDiscs(bn, 'rgba(0,0,0,0.4)', 1.2);
  }
  g.save(); g.fillStyle = PAL.building;
  for (const [col, blur] of [['rgba(0,0,0,0.42)', 8], ['rgba(0,0,0,0.62)', 2]]) {
    g.shadowColor = col; g.shadowBlur = blur * sx;
    g.beginPath(); for (const b of world.buildings) if (!b.hidden) { const r = b.r; for (let i = 0; i < r.length; i += 2) { const [px, pz] = toPx(r[i] / 10, r[i + 1] / 10); i ? g.lineTo(px, pz) : g.moveTo(px, pz); } g.closePath(); }
    g.fill('nonzero');
  }
  g.restore();
  // fine brush noise
  const img = g.getImageData(0, 0, PX, PX); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);

  // Night light map: warm pools under every street lamp, a softer wash in front of shopfronts.
  const LM = Math.min(2048, PX); const lcv = document.createElement('canvas'); lcv.width = lcv.height = LM;
  { const lg = lcv.getContext('2d'); lg.fillStyle = '#000'; lg.fillRect(0, 0, LM, LM);
    const lsx = LM / detW, lsz = LM / detH;
    const pool = (x, z, r, a) => { const px = (x - DET[0]) * lsx, pz = (z - DET[1]) * lsz, R = r * lsx; const gr = lg.createRadialGradient(px, pz, 0, px, pz, R); gr.addColorStop(0, `rgba(255,190,110,${a})`); gr.addColorStop(0.45, `rgba(255,170,90,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,160,80,0)'); lg.fillStyle = gr; lg.fillRect(px - R, pz - R, R * 2, R * 2); };
    lg.globalCompositeOperation = 'lighter';
    // Plaza light posts on brick areas (Red Square) where OSM maps none: a 24 m grid inside the plaza, away from mapped lamps.
    if (!world._plazaLamps) {
      world._plazaLamps = 1;
      const have = []; for (let i = 0; i < world.props.length; i += 3) if (world.props[i] === 'lamp') have.push([world.props[i + 1] / 10, world.props[i + 2] / 10]);
      const pip = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i] / 10, zi = r[i + 1] / 10, xj = r[j] / 10, zj = r[j + 1] / 10; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
      for (const a of world.areas) {
        if (a.k !== 'brick') continue;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < a.r.length; k += 2) { x0 = Math.min(x0, a.r[k] / 10); x1 = Math.max(x1, a.r[k] / 10); z0 = Math.min(z0, a.r[k + 1] / 10); z1 = Math.max(z1, a.r[k + 1] / 10); }
        for (let x = x0 + 12; x < x1; x += 24) for (let z = z0 + 12; z < z1; z += 24) {
          if (!pip(x, z, a.r) || have.some((h) => Math.hypot(h[0] - x, h[1] - z) < 14)) continue;
          world.props.push('lamp', Math.round(x * 10), Math.round(z * 10));
        }
      }
      // Campus path lamps: OSM maps almost none on campus (the Quad has zero), but the real walks are lit. One lamp every
      // ~26 m along walks/malls inside the campus boundary, offset to the path edge, skipping spots near an existing lamp.
      const inCampus = (x, z) => world.campus.some((r) => pip(x, z, r));
      const sp = new Map(), C = 16, key = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C);
      const near = (x, z, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const h of sp.get((Math.floor(x / C) + i) + ',' + (Math.floor(z / C) + j)) || []) if (Math.hypot(h[0] - x, h[1] - z) < d) return true; return false; };
      const add = (x, z) => { const k = key(x, z); if (!sp.has(k)) sp.set(k, []); sp.get(k).push([x, z]); };
      for (let i = 0; i < world.props.length; i += 3) if (world.props[i] === 'lamp') add(world.props[i + 1] / 10, world.props[i + 2] / 10);
      const bg = new Set(); for (const b of world.buildings) { if (b.h < 4) continue; for (let i = 0; i < b.r.length; i += 2) bg.add(Math.floor(b.r[i] / 10 / 40) + ',' + Math.floor(b.r[i + 1] / 10 / 40)); }
      const nearBld = (x, z) => { const gx = Math.floor(x / 40), gz = Math.floor(z / 40); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (bg.has((gx + i) + ',' + (gz + j))) return true; return false; };
      for (const r of world.roads) {
        if (r.k !== 'walk' && r.k !== 'mall') continue;
        let acc = 13;
        for (let i = 0; i + 3 < r.p.length; i += 2) {
          const ax = r.p[i] / 10, az = r.p[i + 1] / 10, bx = r.p[i + 2] / 10, bz = r.p[i + 3] / 10, L = Math.hypot(bx - ax, bz - az); if (L < 0.1) continue;
          const nx = -(bz - az) / L, nz = (bx - ax) / L;
          for (let t = 0; t < L; t += 1) { acc += 1; if (acc < 26) continue;
            const x = ax + (bx - ax) * t / L + nx * (r.w / 2 + 0.6), z = az + (bz - az) * t / L + nz * (r.w / 2 + 0.6);
            if (!inCampus(x, z) || near(x, z, 16) || !nearBld(x, z)) continue; // no lamps on nature trails (Union Bay Natural Area)
            acc = 0; add(x, z); world.props.push('lamp', Math.round(x * 10), Math.round(z * 10)); }
        }
      }
    }
    for (let i = 0; i < world.props.length; i += 3) if (world.props[i] === 'lamp') pool(world.props[i + 1] / 10, world.props[i + 2] / 10, 9, 0.55);
    for (const p of world.pois) if (p.k === 'food' || p.k === 'shop' || p.k === 'grocery') pool(p.x / 10, p.z / 10, 11, 0.22);
    // window spill: a soft warm band hugging every building wall (bigger buildings spill more)
    lg.save(); lg.lineJoin = 'round';
    for (const b of world.buildings) {
      if (b.hidden || b.g || b.c === 'shed' || b.c === 'garage' || b.h < 6) continue;
      lg.beginPath(); for (let i = 0; i < b.r.length; i += 2) { const px = (b.r[i] / 10 - DET[0]) * lsx, pz = (b.r[i + 1] / 10 - DET[1]) * lsz; i ? lg.lineTo(px, pz) : lg.moveTo(px, pz); } lg.closePath();
      const w0 = (b.h > 15 ? 10 : 6) * lsx;
      for (const [k, a] of [[1, 0.07], [0.6, 0.07], [0.3, 0.08]]) { lg.strokeStyle = `rgba(255,190,120,${a})`; lg.lineWidth = Math.max(1, w0 * k); lg.stroke(); }
    }
    lg.restore();
  }
  const lightTex = new THREE.CanvasTexture(lcv); lightTex.colorSpace = THREE.NoColorSpace; lightTex.flipY = false;
  world.lightCanvas = lcv;
  // extra light pools from landmarks (stadium floods, concourse lamps): drawn into the same map before its first upload
  const lightPool = (x, z, r, a) => {
    const lg = lcv.getContext('2d'), lsx = LM / detW, lsz = LM / detH, px = (x - DET[0]) * lsx, pz = (z - DET[1]) * lsz, R = r * lsx;
    lg.globalCompositeOperation = 'lighter';
    const gr = lg.createRadialGradient(px, pz, 0, px, pz, R); gr.addColorStop(0, `rgba(255,190,110,${a})`); gr.addColorStop(0.45, `rgba(255,170,90,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,160,80,0)');
    lg.fillStyle = gr; lg.fillRect(px - R, pz - R, R * 2, R * 2); lightTex.needsUpdate = true;
  };
  const paint = new THREE.CanvasTexture(cv); paint.colorSpace = THREE.NoColorSpace; paint.anisotropy = 16; paint.flipY = false;
  paint.minFilter = THREE.LinearMipmapLinearFilter; paint.generateMipmaps = true;

  // Water mask for carving the terrain under OSM water polygons (Montlake Cut, Portage Bay, Union Bay).
  const WM = 1024, wcv = document.createElement('canvas'); wcv.width = WM; wcv.height = WM;
  const wg = wcv.getContext('2d'); const OUT = [H.minX, H.minZ, H.minX + (H.nx - 1) * H.step, H.minZ + (H.nz - 1) * H.step];
  const wsx = WM / (OUT[2] - OUT[0]), wsz = WM / (OUT[3] - OUT[1]);
  wg.fillStyle = '#000'; wg.fillRect(0, 0, WM, WM); wg.fillStyle = '#fff';
  for (const a of world.areas) {
    if (a.k !== 'water') continue;
    wg.beginPath();
    const ring = (q) => { for (let i = 0; i < q.length; i += 2) { const px = (q[i] / 10 - OUT[0]) * wsx, pz = (q[i + 1] / 10 - OUT[1]) * wsz; i ? wg.lineTo(px, pz) : wg.moveTo(px, pz); } wg.closePath(); };
    ring(a.r); if (a.hl) a.hl.forEach(ring); wg.fill('evenodd');
  }
  const wdata = wg.getImageData(0, 0, WM, WM).data;
  const isWater = (x, z) => { const i = Math.floor((x - OUT[0]) * wsx), j = Math.floor((z - OUT[1]) * wsz); if (i < 0 || j < 0 || i >= WM || j >= WM) return false; return wdata[(j * WM + i) * 4] > 128; };
  // Small fountains/pools are water polygons too, but they are not lake level; only carve big water.
  const lakeLevelNear = (h) => h < WATER + 14; // DEM banks of the Cut rise ~10 m inside the OSM water outline
  // raised pools (Drumheller etc.): sink the terrain inside the basin below its rim so the landmark water surface shows
  const pools = world.areas.filter((a) => a.k === 'water').map((a) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, rim = 1e9; for (let i = 0; i < a.r.length; i += 2) { const x = a.r[i] / 10, z = a.r[i + 1] / 10; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); rim = Math.min(rim, ground(x, z)); } return { r: a.r, bb: [x0, z0, x1, z1], rim }; })
    .filter((p) => !lakeLevelNear(p.rim) && (p.bb[2] - p.bb[0]) < 120);
  const pipR = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i] / 10, zi = r[i + 1] / 10, xj = r[j] / 10, zj = r[j + 1] / 10; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
  const terrH = (x, z) => { const h = ground(x, z); if (isWater(x, z) && lakeLevelNear(h)) return Math.min(h, WATER - 2.5);
    for (const p of pools) if (x >= p.bb[0] && x <= p.bb[2] && z >= p.bb[1] && z <= p.bb[3] && pipR(x, z, p.r)) return Math.min(h, p.rim - 0.4);
    return h; };
  world.isWater = (x, z) => isWater(x, z) && lakeLevelNear(ground(x, z));

  // ---------------- materials ----------------
  const detail = groundDetail();
  const terrU = { ...U, uLight: { value: null }, uPaint: { value: paint }, uDetail: { value: detail }, uDet: { value: new THREE.Vector4(DET[0], DET[1], detW, detH) } };
  const terrMat = new THREE.ShaderMaterial({
    uniforms: terrU,
    vertexShader: `${GLSL_COMMON} varying vec3 vW; varying vec3 vL;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vL = twoTone(normalize(normal), 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} ${GLSL_SHADOW} uniform sampler2D uPaint; uniform sampler2D uDetail; uniform sampler2D uLight; uniform vec4 uDet; varying vec3 vW; varying vec3 vL;
      void main(){
        vec2 uv = (vW.xz - uDet.xy) / uDet.zw;
        vec3 a = texture2D(uPaint, uv).rgb;
        float dt = texture2D(uDetail, vW.xz * 0.35).r * 2.0;
        float dt2 = texture2D(uDetail, vW.xz * 0.045).r * 2.0;
        a *= mix(1.0, dt, 0.35) * mix(1.0, dt2, 0.25);
        vec3 c = sunShadow(a * vL * (1.0 - 0.15 * uWet), vW, facetLit(vW));
        if (uWet > 0.01) { // wet hard surfaces: darker, sky sheen at grazing angles, puddles in low spots
          float hard = 1.0 - smoothstep(0.0, 0.06, a.g - max(a.r, a.b));
          vec3 vd = normalize(uCamPos - vW); float fr = pow(1.0 - clamp(vd.y, 0.0, 1.0), 4.0);
          float pud = smoothstep(0.58, 0.66, texture2D(uDetail, vW.xz * 0.018).r) * hard;
          c *= 1.0 - 0.18 * uWet * hard;
          c = mix(c, horizonColor(-vd * vec3(1.0, -1.0, 1.0)) * (0.55 + 0.45 * vL), uWet * hard * (0.25 * fr + 0.7 * pud * (0.3 + 0.7 * fr)));
          // night: lamp + shopfront glow smeared toward the viewer, like light streaks on wet asphalt
          vec2 away = normalize(vW.xz - uCamPos.xz + 1e-4) / uDet.zw;
          vec3 refl = (texture2D(uLight, uv + away * 3.0).rgb + texture2D(uLight, uv + away * 7.0).rgb + texture2D(uLight, uv + away * 12.0).rgb) * 1.1;
          c += refl * uNight * uWet * hard * (0.35 + 0.65 * fr) * (0.6 + 0.8 * pud);
        }
        vec3 lit = texture2D(uLight, uv).rgb * uNight;
        // moonlight is dim and nearly colourless: away from the lamps lawns read grey-green, not daylight green
        c = mix(c, vec3(luma(c)), 0.5 * uNight);
        c = lampLit(c, a, lit) + lit * 0.05;
        gl_FragColor = vec4(applyFog(c, vW), 1.0);
      }`,
  });
  terrU.uLight.value = lightTex; U.uLightMap.value = lightTex; U.uLightDet.value.set(DET[0], DET[1], detW, detH);
  const outerMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uDetail: { value: detail } }, vertexColors: true,
    vertexShader: `${GLSL_COMMON} varying vec3 vW; varying vec3 vL; varying vec3 vC;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vC = color; vL = twoTone(normalize(normal), 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} uniform sampler2D uDetail; varying vec3 vW; varying vec3 vL; varying vec3 vC;
      void main(){ float dt = texture2D(uDetail, vW.xz * 0.02).r * 2.0; vec3 c = vC * mix(1.0, dt, 0.4) * vL; gl_FragColor = vec4(applyFog(c, vW), 1.0); }`,
  });

  // ---------------- detailed chunks ----------------
  // Four levels per 256 m chunk: hi (4 m, the DEM grid) next to the camera, mid (8 m) out to quality.terrainNear,
  // lo (16 m) beyond, and 32 m past max(800 m, 2 x terrainNear) where the fog has mostly closed in. hi/mid meshes
  // are built on demand (hi is freed again once the chunk drops to 32 m). The lo / 32 m chunks of each 4x4-chunk
  // superblock are merged into one mesh, rebuilt only when the set of chunks (or their levels) changes, so the far
  // field costs a handful of draw calls instead of one per chunk. Levels meet with skirts (deeper on coarser levels).
  const group = new THREE.Group(); group.name = 'terrain';
  const CH = 256, STEP = 4, SB = 4;
  const chunks = [];
  const onRim = (x, z) => x <= DET[0] || x >= DET[2] || z <= DET[1] || z >= DET[3];
  function chunkGeo(x0, z0, step) {
    const n = CH / step, skirt = step >= 32 ? 10 : step >= 16 ? 6 : 3; // outer rim of the detail area keeps 3 m (the outer ring sits just below it)
    const pos = new Float32Array((n + 1) * (n + 1) * 3 + (n + 1) * 4 * 3);
    let o = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * step, z = z0 + j * step; pos[o++] = x; pos[o++] = terrH(x, z); pos[o++] = z; }
    const idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    // skirts
    const base = (n + 1) * (n + 1);
    const edges = [];
    for (let i = 0; i <= n; i++) edges.push(i); // north
    for (let j = 0; j <= n; j++) edges.push(j * (n + 1) + n); // east
    for (let i = n; i >= 0; i--) edges.push(n * (n + 1) + i); // south
    for (let j = n; j >= 0; j--) edges.push(j * (n + 1)); // west
    edges.forEach((v, k) => { const x = pos[v * 3], z = pos[v * 3 + 2]; pos[o++] = x; pos[o++] = pos[v * 3 + 1] - (onRim(x, z) ? 3 : skirt); pos[o++] = z; });
    for (let k = 0; k < edges.length - 1; k++) { const a = edges[k], b = edges[k + 1], c = base + k, d = base + k + 1; if ((k + 1) % (n + 1) === 0) continue; idx.push(a, b, c, b, d, c); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    return geo;
  }
  const chunkMesh = (geo) => { const m = new THREE.Mesh(geo, terrMat); m.userData.noCast = true; m.matrixAutoUpdate = false; m.visible = false; group.add(m); return m; };
  const sbs = new Map();
  for (let z0 = DET[1]; z0 < DET[3]; z0 += CH) for (let x0 = DET[0]; x0 < DET[2]; x0 += CH) {
    const arrs = (step) => { const g = chunkGeo(x0, z0, step); g.dispose(); return { pos: g.attributes.position.array, nrm: g.attributes.normal.array, idx: g.index.array }; };
    const c = { x0, z0, cx: x0 + CH / 2, cz: z0 + CH / 2, hi: null, mid: null, level: -1, far: [arrs(STEP * 4), arrs(STEP * 8)] };
    const k = Math.floor((x0 - DET[0]) / CH / SB) + ',' + Math.floor((z0 - DET[1]) / CH / SB);
    if (!sbs.has(k)) sbs.set(k, { list: [], mesh: null, sig: '' });
    c.sb = sbs.get(k); c.sb.list.push(c);
    c.i = chunks.length; chunks.push(c);
  }
  // one merged mesh of the lo chunks of a superblock (all of them, or the ones not currently drawn finer)
  function rebuildSB(S) {
    const lo = S.list.filter((c) => c.level >= 2), sig = lo.map((c) => c.i + ':' + c.level).join(',');
    if (sig === S.sig) return; S.sig = sig;
    if (S.mesh) { group.remove(S.mesh); S.mesh.geometry.dispose(); S.mesh = null; }
    if (!lo.length) return;
    const A = lo.map((c) => c.far[c.level - 2]);
    let nv = 0, ni = 0; for (const a of A) { nv += a.pos.length / 3; ni += a.idx.length; }
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, i = 0;
    for (const a of A) { pos.set(a.pos, v * 3); nrm.set(a.nrm, v * 3); for (let k = 0; k < a.idx.length; k++) idx[i++] = a.idx[k] + v; v += a.pos.length / 3; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    S.mesh = chunkMesh(geo); S.mesh.visible = true; S.mesh.name = 'terrainFar';
  }
  // ---------------- outer ring ----------------
  {
    const OS = 40; const nx = Math.floor((OUT[2] - OUT[0]) / OS), nz = Math.floor((OUT[3] - OUT[1]) / OS);
    const pos = [], col = [], idx = [];
    const rr = rng(77);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = OUT[0] + i * OS, z = OUT[1] + j * OS;
      const inDet = x > DET[0] + 8 && x < DET[2] - 8 && z > DET[1] + 8 && z < DET[3] - 8;
      const h = terrH(x, z) - (inDet ? 6 : 0.6);
      pos.push(x, h, z);
      const v = 0.85 + rr() * 0.25;
      const urban = rr() < 0.55;
      col.push((urban ? 0.52 : 0.38) * v, (urban ? 0.55 : 0.55) * v, (urban ? 0.5 : 0.28) * v);
    }
    // quads well inside the detail area are buried 6 m under the chunks: skip them (keep a 2-cell band under the rim)
    const buried = (x, z) => x >= DET[0] + 2 * OS && x + OS <= DET[2] - 2 * OS && z >= DET[1] + 2 * OS && z + OS <= DET[3] - 2 * OS;
    // split into a 3x3 grid of tiles cut at the detail-area edges so the ones behind the camera get frustum-culled
    const tiles = Array.from({ length: 9 }, () => ({ idx: [], box: new THREE.Box3() })), v3 = new THREE.Vector3();
    const band = (v, lo, hi) => (v < lo ? 0 : v >= hi ? 2 : 1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = OUT[0] + i * OS, z = OUT[1] + j * OS; if (buried(x, z)) continue;
      const T = tiles[band(x + OS / 2, DET[0], DET[2]) + 3 * band(z + OS / 2, DET[1], DET[3])];
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; T.idx.push(a, c, b, b, c, d);
      for (const q of [a, d]) T.box.expandByPoint(v3.fromArray(pos, q * 3));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(tiles.flatMap((T) => T.idx)); geo.computeVertexNormals();
    for (const T of tiles) {
      if (!T.idx.length) continue;
      const tg = new THREE.BufferGeometry(); // shares the vertex buffers, own index and bounds
      for (const k of ['position', 'color', 'normal']) tg.setAttribute(k, geo.attributes[k]);
      tg.setIndex(T.idx); T.box.min.y -= 50; T.box.max.y += 50; tg.boundingBox = T.box; tg.boundingSphere = T.box.getBoundingSphere(new THREE.Sphere());
      const outer = new THREE.Mesh(tg, outerMat); outer.name = 'outer'; outer.userData.noCast = true; outer.matrixAutoUpdate = false;
      group.add(outer);
    }
    // Beyond the DEM: a flat far plane so the horizon is never empty.
    const far = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), outerMat);
    far.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(4 * 3).fill(0.42), 3));
    far.position.y = WATER - 0.8; far.matrixAutoUpdate = true; group.add(far);
  }

  // ---------------- water ----------------
  const wt = waterTex();
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uW: { value: wt } },
    vertexShader: `${GLSL_COMMON} varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} uniform sampler2D uW; varying vec3 vW;
      void main(){
        vec3 v = normalize(vW - uCamPos);
        float fres = pow(1.0 - max(-v.y, 0.0), 4.0);
        // Seattle water: deep green-grey, sky reflection only at grazing angles
        vec3 deep = vec3(0.16, 0.26, 0.29) * (uSunTint * 0.75 + 0.25 * uShadeMul);
        vec3 sky = horizonColor(v) * 0.82;
        float t1 = texture2D(uW, vW.xz * 0.012 + vec2(uTime * 0.004, uTime * 0.002)).r;
        float t2 = texture2D(uW, vW.xz * 0.021 - vec2(uTime * 0.003, -uTime * 0.0045)).r;
        float ripple = (t1 + t2) * 0.5;
        vec3 c = mix(deep, sky, clamp(fres * 0.75 + (ripple - 0.75) * 0.25, 0.0, 0.85));
        c *= 0.78 + 0.34 * ripple;
        c += vec3(0.05, 0.07, 0.08) * smoothstep(0.85, 1.0, t1 * 1.1) * (1.0 - uNight);
        vec3 r = reflect(v, normalize(vec3((t1 - 0.8) * 0.15, 1.0, (t2 - 0.8) * 0.15)));
        c += uSunTint * pow(max(dot(r, uSunDir), 0.0), 120.0) * 0.6 * (1.0 - uNight);
        // night: lights reflect softly near the shore
        c += nightLight(vW) * 0.6;
        gl_FragColor = vec4(applyFog(c, vW), 1.0);
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(24000, 24000, 1, 1).rotateX(-Math.PI / 2), waterMat);
  water.position.y = WATER; water.name = 'water';
  group.add(water);
  // raised pools (other than Drumheller, which has its own landmark water): a water surface just under the rim, same shader
  for (const p of pools) {
    if (world.fountainWaterY !== undefined && p.bb[0] < 160 && p.bb[2] > 110 && p.bb[1] < 270 && p.bb[3] > 225) continue;
    const pts = []; for (let i = 0; i < p.r.length; i += 2) pts.push(new THREE.Vector2(p.r[i] / 10, -p.r[i + 1] / 10));
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts)).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, waterMat); m.userData.noCast = true; m.position.y = p.rim - 0.15; m.name = 'pool'; group.add(m);
  }
  scene.add(group);

  // level per chunk: hi when the camera is within hiNear of the chunk (nearest point), mid while the chunk centre is
  // within terrainNear, lo beyond. Re-picked every 25 m of camera travel (or when the preset changes). Building a 4 m /
  // 8 m mesh is the slow part (several ms on a phone), so after the first frame at most one is built per frame, nearest
  // first; a chunk keeps its current level until its new mesh exists.
  let lastPick = new THREE.Vector3(1e9, 0, 0), lastNear = 0, pending = false, first = true;
  function setLevel(c, lv) {
    if (lv >= 2 || c.level >= 2) c.sb.dirty = true; // its superblock gains / loses / changes a merged chunk
    c.level = lv;
    if (lv === 0 && !c.hi) c.hi = chunkMesh(chunkGeo(c.x0, c.z0, STEP));
    if (lv === 1 && !c.mid) c.mid = chunkMesh(chunkGeo(c.x0, c.z0, STEP * 2));
    if (lv === 3 && c.hi) { group.remove(c.hi); c.hi.geometry.dispose(); c.hi = null; } // 4 m grids are freed once the chunk is far away
    if (c.hi) c.hi.visible = lv === 0;
    if (c.mid) c.mid.visible = lv === 1;
  }
  function update(cam) {
    const p = cam.position;
    if (p.distanceToSquared(lastPick) >= 25 * 25 || lastNear !== quality.terrainNear) {
      lastPick.copy(p); lastNear = quality.terrainNear; pending = true;
      const hiNear = quality.terrainHi ?? quality.terrainNear * 0.3;
      for (const c of chunks) {
        const dn = Math.hypot(Math.max(Math.abs(p.x - c.cx) - CH / 2, 0), Math.max(Math.abs(p.z - c.cz) - CH / 2, 0));
        c.dc = Math.hypot(c.cx - p.x, c.cz - p.z);
        c.want = dn < hiNear ? 0 : c.dc < quality.terrainNear ? 1 : c.dc < Math.max(800, quality.terrainNear * 2) ? 2 : 3;
      }
    }
    if (!pending) return;
    let next = null; pending = false;
    for (const c of chunks) {
      if (c.want === c.level) continue;
      const build = (c.want === 0 && !c.hi) || (c.want === 1 && !c.mid);
      if (!build || first) setLevel(c, c.want);
      else { pending = true; if (!next || c.dc < next.dc) next = c; }
    }
    if (next) setLevel(next, next.want);
    first = false;
    for (const S of sbs.values()) if (S.dirty) { S.dirty = false; rebuildSB(S); }
  }
  return { update, paintCanvas: cv, DET, waterMat, terrH, chunks, lightPool };
}
