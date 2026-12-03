// Storefront signs for The Ave (University Way NE) and every food / shop / grocery POI across the U District,
// campus dining halls, UVillage, the two Link stations, plus Greek-letter crests on the Greek Row chapter houses.
// Everything shares ONE 2048 px canvas atlas (12 x 51 cells of 170 x 40 px) and two merged meshes:
// the sign faces (textured, alpha-tested so crests are cut-out letters) and their dark frames/brackets.
// Signs mount on the wall of their building that faces the nearest street, a few cm proud, above the shopfront.
// Refs viewed: Commons "University Way (The Ave) southbound from NE 45th Street" (box signs and awnings above
// ground-floor shops on 1-3 storey brick/stucco blocks, a big projecting Bartell Drugs sign at the corner).

const GREEK = { alpha: 'Α', beta: 'Β', gamma: 'Γ', delta: 'Δ', epsilon: 'Ε', zeta: 'Ζ', eta: 'Η', theta: 'Θ', iota: 'Ι', kappa: 'Κ', lambda: 'Λ', mu: 'Μ', nu: 'Ν', xi: 'Ξ', omicron: 'Ο', pi: 'Π', rho: 'Ρ', sigma: 'Σ', tau: 'Τ', upsilon: 'Υ', phi: 'Φ', chi: 'Χ', psi: 'Ψ', omega: 'Ω' };
const STREET = /^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|primary_link|secondary_link|tertiary_link)$/;

const PAL = {
  food: [['#8e1d1d', '#ffe9c0'], ['#b5541c', '#fff4dc'], ['#23232a', '#ffcf4a'], ['#e8dfc6', '#5a1c1c'], ['#0f5f5a', '#f1f1e6'], ['#5c2a14', '#f5d58a'], ['#c33a2a', '#ffffff'], ['#1d1d22', '#7ef0e0']],
  shop: [['#1f4f7a', '#ffffff'], ['#2b2b33', '#e8e8e8'], ['#e9e4d6', '#22325a'], ['#4b2e83', '#ffffff'], ['#3a5a3a', '#f4f0de'], ['#6a6f78', '#ffffff'], ['#a3842b', '#1d1d1d']],
  grocery: [['#2f6b3a', '#ffffff'], ['#e8e0c8', '#2f6b3a'], ['#b33a2a', '#fff6e0']],
  dining: [['#4b2e83', '#ffffff']],
  transit: [['#0b3f6b', '#ffffff']],
};

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function pipDm(x, z, r) {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i] / 10, zi = r[i + 1] / 10, xj = r[j] / 10, zj = r[j + 1] / 10;
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
  }
  return c;
}
function greekLetters(name) {
  const out = []; for (const w of name.toLowerCase().split(/\s+/)) if (GREEK[w]) out.push(GREEK[w]);
  return out.length >= 2 ? out.join('') : null;
}

