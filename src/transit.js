// Live transit: King County Metro bus stops (data/stops.json, from OSM via tools/build_stops.mjs) with real-time
// arrivals boards, and the real buses on the map, from the OneBusAway Puget Sound REST API (CORS-enabled, so the
// static site calls it directly).
//  - Stops: pole + route-number sign (one texture atlas) + shelter where OSM says so. Two draw calls.
//  - Buses: vehicles-for-agency/1 polled every ~30 s (paused while the tab is hidden, exponential back-off on errors
//    or rate limits). Each vehicle is snapped to the road graph and driven along it from where it is drawn to its
//    newest GPS fix over about one poll interval (so it runs ~30 s behind real time but never jumps or backs up). Buses dwell
//    at stops on their route and yield to the player / NPCs like the simulated traffic.
//  - While the feed is healthy the simulated buses in src/traffic.js are hidden; if it fails they come back.
// Key: OBA_KEY below (TEST is OneBusAway's development key). A player can paste their own in Settings (localStorage).
import * as THREE from 'three';
import { makeLit } from './shared.js';
import { unproj, proj } from './data.js';
import { makeBusGeo } from './traffic.js';

const OBA = 'https://api.pugetsound.onebusaway.org/api/where/';
// Development key. For production request one from oba_api_key@soundtransit.org and put it here.
export const OBA_KEY = 'TEST';
const BOUNDS = [47.645, -122.325, 47.668, -122.29]; // S W N E (the walkable U District)
const STALE = 5 * 60e3; // GPS fixes older than this are laid-over / parked buses: skip
const KEY_LS = 'dd.obaKey';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BUSHW = /^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|busway)$/;
const KCM = [0xe2c43a, 0x2f7a4a]; // Metro yellow / green
const RAPID = 0xc8312b; // RapidRide red

export class Transit {
  constructor({ scene, world, groundAt, game, phone, autostart = true }) {
    this.scene = scene; this.world = world; this.groundAt = groundAt; this.game = game; this.phone = phone;
    this.stops = []; this.buses = new Map(); this.enabled = game.settings.transit !== 'sim';
    this.fails = 0; this.lastOk = 0; this.lastErr = ''; this.pollT = null; this.inflight = null; this.serverSkew = 0;
    this.interval = phone ? 40e3 : 30e3;
    this.board = null;
    this.buildRoads();
    this.buildBusMesh();
    this.ready = fetch('data/stops.json').then((r) => (r.ok ? r.json() : [])).then((s) => { this.stops = s; this.buildStops(); }).catch(() => {});
    this.onVis = () => { if (!document.hidden && this.enabled && Date.now() - this.lastPoll > this.interval) this.schedule(200); };
    document.addEventListener('visibilitychange', this.onVis);
    this.lastPoll = 0;
    if (autostart && this.enabled) this.schedule(1500);
  }
  get key() { try { return localStorage.getItem(KEY_LS) || OBA_KEY; } catch { return OBA_KEY; } }
  setKey(k) { try { if (k) localStorage.setItem(KEY_LS, k); else localStorage.removeItem(KEY_LS); } catch { /* */ } this.fails = 0; if (this.enabled) this.schedule(100); }
  /** live buses replace the simulated ones while the feed has answered recently */
  get live() { return this.enabled && this.lastOk > 0 && Date.now() - this.lastOk < 3 * 60e3; }
  setEnabled(on) {
    this.enabled = on;
    if (on) this.schedule(100); else { clearTimeout(this.pollT); this.buses.clear(); }
  }

