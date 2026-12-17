// Bake OSM + DEM into compact game data: data/world.json (+ .gz) and data/height.u16 (+ .gz).
// Coordinates are integer decimetres in local metres (+x east, +z south, origin Red Square).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { proj, CORE } from './config.mjs';

const osm = JSON.parse(readFileSync('data/osm.json'));
const H = JSON.parse(readFileSync('data/height.json'));
const HB = new Float32Array(readFileSync('data/height.bin').buffer.slice(0));

// ---------- terrain sampler (same bilinear as the browser) ----------
function ground(x, z) {
  const fx = (x - H.minX) / H.step, fz = (z - H.minZ) / H.step;
  const i = Math.max(0, Math.min(H.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(H.nz - 2, Math.floor(fz)));
  const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
  const a = HB[j * H.nx + i], b = HB[j * H.nx + i + 1], c = HB[(j + 1) * H.nx + i], d = HB[(j + 1) * H.nx + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

// ---------- node table ----------
const nodes = new Map(), ways = new Map(), rels = [];
for (const e of osm.elements) {
  if (e.type === 'node') nodes.set(e.id, e);
  else if (e.type === 'way') ways.set(e.id, e);
  else rels.push(e);
}
const P = new Map();
const pt = (id) => { let p = P.get(id); if (!p) { const n = nodes.get(id); if (!n) return null; p = proj(n.lat, n.lon); P.set(id, p); } return p; };
const wayPts = (w) => w.nodes.map(pt).filter(Boolean);

// ---------- geometry helpers ----------
function area(r) { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function dp(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const [ax, az] = pts[a], [bx, bz] = pts[b]; const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
function ring(pts, eps) {
  if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts = pts.slice(0, -1);
  if (pts.length < 3) return null;
  // DP on a closed ring: split at farthest point from start
  let far = 0, fd = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > fd) { fd = d; far = i; } }
  const a = dp(pts.slice(0, far + 1), eps), b = dp([...pts.slice(far), pts[0]], eps);
  let r = [...a, ...b.slice(1, -1)];
  if (r.length < 3) return null;
  if (area(r) < 0) r.reverse(); // CCW in x/z-with-z-south == consistent winding (positive area)
  return r;
}
function stitch(memberWays) {
  // join open ways end to end into closed rings
  const segs = memberWays.map((w) => w.nodes.slice()); const rings = [];
  while (segs.length) {
    let cur = segs.shift();
    let guard = 0;
    while (cur[0] !== cur.at(-1) && guard++ < 1000) {
      const i = segs.findIndex((s) => s[0] === cur.at(-1) || s.at(-1) === cur.at(-1));
      if (i < 0) break;
      const s = segs.splice(i, 1)[0];
      cur = cur.concat(s[0] === cur.at(-1) ? s.slice(1) : s.slice().reverse().slice(1));
    }
    if (cur[0] === cur.at(-1)) rings.push(cur);
  }
  return rings;
}
function polysOf(e) {
  // returns [{outer:[[x,z]], holes:[[...]]}]
  if (e.type === 'way') { if (e.nodes[0] !== e.nodes.at(-1)) return []; return [{ outer: e.nodes.map(pt).filter(Boolean), holes: [] }]; }
  const outs = stitch(e.members.filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => ways.get(m.ref)).filter(Boolean));
  const ins = stitch(e.members.filter((m) => m.type === 'way' && m.role === 'inner').map((m) => ways.get(m.ref)).filter(Boolean));
  const holes = ins.map((r) => r.map(pt).filter(Boolean));
  return outs.map((r) => ({ outer: r.map(pt).filter(Boolean), holes }));
}
const dm = (v) => Math.round(v * 10);
const flat = (r) => r.flatMap((p) => [dm(p[0]), dm(p[1])]);
const [cS, cW, cN, cE] = CORE;
const [bx0, bz0] = proj(cN, cW), [bx1, bz1] = proj(cS, cE);
const inCore = (x, z, m = 0) => x > bx0 - m && x < bx1 + m && z > bz0 - m && z < bz1 + m;
const centroid = (r) => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
const num = (s) => { if (!s) return NaN; const m = String(s).match(/[\d.]+/); return m ? parseFloat(m[0]) : NaN; };

// ---------- campus polygon ----------
const uwRel = rels.find((r) => r.id === 5268488);
const campus = uwRel ? polysOf(uwRel).map((p) => p.outer) : [];
function pip(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if (((r[i][1] > z) !== (r[j][1] > z)) && (x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0])) c = !c; } return c; }
const onCampus = (x, z) => campus.some((r) => pip(x, z, r));

// University Village shopping centre outline (OSM way 8013958)
const uvWay = ways.get(8013958); const uvRing = uvWay ? uvWay.nodes.map(pt).filter(Boolean) : [];
const inUV = (x, z) => uvRing.length > 2 && pip(x, z, uvRing);