export default {
  name: 'The Ave storefront signs',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, world, ground, spatial } = ctx;
    const B = world.buildings;
    // ---------- collect entries ----------
    const DINING = /^(Local Point|Center Table|By George|Cultivate|Husky Grind|Orin's Place|District Market|HUB Food Court)/;
    const entries = [];
    const seen = new Set();
    for (const p of world.pois) {
      const k = p.k; if (!p.n) continue;
      let kind = null;
      if (k === 'food' || k === 'shop' || k === 'grocery') kind = DINING.test(p.n) ? 'dining' : k;
      else if (k === 'transit') kind = 'transit';
      if (!kind) continue;
      const key = p.n + '@' + Math.round(p.x / 30) + ',' + Math.round(p.z / 30); if (seen.has(key)) continue; seen.add(key);
      let label = p.n.replace(/\s+-\s+(University Village|U Village|U-Village|UW)$/i, '');
      if (kind === 'transit') label = label.toUpperCase() + ' STATION';
      entries.push({ kind, label, x: p.x / 10, z: p.z / 10, b: p.b });
    }
    const greek = [];
    B.forEach((b, bi) => { if (b.c === 'greek' && b.n) { const L = greekLetters(b.n); if (L) greek.push({ kind: 'greek', label: L, bi }); } });
    const extra = [];
    const uv = world.named.find((n) => n.n === 'University Village');
    if (uv) {
      let best = null, cx = 0, cz = 0; const n = uv.r.length / 2;
      for (let i = 0; i < uv.r.length; i += 2) { const x = uv.r[i] / 10, z = uv.r[i + 1] / 10; cx += x / n; cz += z / n; if (!best || x - z < best[0] - best[1]) best = [x, z]; }
      const d = Math.hypot(cx - best[0], cz - best[1]);
      extra.push({ kind: 'uvillage', label: 'UNIVERSITY VILLAGE', x: best[0] + (cx - best[0]) / d * 9, z: best[1] + (cz - best[1]) / d * 9, face: [(best[0] - cx) / d, (best[1] - cz) / d] });
    }
    const all = [...entries, ...greek, ...extra];

    // ---------- atlas ----------
    const CW = 170, CH = 40, COLS = 12, ROWS = 51, AW = 2048, AH = 2048;
    const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d');
    g.clearRect(0, 0, AW, AH); g.textAlign = 'center'; g.textBaseline = 'middle';
    const FONT = (px, it) => `bold ${it ? 'italic ' : ''}${px}px "Chakra Petch", "Arial Narrow", Arial, sans-serif`;
    const fit = (s, maxW, px, it) => { let size = px; g.font = FONT(size, it); while (g.measureText(s).width > maxW && size > 10) { size -= 1; g.font = FONT(size, it); } return size; };
    let cell = 0;
    for (const e of all) {
      if (cell >= COLS * ROWS) { e.cell = -1; continue; }
      e.cell = cell++;
      const x0 = (e.cell % COLS) * CW, y0 = Math.floor(e.cell / COLS) * CH, h = hashStr(e.label);
      g.save(); g.beginPath(); g.rect(x0, y0, CW, CH); g.clip();
      if (e.kind === 'greek') {
        g.font = FONT(34); g.lineWidth = 5; g.strokeStyle = '#2a1f12'; g.fillStyle = '#e8c766';
        g.strokeText(e.label, x0 + CW / 2, y0 + CH / 2 + 2); g.fillText(e.label, x0 + CW / 2, y0 + CH / 2 + 2);
      } else {
        const pal = e.kind === 'uvillage' ? [['#3c4a3a', '#f3eedd']] : PAL[e.kind] || PAL.shop, [bg, fg] = pal[h % pal.length];
        const grd = g.createLinearGradient(0, y0, 0, y0 + CH); grd.addColorStop(0, bg); grd.addColorStop(1, shade(bg, 0.78));
        g.fillStyle = grd; g.fillRect(x0, y0, CW, CH);
        g.strokeStyle = shade(fg, 0.85); g.globalAlpha = 0.55; g.lineWidth = 2; g.strokeRect(x0 + 2, y0 + 2, CW - 4, CH - 4); g.globalAlpha = 1;
        g.fillStyle = fg;
        const it = e.kind === 'food' && (h >> 3) % 3 === 0;
        const words = e.label.split(' ');
        if (e.label.length > 17 && words.length > 1) {
          let best = 1, bd = 1e9; for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' ').length, b = words.slice(i).join(' ').length; if (Math.abs(a - b) < bd) { bd = Math.abs(a - b); best = i; } }
          const l1 = words.slice(0, best).join(' '), l2 = words.slice(best).join(' ');
          const s = Math.min(fit(l1, CW - 12, 17, it), fit(l2, CW - 12, 17, it)); g.font = FONT(s, it);
          g.fillText(l1, x0 + CW / 2, y0 + 12); g.fillText(l2, x0 + CW / 2, y0 + 29);
        } else {
          fit(e.label, CW - 12, 24, it); g.fillText(e.label, x0 + CW / 2, y0 + CH / 2 + 1);
        }
      }
      g.restore();
    }
    const atlas = new THREE.CanvasTexture(cv);
    atlas.colorSpace = THREE.NoColorSpace; atlas.anisotropy = 4; atlas.generateMipmaps = true;
    atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter;

    // ---------- street grid for "which wall faces the street" ----------
    const RC = 32, rg = new Map();
    for (const r of world.roads) {
      if (!(r.k === 'road' || r.k === 'mall') || !STREET.test(r.hw || '')) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const x0 = r.p[i] / 10, z0 = r.p[i + 1] / 10, x1 = r.p[i + 2] / 10, z1 = r.p[i + 3] / 10;
        for (let a = Math.floor(Math.min(x0, x1) / RC); a <= Math.floor(Math.max(x0, x1) / RC); a++) for (let b = Math.floor(Math.min(z0, z1) / RC); b <= Math.floor(Math.max(z0, z1) / RC); b++) {
          const k = a * 100003 + b; let arr = rg.get(k); if (!arr) rg.set(k, arr = []); arr.push(x0, z0, x1, z1);
        }
      }
    }
    const nearestStreet = (x, z, maxD = 60) => {
      let bd = maxD, bp = null; const R = Math.ceil(maxD / RC);
      const ci = Math.floor(x / RC), cj = Math.floor(z / RC);
      for (let a = ci - R; a <= ci + R; a++) for (let b = cj - R; b <= cj + R; b++) {
        const arr = rg.get(a * 100003 + b); if (!arr) continue;
        for (let i = 0; i < arr.length; i += 4) {
          const x0 = arr[i], z0 = arr[i + 1], dx = arr[i + 2] - x0, dz = arr[i + 3] - z0, L2 = dx * dx + dz * dz || 1e-9;
          const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2)), px = x0 + dx * t, pz = z0 + dz * t, d = Math.hypot(x - px, z - pz);
          if (d < bd) { bd = d; bp = [px, pz]; }
        }
      }
      return bp;
    };
    // building edges with outward normals (cached)
    const edgeCache = new Map();
    const edges = (bi) => {
      let E = edgeCache.get(bi); if (E) return E; E = [];
      const r = B[bi].r;
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, x0 = r[i] / 10, z0 = r[i + 1] / 10, x1 = r[j] / 10, z1 = r[j + 1] / 10, L = Math.hypot(x1 - x0, z1 - z0); if (L < 1.2) continue;
        let nx = (z1 - z0) / L, nz = -(x1 - x0) / L;
        if (pipDm((x0 + x1) / 2 + nx * 0.25, (z0 + z1) / 2 + nz * 0.25, r)) { nx = -nx; nz = -nz; }
        E.push({ x0, z0, x1, z1, L, nx, nz, used: [] });
      }
      edgeCache.set(bi, E); return E;
    };
    const centroid = (bi) => { const r = B[bi].r; let x = 0, z = 0; const n = r.length / 2; for (let i = 0; i < r.length; i += 2) { x += r[i] / 10; z += r[i + 1] / 10; } return [x / n, z / n]; };

    // ---------- geometry ----------
    const SP = [], SN = [], SU = [], SE = []; // sign faces
    const FP = [], FN = [], FC = []; // frames (vertex colour)
    const pushQuad = (P, N, extra, a, b, c, d, n, ex) => {
      for (const v of [a, b, c, a, c, d]) { P.push(v[0], v[1], v[2]); N.push(n[0], n[1], n[2]); }
      if (extra) extra(ex);
    };
    const uvOf = (cellI, inset = 0.5) => {
      const x0 = (cellI % COLS) * CW + inset, y0 = Math.floor(cellI / COLS) * CH + inset, x1 = x0 + CW - 2 * inset, y1 = y0 + CH - 2 * inset;
      return [x0 / AW, 1 - y1 / AH, x1 / AW, 1 - y0 / AH];
    };
    const faceQuad = (cx, cy, cz, tx, tz, nx, nz, w, h, cellI, emit) => {
      const [u0, v0, u1, v1] = uvOf(cellI);
      const a = [cx - tx * w / 2, cy - h / 2, cz - tz * w / 2], b = [cx + tx * w / 2, cy - h / 2, cz + tz * w / 2], c = [cx + tx * w / 2, cy + h / 2, cz + tz * w / 2], d = [cx - tx * w / 2, cy + h / 2, cz - tz * w / 2];
      // (t x up) . n decides winding; the left edge (as seen from the front) always gets u0
      const cr = tx * nz - tz * nx;
      const fw = cr > 0;
      const A = fw ? [a, b, c, d] : [b, a, d, c], UVq = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { SP.push(...A[k]); SN.push(nx, 0, nz); SU.push(...UVq[k]); SE.push(emit); }
    };
    const box = (c, ax, ay, az, col) => {
      const p = (i, j, k) => [c[0] + i * ax[0] + j * ay[0] + k * az[0], c[1] + i * ax[1] + j * ay[1] + k * az[1], c[2] + i * ax[2] + j * ay[2] + k * az[2]];
      const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
      const faces = [[ax, [1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [ay, [-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [az, [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]];
      for (const [v, ...q] of faces) for (const s of [1, -1]) {
        const n = nrm(v.map((x) => x * s));
        let pts = q.map((qq) => { const m = qq.slice(); const ix = v === ax ? 0 : v === ay ? 1 : 2; m[ix] *= s; return p(...m); });
        // fix winding against n
        const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], e2 = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
        const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) pts = [pts[0], pts[3], pts[2], pts[1]];
        for (const k of [0, 1, 2, 0, 2, 3]) { FP.push(...pts[k]); FN.push(...n); FC.push(col[0], col[1], col[2]); }
      }
    };
    const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    const FR = col(0x2b2b30), POST = col(0x3a3d42), STONE = col(0xb9b2a2);

    const SW = 3.4, SH = 0.8;
    let placed = 0;
    const mount = (e, bi, px, pz, isCrest) => {
      const E = edges(bi); if (!E.length) return false;
      const st = nearestStreet(px, pz, 70);
      let dx = 0, dz = 0; if (st) { dx = st[0] - px; dz = st[1] - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
      let best = null, bs = 1e9;
      for (const ed of E) {
        const ex = ed.x1 - ed.x0, ez = ed.z1 - ed.z0, t = Math.max(0, Math.min(1, ((px - ed.x0) * ex + (pz - ed.z0) * ez) / (ed.L * ed.L)));
        const d = Math.hypot(px - (ed.x0 + ex * t), pz - (ed.z0 + ez * t)), facing = st ? ed.nx * dx + ed.nz * dz : 1;
        if (st && facing < 0.35) continue;
        const score = d - facing * 6 - Math.min(ed.L, 12) * 0.3;
        if (score < bs) { bs = score; best = { ed, t }; }
      }
      if (!best) for (const ed of E) { const s = -ed.L; if (s < bs) { bs = s; best = { ed, t: 0.5 }; } }
      const { ed } = best; let w = isCrest ? 3.6 : SW, h = isCrest ? 0.85 : SH;
      if (ed.L < w + 0.4) { const k = Math.max(0.45, (ed.L - 0.4) / w); w *= k; h *= k; }
      let s = isCrest ? ed.L / 2 : Math.max(w / 2 + 0.2, Math.min(ed.L - w / 2 - 0.2, best.t * ed.L));
      // avoid overlaps on the same wall: slide, else stack
      let level = 0;
      for (let tries = 0; tries < 8; tries++) {
        const hit = ed.used.find((u) => u.level === level && Math.abs(u.s - s) < (u.w + w) / 2 + 0.25);
        if (!hit) break;
        const right = hit.s + (hit.w + w) / 2 + 0.3, left = hit.s - (hit.w + w) / 2 - 0.3;
        if (right + w / 2 < ed.L - 0.1) s = right; else if (left - w / 2 > 0.1) s = left; else { level++; s = Math.max(w / 2 + 0.2, Math.min(ed.L - w / 2 - 0.2, best.t * ed.L)); }
      }
      ed.used.push({ s, w, level });
      const tx = (ed.x1 - ed.x0) / ed.L, tz = (ed.z1 - ed.z0) / ed.L, x = ed.x0 + tx * s, z = ed.z0 + tz * s;
      const b = B[bi], gy = ground(x + ed.nx * 1.5, z + ed.nz * 1.5);
      // storefronts on slopes sit at street level (see buildings.js): anchor signs to the lower of pad and street
      const by = b.y - (b.y0 ?? b.y) > 0.8 ? Math.max((b.y0 ?? b.y) + 0.15, Math.min(b.y, gy)) : b.y;
      let y = Math.max(by + 3.0, gy + 3.3) + level * (h + 0.3) + (isCrest ? 0.4 : 0);
      if (b.h) y = Math.min(y, b.y + Math.max(2.2, b.h - 0.7));
      if (isCrest) {
        faceQuad(x + ed.nx * 0.06, y, z + ed.nz * 0.06, tx, tz, ed.nx, ed.nz, w, h, e.cell, 0.0);
      } else {
        box([x + ed.nx * 0.08, y, z + ed.nz * 0.08], [tx * (w / 2 + 0.1), 0, tz * (w / 2 + 0.1)], [0, h / 2 + 0.1, 0], [ed.nx * 0.07, 0, ed.nz * 0.07], FR);
        faceQuad(x + ed.nx * 0.165, y, z + ed.nz * 0.165, tx, tz, ed.nx, ed.nz, w, h, e.cell, e.kind === 'food' || e.kind === 'dining' ? 0.35 : 0.2);
      }
      placed++;
      return true;
    };
    const freestanding = (e, x, z, face, tall) => {
      // two-sided pylon/monument sign facing `face`
      const fx = face[0], fz = face[1], tx = -fz, tz = fx, gy = ground(x, z);
      const w = tall ? 3.0 : 6.0, h = tall ? 0.7 : 1.4, y = gy + (tall ? 3.4 : 1.6);
      if (tall) box([x, gy + 1.7, z], [tx * 0.12, 0, tz * 0.12], [0, 1.7, 0], [fx * 0.12, 0, fz * 0.12], POST);
      else box([x, gy + 0.45, z], [tx * (w / 2 + 0.4), 0, tz * (w / 2 + 0.4)], [0, 0.55, 0], [fx * 0.5, 0, fz * 0.5], STONE);
      box([x, y, z], [tx * (w / 2 + 0.12), 0, tz * (w / 2 + 0.12)], [0, h / 2 + 0.12, 0], [fx * 0.12, 0, fz * 0.12], FR);
      faceQuad(x + fx * 0.135, y, z + fz * 0.135, tx, tz, fx, fz, w, h, e.cell, 0.3);
      faceQuad(x - fx * 0.135, y, z - fz * 0.135, -tx, -tz, -fx, -fz, w, h, e.cell, 0.3);
      if (spatial && spatial.addCircle) spatial.addCircle(x, z, tall ? 0.3 : w / 2 + 0.3);
      placed++;
    };

    for (const e of all) {
      if (e.cell < 0) continue;
      if (e.kind === 'greek') { const [cx, cz] = centroid(e.bi); mount(e, e.bi, cx, cz, true); continue; }
      if (e.kind === 'uvillage') { freestanding(e, e.x, e.z, e.face, false); continue; }
      let bi = e.b != null && B[e.b] ? e.b : -1;
      if (bi < 0 && spatial) { const nb = spatial.nearestBuilding(e.x, e.z, 25); if (nb) bi = nb.bi; }
      const ok = bi >= 0 && mount(e, bi, e.x, e.z, false);
      if (e.kind === 'transit' || !ok) {
        const st = nearestStreet(e.x, e.z, 80); let f = [0, 1];
        if (st) { const dx = st[0] - e.x, dz = st[1] - e.z, l = Math.hypot(dx, dz) || 1; f = [dx / l, dz / l]; }
        const sx = st ? e.x + (st[0] - e.x) * 0.55 : e.x, sz = st ? e.z + (st[1] - e.z) * 0.55 : e.z;
        if (spatial && spatial.buildingAt && spatial.buildingAt(sx, sz) >= 0) continue;
        freestanding(e, sx, sz, [-f[1], f[0]], true);
      }
    }

    // ---------- meshes ----------
    const gS = new THREE.BufferGeometry();
    gS.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3));
    gS.setAttribute('normal', new THREE.Float32BufferAttribute(SN, 3));
    gS.setAttribute('uv', new THREE.Float32BufferAttribute(SU, 2));
    gS.setAttribute('aEmit', new THREE.Float32BufferAttribute(SE, 1));
    gS.computeBoundingSphere();
    const gF = new THREE.BufferGeometry();
    gF.setAttribute('position', new THREE.Float32BufferAttribute(FP, 3));
    gF.setAttribute('normal', new THREE.Float32BufferAttribute(FN, 3));
    gF.setAttribute('color', new THREE.Float32BufferAttribute(FC, 3));
    gF.computeBoundingSphere();
    const mS = new THREE.Mesh(gS, makeLit({ map: atlas, alphaTest: 0.5, emit: true }));
    const mF = new THREE.Mesh(gF, makeLit({ vcol: true }));
    for (const m of [mS, mF]) { m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); }
    return { tris: (SP.length + FP.length) / 9, calls: 2, signs: placed };
  },
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}