  // ---------------- network ----------------
  async api(path, params = '') {
    // the shared TEST key is rate limited: keep our own requests >= 1.2 s apart
    const wait = (this.nextReq || 0) - Date.now(); this.nextReq = Math.max(Date.now(), this.nextReq || 0) + 1200;
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 12000);
    try {
      const res = await fetch(`${OBA}${path}?key=${encodeURIComponent(this.key)}${params}`, { signal: ac.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 429 ? 'rate limited' : `HTTP ${res.status}`);
      const j = await res.json();
      if (!j || j.code !== 200) throw new Error(j?.code === 429 ? 'rate limited' : j?.code === 401 ? 'key rejected' : (j?.text || 'bad response'));
      if (j.currentTime) this.serverSkew = j.currentTime - Date.now();
      return j;
    } finally { clearTimeout(to); }
  }
  schedule(ms) { clearTimeout(this.pollT); this.pollT = setTimeout(() => this.poll(), ms); }
  async poll() {
    if (!this.enabled) return;
    if (document.hidden) { this.schedule(this.interval); return; } // resumes from visibilitychange
    if (this.inflight) return;
    this.lastPoll = Date.now();
    this.inflight = this.api('vehicles-for-agency/1.json').then((j) => { this.ingest(j); this.fails = 0; this.lastOk = Date.now(); this.lastErr = ''; })
      .catch((e) => { this.fails++; this.lastErr = e.name === 'AbortError' ? 'timed out' : e instanceof TypeError ? 'no connection' : String(e.message || e); })
      .finally(() => { this.inflight = null; if (this.enabled) this.schedule(this.fails ? (this.fails === 1 ? 5e3 : Math.min(300e3, this.interval * 2 ** Math.min(this.fails - 1, 4))) : this.interval); });
  }
  now() { return Date.now() + this.serverSkew; }

  ingest(j) {
    const now = j.currentTime || this.now(), refs = j.data.references || {};
    const trips = new Map((refs.trips || []).map((t) => [t.id, t])), routes = new Map((refs.routes || []).map((r) => [r.id, r]));
    const seen = new Set();
    for (const v of j.data.list || []) {
      const loc = v.location || v.tripStatus?.lastKnownLocation; if (!loc || !v.tripId) continue;
      if (loc.lat < BOUNDS[0] || loc.lat > BOUNDS[2] || loc.lon < BOUNDS[1] || loc.lon > BOUNDS[3]) continue;
      const tFix = v.lastLocationUpdateTime || v.lastUpdateTime || 0; if (now - tFix > STALE) continue;
      const trip = trips.get(v.tripId), route = trip && routes.get(trip.routeId);
      const [x, z] = proj(loc.lat, loc.lon);
      // OBA orientation: degrees counter-clockwise from east
      const o = v.tripStatus?.orientation, hd = Number.isFinite(o) ? [Math.cos(o * Math.PI / 180), -Math.sin(o * Math.PI / 180)] : null;
      let b = this.buses.get(v.vehicleId);
      const hint = hd || (b ? [x - b.rx, z - b.rz] : null);
      const snap = this.nearest(x, z, 35, hint); if (!snap) continue;
      seen.add(v.vehicleId);
      const rs = route?.shortName || route?.nullSafeShortName || trip?.routeShortName || '';
      const head = trip?.tripHeadsign || '';
      if (!b) {
        b = { id: v.vehicleId, route: rs, head, f: { ...snap }, g: { ...snap }, rx: x, rz: z, rt: tFix, cruise: 0, v: 0, dwell: 0, served: new Set(), miss: 0, first: true,
          color: /Line$/.test(rs) ? RAPID : KCM[(parseInt(v.vehicleId.split('_')[1]) || 0) % 2] };
        this.buses.set(v.vehicleId, b);
      } else if (tFix > b.rt) {
        // play the bus from where it is drawn to its newest fix over about one poll interval: it runs ~30 s behind
        // real time, but never overshoots, backs up or jumps (dead-reckoning ahead of sparse fixes overshot at stops)
        b.rx = x; b.rz = z; b.rt = tFix; b.g = { ...snap };
        const [fx, fz] = this.base(b.f), [gx, gz] = this.base(b.g), e = Math.hypot(gx - fx, gz - fz);
        if (e > 400) { b.f = { ...b.g }; b.first = true; } // e.g. after the tab was hidden: place it outright
        b.cruise = Math.min(15, e / (this.interval / 1000 * 0.85));
      }
      b.route = rs; b.head = head; b.miss = 0;
    }
    for (const [id, b] of this.buses) if (!seen.has(id) && ++b.miss >= 2) this.buses.delete(id);
    this.feedN = seen.size;
  }