// ---------- buildings ----------
const AVE_X = proj(47.66, -122.31295)[0]; // University Way NE runs north-south here

// ---------- USGS 3DEP lidar roofs (tools/lidar_fetch.py + tools/lidar_roofs.py -> data/cache/lidar_roofs.json) ----------
// Absolute roof elevations (NAVD88 m, same datum as the DEM) per OSM building. Hand-built landmarks keep OSM values.
const LIDAR = existsSync('data/cache/lidar_roofs.json') ? JSON.parse(readFileSync('data/cache/lidar_roofs.json')) : {};
if (!Object.keys(LIDAR).length) console.warn('WARNING: data/cache/lidar_roofs.json missing: building heights fall back to OSM guesses (run tools/lidar_fetch.py + tools/lidar_roofs.py)');
const LANDMARK_IDS = new Set();
for (const f of readdirSync('src/landmarks')) for (const m of readFileSync('src/landmarks/' + f, 'utf8').matchAll(/['"]([wr]\d{5,})['"]/g)) LANDMARK_IDS.add(m[1]);
const lidarStats = { flat: 0, gable: 0, hip: 0, h: 0, kept: 0, dh: [] };
// returns { h, lr, lrh, la, lp } or null. hSrc: 'tag' (explicit OSM height), 'levels', 'guess'
function lidarRoof(id, h, hSrc, pad, t) {
  const L = LIDAR[id]; if (!L || L.p50 === undefined || LANDMARK_IDS.has(id)) return null;
  if (L.cov < 0.5 || L.n < 16) return null;
  if (num(t.start_date) >= 2021 || t.building === 'construction') return null; // flown spring 2021
  const rel = (v) => v - H.originElev - pad;
  const pitched = L.rf === 'gable' || L.rf === 'hip';
  let lh;
  // pitched: eave = median roof height in the outer ~1 m band inside the walls (else ridge minus pitch x half-width),
  // kept between the 5th and 50th percentile of the whole roof (dormers, lower wings)
  if (pitched) lh = Math.max(2.4, Math.min(rel(L.p50), Math.max(rel(L.p5), L.e50 !== undefined ? rel(L.e50) : rel(L.p98) - L.pt * L.md)));
  else if (L.ml && L.ml[2] >= 0.6) lh = rel(L.ml[0]); // mostly a lower roof with a smaller tall block
  else lh = rel(L.p75);
  const top = rel(L.p98);
  if (top < 2.2 || lh < 2) return null; // nothing standing there in 2021 (newer building) or ground-level structure
  let useH = true;
  if (hSrc === 'tag' && Math.abs(lh - h) < Math.max(5, 0.3 * h)) useH = false; // explicit OSM height agrees well enough
  if (hSrc === 'levels' && lh < 0.5 * h && h - lh > 6) useH = false; // probably built/raised after 2021
  const out = { h: useH ? lh : h };
  if (pitched && top - out.h >= 1) {
    out.lr = L.rf === 'gable' ? 'g' : 'h';
    out.lrh = +Math.min(14, Math.max(0.6, top - out.h)).toFixed(1);
    out.lp = +Math.min(1.4, Math.max(0.2, L.pt)).toFixed(2);
    if (L.st > 0.35) out.la = Math.round(L.ra);
  } else if (L.rf === 'flat') out.lr = 'f';
  return out;
}
const lidarOK = new Map(); // id -> { pad, hSrc, h0 } for outlines whose lidar roof was accepted
const buildings = [];
const skipB = new Set(['roof', 'no', 'carport', 'ruins']);
for (const e of osm.elements) {
  const t = e.tags; if (!t || !t.building || skipB.has(t.building)) continue;
  if (e.type === 'relation' && t.type !== 'multipolygon') continue;
  if (e.type === 'node') continue;
  for (const poly of polysOf(e)) {
    const r = ring(poly.outer, 0.5); if (!r) continue;
    const A = Math.abs(area(r)); if (A < 12) continue;
    const [cx, cz] = centroid(r); if (!inCore(cx, cz, 50)) continue;
    const holes = poly.holes.map((h) => ring(h, 0.5)).filter((h) => h && Math.abs(area(h)) > 20).map((h) => h.reverse());
    let h = num(t.height), levels = num(t['building:levels']);
    const hSrc = h ? 'tag' : levels ? 'levels' : 'guess';
    const kind = t.building;
    const [qx, qz] = centroid(r);
    const isUni = onCampus(qx, qz) || kind === 'university' || t.amenity === 'university' || (t.operator || '').includes('University of Washington');
    let cat = 'generic';
    if (kind === 'apartments' || kind === 'residential') cat = 'apartments';
    else if (kind === 'dormitory') cat = 'dorm';
    else if (kind === 'house' || kind === 'detached' || kind === 'semidetached_house') cat = 'house';
    else if (kind === 'garage' || kind === 'garages' || kind === 'shed' || kind === 'parking' || t.parking) cat = kind === 'parking' ? 'garage' : 'shed';
    else if (kind === 'retail' || kind === 'commercial' || t.shop || t.amenity === 'restaurant' || t.amenity === 'cafe') cat = 'retail';
    else if (isUni) cat = 'uni';
    else if (kind === 'hospital') cat = 'modern';
    else if (kind === 'church') cat = 'church';
    const GREEK = /^((Alpha|Beta|Gamma|Delta|Epsilon|Zeta|Eta|Theta|Iota|Kappa|Lambda|Mu|Nu|Xi|Omicron|Pi|Rho|Sigma|Tau|Upsilon|Phi|Chi|Psi|Omega)\s*){2,3}$|^(Acacia|FarmHouse|Triangle)$/;
    if (t.name && GREEK.test(t.name.trim())) cat = 'greek';
    // retail strip along The Ave: ground-floor storefronts
    const onAve = Math.abs(cx - AVE_X) < 32 && cz < -150;
    if (inUV(cx, cz) && cat !== 'garage' && !(t.parking)) { cat = 'uvillage'; if (!num(t.height) && !levels) h = A > 2500 ? 9 : 6.5; }
    // civic buildings: churches, schools, banks, pubs etc.
    if (cat === 'generic') {
      if (t.amenity === 'place_of_worship') cat = 'church';
      else if (/school|kindergarten|library|community_centre|fire_station|police|social_facility|clinic/.test(t.amenity || '') || /school/.test(kind)) cat = 'civic';
      else if (/bank|fast_food|pub|bar|cafe|restaurant|fuel|car_wash|comedy_club|music_venue|theatre/.test(t.amenity || '')) cat = 'retail';
      else if (t.office || kind === 'office') cat = 'civic';
    }
    // U District residential blocks: unnamed 'yes' buildings are walk-ups, apartments and big old houses
    if (cat === 'generic' && !isUni && !onAve && !t.shop && !t.amenity && !t.office && !t.industrial && !t.man_made) cat = (h || levels * 3.2 || 0) > 9.5 || A > 420 ? 'apartments' : 'house';
    if (onAve && (cat === 'generic' || cat === 'retail' || cat === 'apartments')) cat = cat === 'apartments' ? 'apts_ave' : 'retail';
    if (!levels && h) levels = Math.max(1, Math.round((h - 1.5) / 3.6));
    if (cat === 'greek' && !h && !levels) levels = 3;
    if (!h && levels) h = levels * (cat === 'house' || cat === 'greek' || cat.startsWith('apts') || cat === 'apartments' || cat === 'dorm' ? 3.1 : 3.7) + 1.5;
    if (!h) {
      if (cat === 'house') h = 7.5; else if (cat === 'shed') h = 3.5;
      else if (cat === 'apartments' || cat === 'apts_ave') h = Math.min(8 + Math.sqrt(A) / 4, 22);
      else if (cat === 'retail') h = A > 600 ? 9 : 5.5;
      else h = Math.min(9 + Math.sqrt(A) / 6, 19);
      levels = Math.max(1, Math.round((h - 1.5) / 3.5));
    }
    // level pad: median ground along the outline
    const gs = r.map((p) => ground(p[0], p[1])).sort((a, b) => a - b);
    const pad = gs[Math.floor(gs.length / 2)], gmin = gs[0];
    const id = e.type[0] + e.id;
    const lid = lidarRoof(id, h, hSrc, pad, t);
    if (lid) lidarOK.set(id, { pad, hSrc, h0: h });
    if (lid) {
      if (Math.abs(lid.h - h) > 0.05) { lidarStats.h++; lidarStats.dh.push(lid.h - h); } else lidarStats.kept++;
      h = lid.h; lidarStats[lid.lr === 'g' ? 'gable' : lid.lr === 'h' ? 'hip' : 'flat'] += lid.lr ? 1 : 0;
    }
    buildings.push({
      id, n: t.name || undefined, c: cat, h: +h.toFixed(1), l: levels || undefined,
      y: +pad.toFixed(2), y0: +gmin.toFixed(2), r: flat(r), hl: holes.length ? holes.map(flat) : undefined,
      rs: t['roof:shape'] || undefined, uc: kind === 'construction' ? 1 : undefined,
      st: t.start_date || undefined, ad: t['addr:housenumber'] ? `${t['addr:housenumber']} ${t['addr:street'] || ''}`.trim() : undefined,
      bc: t['building:colour'] || undefined, rc: t['roof:colour'] || undefined, wk: t.wikipedia || undefined,
      lr: lid?.lr, lrh: lid?.lrh, lp: lid?.lp, la: lid?.la,
    });
  }
}

// ---------- building parts (OSM 3D): draw parts instead of the outline when they cover it ----------
{
  const pipR = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i] / 10, zi = r[i + 1] / 10, xj = r[j] / 10, zj = r[j + 1] / 10; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
  const bb = buildings.map((b) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < b.r.length; k += 2) { x0 = Math.min(x0, b.r[k] / 10); x1 = Math.max(x1, b.r[k] / 10); z0 = Math.min(z0, b.r[k + 1] / 10); z1 = Math.max(z1, b.r[k + 1] / 10); } return [x0, z0, x1, z1]; });
  const outlineArea = buildings.map((b) => { let a = 0; for (let i = 0, n = b.r.length; i < n; i += 2) { const j = (i + 2) % n; a += b.r[i] * b.r[j + 1] - b.r[j] * b.r[i + 1]; } return Math.abs(a / 2) / 100; });
  const parts = [];
  for (const e of osm.elements) {
    const t = e.tags; if (!t || !t['building:part'] || t.building || e.type !== 'way') continue;
    if (t['building:part'] === 'no') continue;
    for (const poly of polysOf(e)) {
      const r = ring(poly.outer, 0.5); if (!r) continue;
      const A = Math.abs(area(r)); if (A < 8) continue;
      const [cx, cz] = centroid(r); if (!inCore(cx, cz, 50)) continue;
      const parent = buildings.findIndex((q, i) => cx > bb[i][0] && cx < bb[i][2] && cz > bb[i][1] && cz < bb[i][3] && pipR(cx, cz, q.r));
      parts.push({ e, t, r, cx, cz, A, parent });
    }
  }
  const cover = new Map();
  for (const p of parts) if (p.parent >= 0 && p.t['building:part'] !== 'roof') cover.set(p.parent, (cover.get(p.parent) || 0) + p.A);
  const useParts = new Set([...cover].filter(([i, a]) => a >= 0.7 * outlineArea[i]).map(([i]) => i));
  let added = 0;
  for (const p of parts) {
    if (p.parent >= 0 && !useParts.has(p.parent)) continue;
    const t = p.t, par = p.parent >= 0 ? buildings[p.parent] : null;
    let h = num(t.height), levels = num(t['building:levels']);
    if (!h && levels) h = levels * 3.9 + 1.5; if (!h) h = par ? par.h : 8;
    let minH = num(t.min_height) || (num(t['building:min_level']) ? num(t['building:min_level']) * 3.9 : 0);
    if (t['building:part'] === 'roof') { if (!minH) minH = Math.max(0, h - 1); }
    const gs = p.r.map((q) => ground(q[0], q[1])).sort((a, b) => a - b);
    let name = t.name || (par && par.n) || undefined;
    if (!name && par) { const sib = parts.find((q) => q.parent === p.parent && q.t.name); if (sib) name = sib.t.name; }
    if (!name && !par) { const np = parts.find((q) => q.t.name && Math.hypot(q.cx - p.cx, q.cz - p.cz) < 45); if (np) name = np.t.name; }
    buildings.push({ id: 'w' + p.e.id, n: name, c: par ? par.c : (onCampus(p.cx, p.cz) ? 'uni' : 'generic'), h: +h.toFixed(1), l: levels || undefined,
      // parts on slopes: heights are measured from the low (street) side, so base each part on its own lowest ground
      y: +Math.max(gs[0], (par ? par.y0 : gs[0])).toFixed(2), y0: +gs[0].toFixed(2), r: flat(p.r), pid: par ? par.id : undefined,
      mh: minH ? +minH.toFixed(1) : undefined, mat: t['building:material'] || undefined, glass: t['building:material'] === 'glass' ? 1 : undefined,
      bc: t['building:colour'] || undefined, rc: t['roof:colour'] || undefined, rs: t['roof:shape'] || undefined,
      st: t.start_date || (par && par.st) || undefined, ad: t['addr:housenumber'] ? `${t['addr:housenumber']} ${t['addr:street'] || ''}`.trim() : (par && par.ad) || undefined });
    added++;
  }
  for (const i of useParts) buildings[i].hp = 1;
  console.log('parts added', added, 'outlines replaced by parts', useParts.size);
}

