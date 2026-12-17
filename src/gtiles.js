// Optional Google Photorealistic 3D Tiles mode (off by default). The player pastes their own Google Maps Platform key
// (Map Tiles API) in Settings; it is kept in this browser's localStorage only and never logged or sent anywhere except
// Google's tile endpoint. Tiles stream through NASA-AMMOS 3d-tiles-renderer (vendor/3d-tiles, loaded only when on).
// Frame: tiles arrive in ECEF metres. gameFromEcef() maps them into game space (x east, y up, z south) through a local
// ENU frame at the game origin, scaled by the game's own equirectangular factors (data.js KX/KZ) so they land on the
// OSM footprints and colliders instead of on true metres (the two differ by ~0.5 % north-south). Height: game y = 0 is
// the DEM's orthometric height at the origin; tiles are ellipsoidal, so the frame sits at originElev + geoid offset and
// a raycast calibration against our terrain removes what's left once tiles have streamed in.
// While tiles are showing our own buildings/terrain/trees/props are hidden (collision, NPCs, cars, people stay).
import * as THREE from 'three';
import { U, GLSL_COMMON } from './shared.js';
import { LAT0, LON0, KX, KZ } from './data.js';

export const KEY_STORE = 'dd.gmapsKey';
const HIDE = ['terrain', 'rooftops', 'buildings', 'gables', 'bridges', 'piers', 'dockLights', 'landmarks', 'trees', 'props', 'parkedCars', 'farCity', 'downtown'];
const GEOID_N = -23.0; // EGM/GEOID ellipsoid-minus-orthometric height near Seattle; the runtime calibration refines it

// ---------------- geodesy (WGS84) ----------------
const WA = 6378137, WF = 1 / 298.257223563, WE2 = WF * (2 - WF), D2R = Math.PI / 180;
export function llhToEcef(lat, lon, h) {
  const p = lat * D2R, l = lon * D2R, s = Math.sin(p), N = WA / Math.sqrt(1 - WE2 * s * s);
  return [(N + h) * Math.cos(p) * Math.cos(l), (N + h) * Math.cos(p) * Math.sin(l), (N * (1 - WE2) + h) * s];
}
/** True metres per degree of longitude / latitude at a latitude. */
export function metresPerDegree(lat) {
  const p = lat * D2R, s = Math.sin(p), w = Math.sqrt(1 - WE2 * s * s);
  return [D2R * (WA / w) * Math.cos(p), D2R * WA * (1 - WE2) / (w * w * w)];
}
/**
 * Matrix taking ECEF metres to game coordinates. h0 = ellipsoidal height that becomes game y = 0.
 * Horizontal axes are scaled by the game's projection factors (KX, KZ) over true metres per degree.
 */
export function gameFromEcef(h0, lat0 = LAT0, lon0 = LON0, kx = KX, kz = KZ, out = new THREE.Matrix4()) {
  const p = lat0 * D2R, l = lon0 * D2R, sp = Math.sin(p), cp = Math.cos(p), sl = Math.sin(l), cl = Math.cos(l);
  const e = [-sl, cl, 0], n = [-sp * cl, -sp * sl, cp], u = [cp * cl, cp * sl, sp];
  const [mx, mz] = metresPerDegree(lat0), sx = kx / mx, sz = kz / mz;
  const P = llhToEcef(lat0, lon0, h0), dot = (a) => a[0] * P[0] + a[1] * P[1] + a[2] * P[2];
  const rx = e.map((v) => v * sx), ry = u, rz = n.map((v) => -v * sz);
  return out.set(
    rx[0], rx[1], rx[2], -dot(rx),
    ry[0], ry[1], ry[2], -dot(ry),
    rz[0], rz[1], rz[2], -dot(rz),
    0, 0, 0, 1);
}

// The game's equirectangular x/z are not true metres (KX, KZ vs WGS84 metres per degree). The tiles group keeps a
// rigid ENU frame (3d-tiles-renderer wants uniform scale for its screen-space error) and the tile shader scales x/z.
export function anisoScale(lat0 = LAT0, kx = KX, kz = KZ) { const [mx, mz] = metresPerDegree(lat0); return [kx / mx, kz / mz]; }
const ANISO = { value: new THREE.Vector2(...anisoScale()) };