  // ---------------- road graph ----------------
  buildRoads() {
    const S = this.segs = []; const ends = this.ends = new Map(); const grid = this.grid = new Map(); const C = 40;
    for (const r of this.world.roads) {
      if (r.k !== 'road' || !BUSHW.test(r.hw || '')) continue;
      const lane = r.w < 13 ? 1.6 : Math.min(r.w / 4, 3.2);
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const ax = r.p[i] / 10, az = r.p[i + 1] / 10, bx = r.p[i + 2] / 10, bz = r.p[i + 3] / 10, len = Math.hypot(bx - ax, bz - az);
        if (len < 0.05) continue;
        const si = S.length, ka = r.p[i] + ',' + r.p[i + 1], kb = r.p[i + 2] + ',' + r.p[i + 3];
        S.push({ ax, az, bx, bz, len, ux: (bx - ax) / len, uz: (bz - az) / len, lane, ka, kb });
        for (const [k, e] of [[ka, 0], [kb, 1]]) { let l = ends.get(k); if (!l) ends.set(k, l = []); l.push([si, e]); }
        for (let gx = Math.floor(Math.min(ax, bx) / C); gx <= Math.floor(Math.max(ax, bx) / C); gx++) for (let gz = Math.floor(Math.min(az, bz) / C); gz <= Math.floor(Math.max(az, bz) / C); gz++) {
          const k = gx * 100003 + gz; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(si);
        }
      }
    }
  }
  /** nearest road point: {si, t (m from a), d (+1 a->b, -1 b->a)}, direction picked from heading hint */
  nearest(x, z, maxD, hint) {
    const C = 40; let best = null, bd = maxD;
    for (let gx = Math.floor((x - maxD) / C); gx <= Math.floor((x + maxD) / C); gx++) for (let gz = Math.floor((z - maxD) / C); gz <= Math.floor((z + maxD) / C); gz++) {
      for (const si of this.grid.get(gx * 100003 + gz) || []) {
        const s = this.segs[si]; const t = Math.max(0, Math.min(s.len, (x - s.ax) * s.ux + (z - s.az) * s.uz));
        let d = Math.hypot(s.ax + s.ux * t - x, s.az + s.uz * t - z);
        // prefer segments running along the heading (a bus at a junction is on the road it points along)
        if (hint && Math.hypot(hint[0], hint[1]) > 0.5) d += 6 * (1 - Math.abs(s.ux * hint[0] + s.uz * hint[1]) / Math.hypot(hint[0], hint[1]));
        if (d < bd) { bd = d; best = { si, t, d: hint ? (s.ux * hint[0] + s.uz * hint[1] >= 0 ? 1 : -1) : 1 }; }
      }
    }
    return best;
  }
  base(f) { const s = this.segs[f.si]; return [s.ax + s.ux * f.t, s.az + s.uz * f.t]; }
  /** drive a follower `dist` metres along the road; at junctions take the branch toward `aim` (else straightest) */
  move(f, dist, aim) {
    for (let guard = 0; dist > 1e-4 && guard < 12; guard++) {
      const s = this.segs[f.si], rem = f.d > 0 ? s.len - f.t : f.t;
      if (dist <= rem) { f.t += f.d * dist; return true; }
      dist -= rem; f.t = f.d > 0 ? s.len : 0;
      const k = f.d > 0 ? s.kb : s.ka, ex = f.d > 0 ? s.bx : s.ax, ez = f.d > 0 ? s.bz : s.az;
      const cx = s.ux * f.d, cz = s.uz * f.d;
      let ax = 0, az = 0; if (aim) { ax = aim[0] - ex; az = aim[1] - ez; const l = Math.hypot(ax, az); if (l > 3) { ax /= l; az /= l; } else ax = az = 0; }
      let best = null, bs = -1e9;
      for (const [ni, e] of this.ends.get(k) || []) {
        if (ni === f.si) continue;
        const n = this.segs[ni], ox = e === 0 ? n.ux : -n.ux, oz = e === 0 ? n.uz : -n.uz;
        const straight = ox * cx + oz * cz; if (straight < -0.6) continue; // no U-turns
        const sc = straight * 0.5 + (ax || az ? (ox * ax + oz * az) * 1.5 : straight);
        if (sc > bs) { bs = sc; best = [ni, e]; }
      }
      if (!best) return false; // dead end: wait here for the next fix
      f.si = best[0]; f.d = best[1] === 0 ? 1 : -1; f.t = f.d > 0 ? 0 : this.segs[f.si].len;
    }
    return true;
  }

  // ---------------- meshes ----------------
  buildBusMesh() {
    const N = 96;
    this.mesh = new THREE.InstancedMesh(makeBusGeo(), makeLit({ vcol: true }), N); this.mesh.count = 0;
    this.mesh.frustumCulled = false; this.mesh.name = 'liveBuses'; this.scene.add(this.mesh);
    // destination signs: a small pool of sprites given to the nearest buses
    this.labels = [];
    for (let i = 0; i < (this.phone ? 4 : 6); i++) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 64;
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, fog: false }));
      sp.scale.set(7, 1.75, 1); sp.visible = false; sp.renderOrder = 5; this.scene.add(sp);
      this.labels.push({ sp, c, tex, key: '' });
    }
  }
  drawLabel(L, b) {
    const key = b.route + '|' + b.head; if (L.key === key) return; L.key = key;
    const g = L.c.getContext('2d'); g.clearRect(0, 0, 256, 64);
    g.fillStyle = 'rgba(12,14,18,0.86)'; g.beginPath(); g.roundRect(0, 6, 256, 52, 10); g.fill();
    g.fillStyle = b.color === RAPID ? '#c8312b' : '#f2c230'; g.beginPath(); g.roundRect(6, 12, 70, 40, 7); g.fill();
    g.fillStyle = b.color === RAPID ? '#fff' : '#111'; g.font = 'bold 26px "Chakra Petch", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(b.route.replace(/ Line$/, '') || '?', 41, 33, 64);
    g.fillStyle = '#ffb347'; g.textAlign = 'left'; g.font = 'bold 19px "Chakra Petch", sans-serif';
    g.fillText((b.head || 'Not in service').slice(0, 30), 84, 33, 166);
    L.tex.needsUpdate = true;
  }

  buildStops() {
    const P = [], N = [], C = [], SP = [], SN = [], SU = []; // structure (vertex colour) / signs (atlas uv)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), nm = new THREE.Matrix3();
    const push = (geo, col, tx, ty, tz, yaw, cell) => {
      const g = geo.toNonIndexed(); q.setFromAxisAngle(up, yaw); m4.compose(new THREE.Vector3(tx, ty, tz), q, new THREE.Vector3(1, 1, 1)); nm.getNormalMatrix(m4);
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m4); (cell ? SP : P).push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); (cell ? SN : N).push(v.x, v.y, v.z);
        if (cell) SU.push(cell[0] + uv.getX(i) * cell[2], cell[1] + uv.getY(i) * cell[3]); else C.push(...col);
      }
    };
    // sign atlas: one cell per distinct route list
    const sets = [...new Set(this.stops.map((s) => (s.r || []).join(' ')))];
    const CW = 64, CH = 128, cols = 8, rows = Math.ceil(sets.length / cols);
    const cv = document.createElement('canvas'); cv.width = CW * cols; cv.height = CH * rows; const g = cv.getContext('2d');
    sets.forEach((set, i) => {
      const x0 = (i % cols) * CW, y0 = Math.floor(i / cols) * CH, rs = set ? set.split(' ') : [];
      g.fillStyle = '#f4f4f0'; g.fillRect(x0, y0, CW, CH);
      g.fillStyle = '#1d3d6e'; g.fillRect(x0, y0, CW, 30); // Metro header band
      g.fillStyle = '#fff'; g.font = 'bold 17px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BUS', x0 + CW / 2, y0 + 15);
      g.fillStyle = '#d23a2a'; g.fillRect(x0, y0 + 30, CW, 4);
      g.fillStyle = '#111'; const two = rs.length > 4, fs = rs.length > 8 ? 13 : 17; g.font = `bold ${fs}px sans-serif`;
      rs.slice(0, two ? 16 : 4).forEach((r, k) => { const cx = two ? x0 + (k % 2 ? 46 : 18) : x0 + CW / 2, cy = y0 + 46 + (two ? Math.floor(k / 2) : k) * (two ? (rs.length > 8 ? 11 : 20) : 20); g.fillText(r.replace(/ Line$/, ''), cx, cy, two ? 28 : 58); });
    });
    const atlas = new THREE.CanvasTexture(cv); atlas.colorSpace = THREE.NoColorSpace; atlas.flipY = true;
    const pole = new THREE.CylinderGeometry(0.045, 0.045, 3.0, 6).translate(0, 1.5, 0);
    const sign = new THREE.BoxGeometry(0.5, 1.0, 0.04).translate(0, 2.45, 0);
    const GREY = [0.5, 0.52, 0.55], DARK = [0.16, 0.17, 0.19], GLASS = [0.55, 0.66, 0.72], WOOD = [0.45, 0.33, 0.22];
    for (const s of this.stops) {
      // face the street: nearest road (any kind) direction; the pole stands at the OSM node on the kerb
      const nr = this.nearest(s.x, s.z, 40, null); let yaw = 0, ox = 0, oz = 0;
      if (nr) { const sg = this.segs[nr.si], px = sg.ax + sg.ux * nr.t, pz = sg.az + sg.uz * nr.t; ox = s.x - px; oz = s.z - pz; const l = Math.hypot(ox, oz) || 1; ox /= l; oz /= l; yaw = Math.atan2(ox, oz); }
      s.ox = ox; s.oz = oz; // unit vector street -> kerb
      const y = this.groundAt(s.x, s.z);
      push(pole, GREY, s.x, y, s.z, yaw);
      const si = sets.indexOf((s.r || []).join(' ')), cell = [(si % cols) / cols, 1 - (Math.floor(si / cols) + 1) / rows, 1 / cols, 1 / rows];
      push(sign, null, s.x, y, s.z, yaw + Math.PI / 2, cell);
      if (s.sh) { // Metro shelter behind the pole: dark roof, glass back + side, bench
        const bx = s.x + ox * 1.6, bz = s.z + oz * 1.6, by = this.groundAt(bx, bz);
        const box = (w, h, d, lx, ly, lz, col) => { const c = Math.cos(yaw), sn = Math.sin(yaw); push(new THREE.BoxGeometry(w, h, d), col, bx + lz * sn + lx * c, by + ly, bz + lz * c - lx * sn, yaw); };
        box(3.6, 0.1, 1.7, 0, 2.5, 0, DARK);
        box(3.5, 1.9, 0.05, 0, 1.4, 0.75, GLASS);
        box(0.05, 1.9, 1.3, -1.75, 1.4, 0.1, GLASS);
        for (const sx of [-1.75, 1.75]) box(0.08, 2.5, 0.08, sx, 1.25, 0.75, DARK);
        box(1.8, 0.08, 0.4, 0.3, 0.45, 0.45, WOOD); box(1.8, 0.45, 0.06, 0.3, 0.22, 0.6, DARK);
      } else if (s.b) { const bx = s.x + ox * 1.2 + oz * 1.2, bz = s.z + oz * 1.2 - ox * 1.2; push(new THREE.BoxGeometry(1.6, 0.08, 0.42).translate(0, 0.45, 0), WOOD, bx, this.groundAt(bx, bz), bz, yaw); }
    }
    const mk = (pos, nrm, extra, name, mat) => {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      geo.setAttribute(extra[0], new THREE.Float32BufferAttribute(extra[1], extra[2])); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.name = name; m.matrixAutoUpdate = false; this.scene.add(m); return m;
    };
    if (P.length) mk(P, N, ['color', C, 3], 'busStops', makeLit({ vcol: true }));
    if (SP.length) mk(SP, SN, ['uv', SU, 2], 'busStopSigns', makeLit({ map: atlas }));
    // per-stop lookup grid for "buses stop at stops"
    this.stopGrid = new Map();
    this.stops.forEach((s, i) => { const k = Math.floor(s.x / 60) * 100003 + Math.floor(s.z / 60); let l = this.stopGrid.get(k); if (!l) this.stopGrid.set(k, l = []); l.push(i); });
  }
  stopsNear(x, z) { const out = []; for (let gx = Math.floor(x / 60) - 1; gx <= Math.floor(x / 60) + 1; gx++) for (let gz = Math.floor(z / 60) - 1; gz <= Math.floor(z / 60) + 1; gz++) for (const i of this.stopGrid?.get(gx * 100003 + gz) || []) out.push(this.stops[i]); return out; }
  nearestStop(x, z, r = 4) { let best = null, bd = r; for (const s of this.stopsNear(x, z)) { const d = Math.hypot(s.x + (s.sh ? s.ox * 1.4 : 0) - x, s.z + (s.sh ? s.oz * 1.4 : 0) - z); if (d < bd) { bd = d; best = s; } } return best; }

  // ---------------- per frame ----------------
  update(dt, player, npcs, walkers) {
    if (this.board && Math.hypot(this.board.stop.x - player.pos.x, this.board.stop.z - player.pos.z) > 16) this.closeBoard(true);
    const show = this.live;
    if (!show) { this.mesh.count = 0; for (const L of this.labels) L.sp.visible = false; return; }
    const { m, q, p, sc, up, col } = this.tmp || (this.tmp = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), sc: new THREE.Vector3(1, 1, 1), up: new THREE.Vector3(0, 1, 0), col: new THREE.Color() });
    let n = 0; const near = [];
    for (const b of this.buses.values()) {
      const [fx, fz] = this.base(b.f), [gx, gz] = this.base(b.g), s = this.segs[b.f.si], hx = s.ux * b.f.d, hz = s.uz * b.f.d;
      const ex = gx - fx, ez = gz - fz, e = Math.hypot(ex, ez), ahead = ex * hx + ez * hz > 0;
      // cruise toward the newest fix, braking (2 m/s²) to stop on it; far behind us (wrong branch / turned around): re-anchor
      let want = e > 1.5 && ahead ? Math.min(Math.max(b.cruise, 2), Math.sqrt(4 * e)) : 0;
      if (!ahead && e > 40) { b.f = { ...b.g }; b.v = 0; } // a fix a little behind (GPS noise at a stop): just wait
      // dwell at stops this route serves (kerb side, just ahead)
      if (b.dwell > 0) { b.dwell -= dt; want = 0; }
      else if (b.v > 0.5) for (const st of this.stopsNear(fx, fz)) {
        if (b.served.has(st)) continue;
        const dx = st.x - fx, dz = st.z - fz, along = dx * hx + dz * hz, side = dx * -hz + dz * hx; // side > 0: right
        if (along > -1 && along < 4 && side > 0 && side < 12) { b.served.add(st); b.dwell = 6 + Math.random() * 6; want = 0; if (b.served.size > 12) b.served.delete(b.served.values().next().value); break; }
      }
      // yield to the player / NPCs in front
      const lx = b.x ?? fx, lz = b.z ?? fz, fy = b.yaw ?? Math.atan2(hx, hz), ax = lx + Math.sin(fy) * 8, az = lz + Math.cos(fy) * 8;
      let block = Math.hypot(player.pos.x - ax, player.pos.z - az) < 6;
      if (!block && npcs) for (const a of npcs) { if (!a.hidden && Math.abs(a.x - ax) < 6 && Math.abs(a.z - az) < 6 && Math.hypot(a.x - ax, a.z - az) < 6) { block = true; break; } }
      if (!block && walkers) block = walkers.any(ax, az, 6);
      if (block) want = 0;
      b.v += Math.max(-12 * dt, Math.min(4 * dt, want - b.v));
      if (!this.move(b.f, b.v * dt, [gx, gz]) && e > 6) { b.f = { ...b.g }; b.v = 0; } // ran into a dead end: re-anchor
      // drawn pose: lane offset to the right of travel, low-passed so re-anchors and corners slide instead of jumping
      const s2 = this.segs[b.f.si], [px0, pz0] = this.base(b.f), dx = s2.ux * b.f.d, dz = s2.uz * b.f.d;
      const tx = px0 - dz * s2.lane, tz = pz0 + dx * s2.lane, tyaw = Math.atan2(dx, dz);
      if (b.x !== undefined && Math.hypot(tx - b.x, tz - b.z) > 30 && Math.hypot(b.x - player.pos.x, b.z - player.pos.z) > 150 && Math.hypot(tx - player.pos.x, tz - player.pos.z) > 150) b.first = true;
      if (b.first || b.x === undefined) { b.x = tx; b.z = tz; b.yaw = tyaw; b.y = this.groundAt(tx, tz); b.first = false; }
      else {
        const k = Math.min(1, dt * 4); b.x += (tx - b.x) * k; b.z += (tz - b.z) * k;
        let dy = tyaw - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += dy * Math.min(1, dt * 5);
        b.y = this.groundAt(b.x, b.z, b.y + 1);
      }
      if (n < this.mesh.instanceMatrix.count) {
        q.setFromAxisAngle(up, b.yaw); p.set(b.x, b.y, b.z); m.compose(p, q, sc);
        this.mesh.setMatrixAt(n, m); this.mesh.setColorAt(n, col.setHex(b.color)); n++;
      }
      const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z); if (d < 110) near.push([d, b]);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    near.sort((a, b) => a[0] - b[0]);
    this.labels.forEach((L, i) => { const b = near[i]?.[1]; L.sp.visible = !!b; if (!b) return; this.drawLabel(L, b); L.sp.position.set(b.x, b.y + 4.6, b.z); });
  }

  // ---------------- arrivals board ----------------
  promptFor(x, z) { const s = this.nearestStop(x, z); return s ? `Bus arrivals: ${s.n}` : null; }
  interact(x, z) {
    const s = this.nearestStop(x, z); if (!s) return false;
    this.openBoard(s); return true;
  }
  openBoard(stop) {
    clearTimeout(this.board?.timer);
    this.board = { stop, rows: null, err: '', t: 0 };
    this.renderBoard(true); this.refreshBoard();
  }
  closeBoard(hide) { clearTimeout(this.board?.timer); const was = this.board; this.board = null; if (hide && was && this.game.ui.open === 'info' && this.game.ui.boardOpen) this.game.ui.closeAll(); }
  async refreshBoard() {
    const B = this.board; if (!B) return;
    if (!B.stop.id) { B.err = 'No live data for this stop.'; this.renderBoard(); return; }
    try {
      const j = await this.api(`arrivals-and-departures-for-stop/${B.stop.id}.json`, '&minutesBefore=0&minutesAfter=45');
      if (this.board !== B) return;
      const now = j.currentTime || this.now();
      B.rows = (j.data.entry.arrivalsAndDepartures || []).map((a) => {
        const live = a.predicted && a.predictedArrivalTime > 0, t = live ? a.predictedArrivalTime : a.scheduledArrivalTime;
        return { r: a.routeShortName || '', h: a.tripHeadsign || '', min: Math.round((t - now) / 60000), live, dep: a.departureEnabled !== false };
      }).filter((r) => r.min >= -1).sort((a, b) => a.min - b.min).slice(0, 9);
      B.err = ''; B.t = now;
    } catch (e) {
      if (this.board !== B) return;
      B.err = e.name === 'AbortError' ? 'timed out' : e instanceof TypeError ? 'no connection' : String(e.message || e);
      if (/rate/.test(B.err) && (B.retry = (B.retry || 0) + 1) <= 3 && !B.rows) { B.timer = setTimeout(() => this.refreshBoard(), 2500 * B.retry); return; } // keep "Checking…" up
    }
    B.retry = 0;
    this.renderBoard();
    if (this.board === B) B.timer = setTimeout(() => this.refreshBoard(), document.hidden ? 60e3 : 30e3);
  }
  renderBoard(force) {
    const B = this.board, ui = this.game.ui; if (!B || !ui) return;
    if (!force && (ui.open !== 'info' || !ui.boardOpen)) return; // another panel took over: don't draw over it
    const s = B.stop, num = s.id ? s.id.split('_')[1] : '';
    let rows;
    if (B.rows) rows = B.rows.length ? B.rows.map((r) => `<div class="arr"><b class="rt${/Line$/.test(r.r) ? ' rr' : ''}">${esc(r.r.replace(/ Line$/, ''))}</b><span class="hs">${esc(r.h)}</span><span class="mn">${r.min <= 0 ? 'Now' : r.min + ' min'}<small>${r.live ? 'live' : 'scheduled'}</small></span></div>`).join('') : '<p>No buses in the next 45 minutes.</p>';
    else if (B.err) rows = `<p>Live arrivals unavailable (${esc(B.err)}).</p>`;
    else rows = '<p>Checking OneBusAway…</p>';
    const el = document.querySelector('#infocard');
    el.innerHTML = `<button class="close" data-close>✕</button><div class="kick">King County Metro${num ? ' · Stop #' + esc(num) : ''}</div><h2>${esc(s.n)}</h2>
      ${(() => { const rs = B.rows?.length ? [...new Set(B.rows.map((r) => r.r))] : s.r; return rs ? `<div class="facts"><b>Routes</b><span>${rs.map(esc).join(', ')}</span></div>` : ''; })()}
      <div class="arrivals">${rows}</div>
      <div style="font-size:11px;opacity:.55;margin-top:8px">Real time, Seattle${B.t ? ' · updated ' + new Date(B.t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' }) : ''} · Transit data: King County Metro via OneBusAway</div>`;
    if (force && ui.open && ui.open !== 'info') ui.closeAll();
    el.classList.remove('hidden'); ui.open = 'info'; ui.boardOpen = true;
    el.querySelector('[data-close]').onclick = () => { this.closeBoard(); ui.closeAll(); };
  }

  // ---------------- settings ----------------
  settingsHTML(seg) {
    const k = this.key, own = k !== OBA_KEY;
    const st = !this.enabled ? 'simulated buses' : this.live ? `${this.buses.size} live bus${this.buses.size === 1 ? '' : 'es'} nearby · updated ${Math.round((Date.now() - this.lastOk) / 1000)} s ago` : this.lastErr ? `feed unavailable (${esc(this.lastErr)}), showing simulated buses` : 'connecting…';
    return `<div class="set-row"><span>Buses</span>${seg('transit', ['live', 'sim'], ['Live (Metro)', 'Simulated'])}</div>
      <div style="font-size:12px;opacity:.8;padding:4px 0 8px;border-bottom:1px solid rgba(255,255,255,.08)">Status: ${st}.
        ${own ? `Using your OneBusAway key (…${esc(k.slice(-4))}). <button class="btn" id="obaclear" style="padding:2px 10px;font-size:12px">Use default</button>`
    : `<details style="margin-top:4px"><summary style="cursor:pointer">Own OneBusAway key</summary>Request one from oba_api_key@soundtransit.org; it stays in this browser.
        <div style="display:flex;gap:6px;margin-top:6px"><input id="obakey" type="password" autocomplete="off" spellcheck="false" placeholder="OneBusAway API key" style="flex:1;min-width:0;padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;font:inherit">
        <button class="btn" id="obasave" style="padding:4px 12px;font-size:12px">Save</button></div></details>`}
      </div>`;
  }
  bindSettings(el, rerender) {
    const save = el.querySelector('#obasave'), inp = el.querySelector('#obakey'), clr = el.querySelector('#obaclear');
    if (save) save.onclick = () => { const v = (inp.value || '').trim(); if (!/^[\w-]{4,}$/.test(v)) { this.game.ui?.toast('That does not look like a OneBusAway key.'); return; } this.setKey(v); rerender(); };
    if (inp) inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') save.click(); };
    if (clr) clr.onclick = () => { this.setKey(''); rerender(); };
  }
  /** minimap: live buses as small squares */
  mapDots(dot) { if (this.live) for (const b of this.buses.values()) dot(b.x, b.z, b.color === RAPID ? '#ff5a4a' : '#f2c230', 3); }
  debug() { return [...this.buses.values()].map((b) => ({ id: b.id, route: b.route, head: b.head, x: +b.x?.toFixed(1), z: +b.z?.toFixed(1), v: +b.v.toFixed(1), cruise: +b.cruise.toFixed(1), dwell: +b.dwell.toFixed(1), latlon: b.x !== undefined ? unproj(b.x, b.z).map((q) => +q.toFixed(5)) : null })); }
}