// ---------- lidar roof levels (tools/lidar_levels.py -> data/cache/lidar_levels.json) ----------
// Outlines whose roof steps (podium + tower, setbacks): the outline becomes the lowest level and each upper level is a
// generated part ('<id>:l<k>', pid = outline, g = 1) standing on the level below it (sb = that building's id, mh = its
// height). Researched heights / pitched roofs (BY_ID, NAMED) and landmarks keep their single block.
{
  const LV = existsSync('data/cache/lidar_levels.json') ? JSON.parse(readFileSync('data/cache/lidar_levels.json')) : {};
  const { BY_ID, NAMED, styleFor } = await import('../src/styles.js');
  let split = 0, added = 0;
  const n0 = buildings.length, idCount = new Map();
  for (const b of buildings) idCount.set(b.id, (idCount.get(b.id) || 0) + 1);
  for (let bi = 0; bi < n0; bi++) {
    const b = buildings[bi], L = LV[b.id], info = lidarOK.get(b.id);
    if (!L || !info || b.pid || b.hp || LANDMARK_IDS.has(b.id) || idCount.get(b.id) > 1) continue;
    if (b.lr === 'g' || b.lr === 'h') continue; // lidar sees a pitched roof overall: keep the single block
    const o = BY_ID[b.id];
    if (o && (o.h || o.hide)) continue;
    if (((o && o.roof) || (b.n && NAMED[b.n])) && styleFor(b).roof !== 'flat') continue;
    const rel = (v) => v - H.originElev - info.pad;
    const base = rel(L.b);
    if (base < 2.5) continue; // the low "level" is a plaza / courtyard, not a roof
    const tops = L.u.map((u) => rel(u[0]));
    if (info.hSrc === 'levels' && Math.max(...tops) < 0.5 * info.h0 && info.h0 - Math.max(...tops) > 6) continue;
    const lv = [];
    for (let k = 0; k < L.u.length; k++) {
      const [, r, on, hl] = L.u[k];
      const sup = on < 0 ? null : lv[on];
      if (on >= 0 && !sup) { lv.push(null); continue; }
      const mh = sup ? sup.h : base, h = tops[k];
      if (h - mh < 2.5) { lv.push(null); continue; }
      lv.push({ id: `${b.id}:l${k}`, c: b.c, h: +h.toFixed(1), y: b.y, y0: b.y0, r, hl: hl && hl.length ? hl : undefined,
        pid: b.id, g: 1, sb: sup ? sup.id : b.id, mh: +mh.toFixed(1), lr: 'f' });
    }
    const parts = lv.filter(Boolean);
    if (!parts.length) continue;
    b.h = +base.toFixed(1); b.lr = 'f'; b.lrh = b.lp = b.la = undefined;
    for (const p of parts) p.mh = +(p.sb === b.id ? b.h : parts.find((q) => q.id === p.sb).h).toFixed(1);
    buildings.push(...parts); split++; added += parts.length;
  }
  console.log('lidar levels: outlines split', split, 'level parts added', added);
}