// ---------------- tile material: display-space texture + the game's fog and night ----------------
const TILE_VS = /* glsl */`
uniform vec2 uAniso;
varying vec3 vW; varying vec2 vUv; varying vec3 vC;
void main(){ vUv = uv; vC = vec3(1.0);
#ifdef USE_COLOR
  vC = color;
#endif
  vec4 w = modelMatrix * vec4(position, 1.0); w.xz *= uAniso; // true metres -> the game's projection (see ANISO)
  vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const TILE_FS = /* glsl */`
${GLSL_COMMON}
uniform sampler2D map; uniform float uHasMap; uniform vec3 uBase;
varying vec3 vW; varying vec2 vUv; varying vec3 vC;
void main(){
  vec3 c = (uHasMap > 0.5 ? texture2D(map, vUv).rgb : uBase) * vC;
  // photogrammetry already carries daylight: follow the sun colour a little and darken for night
  c *= mix(vec3(1.0), uSunTint, 0.45) * (1.0 - 0.8 * uNight);
  c += c * nightLight(vW) * 1.8;
  gl_FragColor = vec4(applyFog(c, vW), 1.0);
}`;
function tileMaterial(src, vcol) {
  const map = src.map || null;
  if (map) map.colorSpace = THREE.NoColorSpace; // the game shades in display space (shared.js)
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uAniso: ANISO, map: { value: map }, uHasMap: { value: map ? 1 : 0 }, uBase: { value: map ? new THREE.Color(1, 1, 1) : (src.color || new THREE.Color(0.6, 0.6, 0.6)).clone() } },
    vertexShader: TILE_VS, fragmentShader: TILE_FS, side: THREE.FrontSide, vertexColors: !!vcol,
  });
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class GTiles {
  /** ctx: { scene, camera, renderer, post, game, phone } */
  constructor(ctx) {
    Object.assign(this, ctx);
    this.tiles = null; this.active = false; this.showing = false; this.failed = null;
    this.h0 = 6.2 - ctx.game.world.height.water + GEOID_N; // world.height.water = 6.2 - originElev (build_world.mjs)
    this.yAdj = 0; this.calT = 4; this.calOk = 0; this.calAt = null; this.attrT = 0; this.hideT = 0; this.errN = 0;
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
  }
  get key() { try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; } }
  setKey(k) { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch { /* */ } }

  setEnabled(on) { if (on) this.start(); else this.stop(); }

  /** test: { url } streams any ECEF 3D Tiles tileset without Google auth (dev alignment checks only). */
  async start(test = null) {
    if (this.active) return;
    const key = this.key.trim();
    if (!key && !test) { this.fail('Paste your Google Maps API key in Settings first.', false); return; }
    this.active = true; this.failed = null; this.errN = 0; this.yAdj = 0; this.calOk = 0; this.calT = 4; this.calAt = null;
    let mod;
    try { mod = await import('../vendor/3d-tiles/3d-tiles.module.js'); } catch (e) { this.fail('Could not load the 3D tiles module.'); console.warn('gtiles: module load failed', e && e.message); return; }
    if (!this.active) return; // turned off while loading
    const { TilesRenderer, GoogleCloudAuthPlugin, GLTFExtensionsPlugin, TileCompressionPlugin, DRACOLoader } = mod;
    const tiles = new TilesRenderer(test ? test.url : undefined);
    if (!test) tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true }));
    const draco = new DRACOLoader().setDecoderPath(new URL('../vendor/3d-tiles/draco/', import.meta.url).href);
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    tiles.registerPlugin(new TileCompressionPlugin());
    tiles.errorTarget = this.phone ? 12 : 6; // screen-space error in pixels of our low internal resolution (853x480 desktop): lower = sharper
    tiles.lruCache.minSize = this.phone ? 300 : 900; tiles.lruCache.maxSize = this.phone ? 500 : 1600;
    if ('maxBytesSize' in tiles.lruCache) tiles.lruCache.maxBytesSize = (this.phone ? 0.25 : 0.6) * 2 ** 30;
    tiles.group.name = 'gtiles'; tiles.group.matrixAutoUpdate = false;
    tiles.addEventListener('load-model', ({ scene }) => scene.traverse((o) => {
      if (!o.isMesh) return; o.userData.noCast = true;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const nm = ms.map((m) => tileMaterial(m, m.vertexColors && o.geometry.attributes.color)); ms.forEach((m) => m.dispose());
      o.material = Array.isArray(o.material) ? nm : nm[0];
    }));
    tiles.addEventListener('load-error', (ev) => {
      this.errN++;
      // root tileset failure (bad key, Map Tiles API not enabled, quota, offline) or a burst of tile failures
      if (!ev.tile || (this.errN > 25 && !this.showing)) {
        const st = String(ev.error && ev.error.message || '').match(/\b(4\d\d|5\d\d)\b/);
        this.fail(st && /40[03]/.test(st[1]) ? 'Google rejected the API key (check Map Tiles API is enabled and the key restrictions).' : st && st[1] === '429' ? 'Google 3D tiles quota reached for this key.' : 'Could not reach Google 3D tiles.');
      }
    });
    this.tiles = tiles;
    this.applyFrame();
    tiles.setCamera(this.camera);
    this.scene.add(tiles.group);
    this.attrEl = this.attrEl || this.makeAttr();
    this.game.ui?.toast('Loading Google 3D tiles…');
  }

  stop() {
    this.active = false;
    if (this.tiles) { this.scene.remove(this.tiles.group); try { this.tiles.dispose(); } catch { /* */ } this.tiles = null; }
    this.setShowing(false);
  }

  fail(msg, classic = true) {
    this.failed = msg; this.stop();
    if (this.game.settings.gtiles === 'on') this.game.setSetting('gtiles', 'off');
    this.game.ui?.toast(msg + (classic ? ' Back to the classic world.' : ''), 5);
    this.refreshSettings();
  }
  refreshSettings() { if (this.game.ui?.open === 'settings' && this.rerender) this.rerender(); }

  applyFrame() {
    const g = this.tiles.group;
    const [mx, mz] = metresPerDegree(LAT0); // rigid frame; the shader applies the x/z projection scale
    gameFromEcef(this.h0 + this.yAdj, LAT0, LON0, mx, mz, g.matrix);
    g.matrixWorldNeedsUpdate = true; g.updateMatrixWorld(true);
  }

  setShowing(on) {
    if (this.showing === on) return;
    this.showing = on;
    for (const o of this.scene.children) if (HIDE.includes(o.name)) o.visible = !on;
    if (this.game.shadows) { if (on) { this.shadowWas = this.game.shadows.enabled; this.game.shadows.enabled = false; } else if (this.shadowWas !== undefined) this.game.shadows.enabled = this.shadowWas; }
    if (this.attrEl) this.attrEl.style.display = on ? 'block' : 'none';
    this.refreshSettings();
  }

  /** Call once per frame after the camera has moved, before rendering. */
  update(dt = 1 / 60) {
    const t = this.tiles; if (!t) return;
    this.camera.updateMatrixWorld();
    t.setResolution(this.camera, Math.max(320, this.post.iw || 640), Math.max(240, this.post.ih || 448));
    t.update();
    const vis = t.visibleTiles ? t.visibleTiles.size : 0;
    if (!this.showing && vis > 0 && t.rootTileset) this.setShowing(true);
    if (this.showing && (this.hideT -= dt) <= 0) { // season rebuilds re-add hidden groups
      this.hideT = 1; for (const o of this.scene.children) if (HIDE.includes(o.name)) o.visible = false;
    }
    if (this.showing && (this.attrT -= dt) <= 0) { this.attrT = 0.5; this.updateAttr(); }
    if (this.showing && (this.calT -= dt) <= 0) this.calibrate();
  }

  // Raycast the tiles over open ground around the player and shift them so their ground meets our terrain.
  calibrate() {
    const t = this.tiles, p = this.game.player.pos, sp = this.game.spatial;
    if (t.loadProgress !== undefined && t.loadProgress < 1) { this.calT = 1; return; }
    if (this.calOk >= 2 && this.calAt && Math.hypot(p.x - this.calAt[0], p.z - this.calAt[1]) < 300) { this.calT = 5; return; }
    const d = [], down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    for (const [dx, dz] of [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18], [30, 30], [-30, 30], [30, -30], [-30, -30], [45, 0], [-45, 0], [0, 45], [0, -45]]) {
      const x = p.x + dx, z = p.z + dz;
      if (sp.nearestBuilding(x, z, 5) || this.game.isWater(x, z)) continue;
      const g = this.game.groundAt(x, z); o.set(x, g + 120, z); this.ray.set(o, down); this.ray.far = 260;
      const hit = this.ray.intersectObject(t.group, true)[0];
      if (hit) d.push(hit.point.y - g);
    }
    this.calT = 3;
    if (d.length < 4) return;
    d.sort((a, b) => a - b); const med = d[d.length >> 1];
    if (Math.abs(med) > 40) return; // nonsense (tiles not near yet)
    if (Math.abs(med) < 0.25) { this.calOk++; this.calAt = [p.x, p.z]; return; }
    this.yAdj += med; this.calOk = 0; this.applyFrame(); // raising the frame origin lowers the tiles
  }

  // ---------------- attribution (Google logo text + per-tile data credits, required while tiles show) ----------------
  makeAttr() {
    const el = document.createElement('div'); el.id = 'gtiles-attr';
    el.style.cssText = 'position:fixed;right:calc(8px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));z-index:6;display:none;max-width:min(560px,70vw);text-align:right;font:11px/1.3 Arial,Helvetica,sans-serif;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000;pointer-events:none';
    // Official Google Maps logo (Google Maps Attribution Assets kit, dark-outline variant for 3D scenes), then the
    // tiles' own data credits on one line, kept clear of the logo. The note says which part of the scene is Google's.
    el.innerHTML = '<div style="display:flex;align-items:center;justify-content:flex-end;gap:14px"><span class="gt-c"></span><img src="vendor/google/google_maps_logo.svg" alt="Google Maps" width="88" height="18" style="display:block;flex:none"></div>'
      + '<div style="opacity:.8;margin-top:3px">Buildings, terrain and trees: Google Maps 3D tiles · people, Dubs, traffic and UI: DAWG DAZE</div>';
    document.body.appendChild(el);
    return el;
  }
  updateAttr() {
    const list = []; try { this.tiles.getAttributions(list); } catch { /* */ }
    const txt = list.filter((a) => a.type === 'string' && a.value).map((a) => a.value).join('; ');
    this.attrEl.querySelector('.gt-c').textContent = txt;
  }

  // ---------------- settings UI (rendered inside ui.js showSettings) ----------------
  settingsHTML(seg) {
    const k = this.key;
    const status = this.showing ? 'streaming' : this.active ? 'loading…' : this.failed ? esc(this.failed) : '';
    return `<div class="set-row"><span>Google 3D tiles <small style="opacity:.6">(beta, desktop first)</small></span>${seg('gtiles', ['off', 'on'], ['Off', 'On'])}</div>
      <div style="font-size:12px;opacity:.8;padding:6px 0 8px;border-bottom:1px solid rgba(255,255,255,.08)">
        ${k ? `Key saved in this browser only (…${esc(k.slice(-4))}). <button class="btn" id="gtclear" style="padding:2px 10px;font-size:12px">Forget key</button>`
    : `Photorealistic Google buildings need your own free Google Maps Platform API key: in Google Cloud Console create a project and an API key,
        enable the <b>Map Tiles API</b>, and restrict the key by HTTP referrer to this site. Paste it here; it stays in this browser (localStorage) and is only sent to Google.
        <div style="display:flex;gap:6px;margin-top:6px"><input id="gtkey" type="password" autocomplete="off" spellcheck="false" placeholder="Paste API key" style="flex:1;min-width:0;padding:6px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;font:inherit">
        <button class="btn" id="gtsave" style="padding:4px 12px;font-size:12px">Save</button></div>`}
        ${status ? `<div style="margin-top:4px;opacity:.85">Status: ${status}</div>` : ''}
      </div>`;
  }
  bindSettings(el, rerender) {
    this.rerender = rerender;
    const save = el.querySelector('#gtsave'), inp = el.querySelector('#gtkey'), clr = el.querySelector('#gtclear');
    if (save) save.onclick = () => { const v = (inp.value || '').trim(); if (!/^[\w-]{20,}$/.test(v)) { this.game.ui?.toast('That does not look like an API key.'); return; } this.setKey(v); rerender(); };
    if (inp) inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') save.click(); };
    if (clr) clr.onclick = () => { this.setKey(''); if (this.game.settings.gtiles === 'on') this.game.setSetting('gtiles', 'off'); else this.stop(); rerender(); };
  }
}