// ---------- areas ----------
const areas = [];
const RED_SQUARE = 50779390; // Central Plaza Garage: its roof IS Red Square's brick plaza
function areaKind(t, e) {
  if (e && e.id === RED_SQUARE) return 'brick';
  if (t.building) return null;
  if (t.natural === 'water' || t.water || t.landuse === 'reservoir' || t.leisure === 'swimming_pool' || t.amenity === 'fountain') return 'water';
  if (t.leisure === 'pitch' || t.leisure === 'track') return t.surface === 'grass' || (!t.surface && t.sport === 'soccer') ? 'pitch' : (t.leisure === 'track' ? 'track' : 'court');
  if (t.leisure === 'stadium') return null;
  if (t.natural === 'wood' || t.landuse === 'forest') return 'wood';
  if (t.natural === 'scrub' || t.natural === 'wetland') return 'scrub';
  if (t.natural === 'sand' || t.natural === 'beach') return 'sand';
  if (t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'village_green' || t.leisure === 'park' || t.leisure === 'garden' || t.natural === 'grassland' || t.landuse === 'recreation_ground' || t.leisure === 'playground') return 'grass';
  if (t.amenity === 'parking' && t.parking !== 'underground' && t.parking !== 'multi-storey') return 'parking';
  if (t.highway === 'pedestrian' && t.area === 'yes') return 'plaza';
  if (t.area === 'yes' && t.highway === 'footway') return 'plaza';
  if (t['area:highway']) return t['area:highway'] === 'footway' || t['area:highway'] === 'pedestrian' ? 'plaza' : null;
  if (t.place === 'square') return 'plaza';
  if (t.landuse === 'residential' || t.landuse === 'commercial' || t.landuse === 'retail') return null;
  if (t.man_made === 'bridge') return 'bridge';
  return null;
}
const named = [];
for (const e of osm.elements) {
  const t = e.tags; if (!t || e.type === 'node') continue;
  const k = areaKind(t, e);
  const nameable = t.name && !t.highway && !t.building && (t.leisure || t.landuse || t.place || t.natural || t.amenity === 'university' || t.tourism || t.amenity === 'parking');
  if (!k && !nameable) continue;
  for (const poly of polysOf(e)) {
    const r = ring(poly.outer, 1); if (!r) continue;
    const A = Math.abs(area(r)); if (A < 15) continue;
    const [cx, cz] = centroid(r);
    if (k && (inCore(cx, cz, 400) || k === 'water')) {
      const holes = poly.holes.map((h) => ring(h, 1)).filter((h) => h && Math.abs(area(h)) > 20).map((h) => h.reverse());
      areas.push({ k, r: flat(r), hl: holes.length ? holes.map(flat) : undefined, n: t.name || undefined });
    }
    if (nameable && e.id !== RED_SQUARE && A > 300 && A < 2e6 && inCore(cx, cz)) named.push({ n: t.name, r: flat(r), a: Math.round(A), k: t.leisure || t.landuse || t.place || t.natural || t.amenity });
  }
}
// Red Square is not mapped as a named area: add it from the plaza polygon nearest the origin, else a box.
{ const rs = ways.get(RED_SQUARE); if (rs) { const r = ring(rs.nodes.map(pt).filter(Boolean), 1); if (r) named.push({ n: 'Red Square', r: flat(r), a: Math.round(Math.abs(area(r))), k: 'square' }); } }
if (!named.some((n) => /Red Square|Central Plaza/.test(n.n))) {
  named.push({ n: 'Red Square', r: flat([[-70, -55], [60, -55], [60, 55], [-70, 55]]), a: 14300, k: 'square' });
}

// ---------- roads & paths ----------
const RW = { motorway: 14, motorway_link: 7, primary: 13, primary_link: 7, secondary: 11, secondary_link: 6, tertiary: 9, tertiary_link: 6, unclassified: 7, residential: 7, living_street: 5, service: 4.5, busway: 7,
  pedestrian: 6, footway: 2.4, path: 2, cycleway: 3, steps: 2.6, track: 3, corridor: 0 };
const roads = [];
for (const w of ways.values()) {
  const t = w.tags; if (!t || !t.highway || !(t.highway in RW) || t.area === 'yes') continue;
  if (t.highway === 'corridor' || t.indoor === 'yes' || (t.level && parseFloat(t.level) < 0) || t.tunnel === 'yes' || t.tunnel === 'building_passage') continue;
  const pts = wayPts(w); if (pts.length < 2) continue;
  if (!pts.some((p) => inCore(p[0], p[1], 300))) continue;
  const wtag = t.width ? String(t.width) : '';
  let wNum = num(wtag); if (/'|ft|feet/.test(wtag)) wNum *= 0.3048; if (wNum > 24) wNum = NaN; // bogus or un-unitted feet
  let width = wNum || (t.lanes ? Math.max(RW[t.highway], num(t.lanes) * 3.3) : RW[t.highway]);
  if (t.footway === 'sidewalk') width = 2.2;
  let k = t.highway;
  if (['motorway', 'motorway_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service', 'busway'].includes(k)) k = 'road';
  else if (k === 'pedestrian') k = 'mall';
  else if (k === 'steps') k = 'steps';
  else if (k === 'cycleway' && /Burke-Gilman/.test(t.name || '')) k = 'trail';
  else k = (t.surface === 'gravel' || t.surface === 'dirt' || t.surface === 'ground' || t.surface === 'fine_gravel') ? 'gravel' : 'walk';
  roads.push({ k, w: +width.toFixed(1), p: flat(dp(pts, 0.6)), n: t.name || undefined, b: t.bridge && t.bridge !== 'no' ? 1 : undefined, cov: t.covered === 'yes' ? 1 : undefined, ly: num(t.layer) > 0 ? num(t.layer) : undefined, hw: t.highway });
}
// piers / docks (houseboat walkways, marinas, the Waterfront Activities Center): open ways become deck strips
const piers = [];
for (const w of ways.values()) {
  const t = w.tags; if (!t || t.man_made !== 'pier') continue;
  const pts = wayPts(w); if (pts.length < 2 || !pts.some((p) => inCore(p[0], p[1], 300))) continue;
  const closed = w.nodes[0] === w.nodes[w.nodes.length - 1];
  piers.push({ p: flat(closed ? pts : dp(pts, 0.4)), w: closed ? 0 : (num(t.width) || 2.2), a: closed ? 1 : undefined });
}

// ---------- nav graph for NPCs (walkable ways, all nodes kept, then degree-2 chains collapsed) ----------
const walkK = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway', 'living_street', 'service', 'residential', 'track']);
const adj = new Map();
const addE = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set()); adj.get(a).add(b); adj.get(b).add(a); };
for (const w of ways.values()) {
  const t = w.tags; if (!t || !walkK.has(t.highway) || t.indoor === 'yes' || t.tunnel === 'yes' || t.area === 'yes') continue;
  if (t.access === 'private' || t.service === 'parking_aisle' || t.service === 'driveway') continue;
  const ids = w.nodes.filter((id) => { const p = pt(id); return p && inCore(p[0], p[1]); });
  for (let i = 0; i + 1 < ids.length; i++) if (ids[i] !== ids[i + 1]) addE(ids[i], ids[i + 1]);
}
// largest connected component
const comp = new Map(); let best = null, bestN = 0;
for (const s of adj.keys()) {
  if (comp.has(s)) continue; const q = [s]; comp.set(s, s); let n = 0;
  while (q.length) { const a = q.pop(); n++; for (const b of adj.get(a)) if (!comp.has(b)) { comp.set(b, s); q.push(b); } }
  if (n > bestN) { bestN = n; best = s; }
}
// keep junctions/endpoints + every ~12 m along chains so NPC paths follow curves
const keepN = new Set();
for (const [id, s] of adj) if (comp.get(id) === best && s.size !== 2) keepN.add(id);
const navIdx = new Map(), navP = [], navE = [];
const idxOf = (id) => { if (!navIdx.has(id)) { navIdx.set(id, navP.length / 2); const p = pt(id); navP.push(dm(p[0]), dm(p[1])); } return navIdx.get(id); };
const seen = new Set();
for (const s of keepN) {
  for (const nb of adj.get(s)) {
    let prev = s, cur = nb, acc = 0, last = s;
    const key0 = s < nb ? s + '_' + nb : nb + '_' + s; if (seen.has(key0)) continue; seen.add(key0);
    while (true) {
      const pa = pt(prev), pc = pt(cur); acc += Math.hypot(pc[0] - pa[0], pc[1] - pa[1]);
      if (keepN.has(cur) || acc > 12) {
        navE.push(idxOf(last), idxOf(cur)); acc = 0; last = cur;
        if (keepN.has(cur)) break;
      }
      const nx = [...adj.get(cur)].find((x) => x !== prev);
      if (nx === undefined) break;
      const k2 = cur < nx ? cur + '_' + nx : nx + '_' + cur; seen.add(k2);
      prev = cur; cur = nx;
    }
  }
}

// ---------- trees ----------
const trees = [];
for (const n of nodes.values()) {
  if (!n.tags || n.tags.natural !== 'tree') continue;
  const [x, z] = proj(n.lat, n.lon); if (!inCore(x, z, 100)) continue;
  const sp = (n.tags.species || n.tags.genus || '').toLowerCase();
  let s = 0; // 0 deciduous, 1 conifer, 2 cherry
  if (/prunus|malus|magnolia/.test(sp)) s = 2; else if (/pinus|pseudotsuga|thuja|picea|abies|cedrus|sequoia|tsuga|calocedrus|cupressus/.test(sp) || n.tags.leaf_type === 'needleleaved') s = 1;
  trees.push(dm(x), dm(z), s, Math.round(num(n.tags.height) || 0));
}
// tree rows
for (const w of ways.values()) {
  if (!w.tags || w.tags.natural !== 'tree_row') continue;
  const p = wayPts(w);
  for (let i = 0; i + 1 < p.length; i++) {
    const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
    for (let d = 0; d < L; d += 9) { const t = d / L; trees.push(dm(p[i][0] + (p[i + 1][0] - p[i][0]) * t), dm(p[i][1] + (p[i + 1][1] - p[i][1]) * t), 0, 0); }
  }
}

// ---------- point features ----------
const props = [];
for (const n of nodes.values()) {
  const t = n.tags; if (!t) continue;
  const [x, z] = proj(n.lat, n.lon); if (!inCore(x, z)) continue;
  let k = null;
  if (t.amenity === 'bench') k = 'bench'; else if (t.highway === 'street_lamp') k = 'lamp'; else if (t.amenity === 'bicycle_parking') k = 'bike'; else if (t.amenity === 'waste_basket') k = 'bin';
  if (k) props.push(k, dm(x), dm(z));
}
const pois = [];
const FOOD = /^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream|biergarten|bakery)$/;
function poiCat(t) {
  if (FOOD.test(t.amenity || '')) return 'food';
  if (t.shop === 'bakery' || t.shop === 'coffee' || t.shop === 'deli' || t.shop === 'confectionery' || t.shop === 'tea') return 'food';
  if (t.shop === 'supermarket' || t.shop === 'convenience' || t.shop === 'grocery') return 'grocery';
  if (t.shop) return 'shop';
  if (t.railway === 'station' || t.public_transport === 'station') return 'transit';
  if (t.amenity === 'library') return 'library';
  if (t.amenity === 'theatre' || t.amenity === 'cinema' || t.amenity === 'arts_centre') return 'arts';
  if (t.tourism === 'museum' || t.tourism === 'gallery') return 'museum';
  if (t.tourism === 'artwork' || t.historic || t.artwork_type || t.amenity === 'fountain' || t.memorial) return 'landmark';
  if (t.tourism === 'hotel') return 'hotel';
  if (t.amenity === 'pharmacy' || t.amenity === 'hospital' || t.amenity === 'clinic') return 'health';
  if (t.amenity === 'bank' || t.amenity === 'post_office') return 'service';
  return null;
}
const seenPoi = new Set();
for (const e of osm.elements) {
  const t = e.tags; if (!t || !t.name || t.building && !t.amenity && !t.shop && !t.tourism) continue;
  const k = poiCat(t); if (!k) continue;
  let x, z;
  if (e.type === 'node') [x, z] = proj(e.lat, e.lon);
  else if (e.type === 'way' && e.nodes) { const c = centroid(wayPts(e)); [x, z] = c; }
  else continue;
  if (!inCore(x, z)) continue;
  const key = t.name + Math.round(x / 20) + '_' + Math.round(z / 20); if (seenPoi.has(key)) continue; seenPoi.add(key);
  pois.push({ n: t.name, x: dm(x), z: dm(z), k, s: t.amenity || t.shop || t.tourism || t.historic || undefined, c: t.cuisine || undefined, o: t.opening_hours || undefined });
}
// UW dining that OSM may miss (HFS: District Market is in Alder Hall).
const addPoiInBuilding = (name, bname, k, s) => {
  if (pois.some((p) => p.n === name)) return;
  const b = buildings.find((q) => q.n === bname); if (!b) return;
  let x = 0, z = 0; const n = b.r.length / 2; for (let i = 0; i < b.r.length; i += 2) { x += b.r[i]; z += b.r[i + 1]; }
  pois.push({ n: name, x: Math.round(x / n), z: Math.round(z / n), k, s });
};
addPoiInBuilding('District Market', 'Alder Hall', 'food', 'convenience');
addPoiInBuilding('HUB Food Court', 'Husky Union Building', 'food', 'food_court');
// attach POIs to the building they sit inside (or within 8 m of)
function pipFlat(x, z, r) { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; }
const bGrid = new Map(); const GC = 400; // decimetre cells of 40 m
buildings.forEach((b, i) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < b.r.length; k += 2) { x0 = Math.min(x0, b.r[k]); x1 = Math.max(x1, b.r[k]); z0 = Math.min(z0, b.r[k + 1]); z1 = Math.max(z1, b.r[k + 1]); }
  for (let gx = Math.floor(x0 / GC); gx <= Math.floor(x1 / GC); gx++) for (let gz = Math.floor(z0 / GC); gz <= Math.floor(z1 / GC); gz++) { const kk = gx + ',' + gz; if (!bGrid.has(kk)) bGrid.set(kk, []); bGrid.get(kk).push(i); } });
for (const p of pois) {
  const cand = bGrid.get(Math.floor(p.x / GC) + ',' + Math.floor(p.z / GC)) || [];
  const hit = cand.find((i) => pipFlat(p.x, p.z, buildings[i].r));
  if (hit !== undefined) { p.b = hit; (buildings[hit].p ||= []).push(pois.indexOf(p)); }
}

// ---------- height grid: uint16 decimetres above min ----------
const MIN = Math.floor(H.min) - 1;
const hu = new Uint16Array(HB.length);
for (let i = 0; i < HB.length; i++) hu[i] = Math.max(0, Math.min(65535, Math.round((HB[i] - MIN) * 10)));
writeFileSync('data/height.u16', Buffer.from(hu.buffer));
writeFileSync('data/height.u16.gz', gzipSync(Buffer.from(hu.buffer), { level: 9 }));

const world = {
  v: 1, origin: { lat: 47.65605, lon: -122.30965 }, core: [dm(bx0), dm(bz0), dm(bx1), dm(bz1)],
  height: { minX: H.minX, minZ: H.minZ, step: H.step, nx: H.nx, nz: H.nz, base: MIN, water: +(6.2 - H.originElev).toFixed(2) },
  campus: campus.map((r) => flat(ring(r, 2))), buildings, areas, roads, piers, named, trees, props, pois, nav: { p: navP, e: navE },
  // UW campus tree inventory (tools/fetch_trees.mjs): [x dm, z dm, kind, height dm, tint] per tree
  uwTrees: existsSync('data/cache/uwtrees.json') ? JSON.parse(readFileSync('data/cache/uwtrees.json')) : [],
};
const js = JSON.stringify(world);
writeFileSync('data/world.json', js);
writeFileSync('data/world.json.gz', gzipSync(js, { level: 9 }));
writeFileSync('data/manifest.json', JSON.stringify({ files: { 'world.json.gz': gzipSync(js, { level: 9 }).length, 'height.u16.gz': gzipSync(Buffer.from(hu.buffer), { level: 9 }).length } }));
console.log({ buildings: buildings.length, areas: areas.length, roads: roads.length, named: named.length, trees: trees.length / 4, props: props.length / 3, pois: pois.length, navNodes: navP.length / 2, navEdges: navE.length / 2, kb: Math.round(js.length / 1024), gzkb: Math.round(gzipSync(js).length / 1024) });
{ const d = lidarStats.dh.sort((a, b) => a - b), q = (p) => d.length ? +d[Math.floor(p * (d.length - 1))].toFixed(1) : 0;
  console.log('lidar: heights changed', lidarStats.h, 'unchanged', lidarStats.kept, 'roofs flat/gable/hip', lidarStats.flat, lidarStats.gable, lidarStats.hip, 'dh p10/p50/p90', q(0.1), q(0.5), q(0.9), '|dh|>3m', d.filter((x) => Math.abs(x) > 3).length); }
const cats = {}; buildings.forEach((b) => cats[b.c] = (cats[b.c] || 0) + 1); console.log(cats);
