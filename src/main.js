// DAWG DAZE — boot, world assembly, game loop, title flyover, debug handles.
import * as THREE from 'three';
import { U, makeLit, GLSL_COMMON, rng, hash2 } from './shared.js';
import { loadData, initHeight, ground, proj } from './data.js';
import { createSky, TOD } from './sky.js';
import { buildTerrain } from './terrain.js';
import { buildBuildings, SKIP, DROP } from './buildings.js';
import { Spatial } from './spatial.js';
import { buildTrees, buildProps, mergeGeos } from './trees.js';
import { Post } from './post.js';
import { Player, LOOKS } from './player.js';
import { initInput, pollInput, input, take, setInputEnabled, clearPressed } from './input.js';
import { Nav } from './nav.js';
import { NPCs } from './npc.js';
import { Dubs, Ducks } from './dubs.js';
import { UI } from './ui.js';
import { Activities } from './activities.js';
import { initShadows } from './shadows.js';
import { buildDestinations, PASSPORT, infoFor, INFO } from './places.js';
import { loadLandmarks } from './landmarks/index.js';
import * as TEX from './textures.js';
import { applyOverrides } from './styles.js';
import { buildBridges } from './bridges.js';
import { buildParking } from './parking.js';
import { buildFarCity } from './farcity.js';
import { buildTraffic, WalkerGrid } from './traffic.js';
import { buildPiers } from './piers.js';
import { buildContactAO } from './contactao.js';
import { buildGables } from './gables.js';
import { solidifyLandmarks } from './landsolid.js';
import { GTiles } from './gtiles.js';
import { Transit } from './transit.js';

const params = new URLSearchParams(location.search);
const SNAP = params.has('snap');
const bar = document.querySelector('#bar i'), msg = document.getElementById('loadmsg');
const setLoad = (f, m) => { bar.style.width = `${Math.round(f * 100)}%`; if (m) msg.textContent = m; };
const frame = () => new Promise((r) => setTimeout(r, 0));

// ---------------- settings ----------------
// game hours per real second: 'fast' 1 s = 1 game min; 'campus' 1 s = 10 game s, slow enough to watch the class rhythm
const CLOCK_RATE = { fast: 1 / 60, campus: 1 / 360 };
const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
const DEFAULTS = { era: 'ps2', quality: 'auto', clock: 'fast', season: 'spring', rain: '0', people: PHONE ? '30' : '50', sens: 1, transit: 'live' };
let settings = { ...DEFAULTS };
try { Object.assign(settings, JSON.parse(localStorage.getItem('dd.settings') || '{}')); } catch { /* */ }
for (const k of ['era', 'season', 'rain', 'hour']) if (params.has(k) && k !== 'hour') settings[k] = params.get(k);
const PRESETS = {
  low: { lines: { ps2: 360, ps3: 540 }, terrainNear: 300, treeRange: 450, treeDensity: 0.55, groundTex: 2048 },
  medium: { lines: { ps2: 448, ps3: 640 }, terrainNear: 380, treeRange: 600, treeDensity: 0.8, groundTex: PHONE ? 2048 : 4096 },
  high: { lines: { ps2: 480, ps3: 720 }, terrainNear: 450, treeRange: 750, treeDensity: 1.0, groundTex: PHONE ? 2048 : 4096 },
};
// 'auto' starts at medium on phones / high elsewhere and steps down a tier if the frame rate stays low (see loop)
let autoTier = PHONE ? 'medium' : 'high';
const qName = () => (settings.quality === 'auto' ? autoTier : settings.quality);
const quality = { ...PRESETS[qName()] };
// sun shadow map half-width; instanced casters (trees) further than 2.5x this from the camera skip the shadow pass
// (covers the map's forward offset + corners + the culler's 20 m refresh step)
const SHADOW_R = PHONE ? 60 : 85;
quality.shadowCastR = SHADOW_R * 2.5;

async function boot() {
  setLoad(0.02, 'Downloading the U District…');
  const world = await loadData((f) => setLoad(0.02 + f * 0.6));
  initHeight(world);
  setLoad(0.64, 'Raising the hills…'); await frame();

  // ---------------- renderer ----------------
  const canvas = document.getElementById('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: SNAP });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = true; renderer.setClearColor(0x8090a0);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.getElementById('loaderr').style.display = 'block'; document.getElementById('loaderr').innerHTML = 'The graphics context was lost. <a href="?" style="color:#fff">Tap to reload</a>'; document.getElementById('curtain').classList.remove('gone'); try { localStorage.setItem('dd.settings', JSON.stringify({ ...settings, quality: 'low' })); } catch { /* */ } });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 9000);
  const post = new Post(renderer); post.setEra(settings.era, quality.lines[settings.era]);
  // value-noise texture for shaders
  {
    const N = 256, d = new Uint8Array(N * N * 4), r = rng(1); for (let i = 0; i < d.length; i++) d[i] = (r() * 255) | 0;
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; U.uNoise.value = t;
  }

  applyOverrides(world);
  // OSM building=houseboat comes through as 'house': footprints that sit at lake level become low floating homes
  for (const b of world.buildings) if (b.c === 'house' && Math.abs(b.y - world.height.water) < 1.5) { b.c = 'houseboat'; b.h = Math.min(b.h, b.r.length > 12 ? 6 : 5.2); b.y = world.height.water + 0.35; }
  // landmarks first so the extrusions they replace (and those outlines' parts) are skipped everywhere
  const landmarks = await loadLandmarks();
  for (const L of landmarks) { (L.replaces || []).forEach((id) => { SKIP.add(id); if (L.dropCollision) DROP.add(id); }); }
  // optional prep(world): a landmark may correct its outline (lidar-measured walls, generated roof-level parts) before anything is built
  for (const L of landmarks) if (L.prep) { try { L.prep(world); } catch (e) { console.warn('landmark prep failed:', L.file, e); } }
  // OSM 3D: an outline whose parts cover it is drawn as its parts; parts of landmark-replaced outlines are dropped
  // building:part handling. Parts replace the outline, but when every part floats (min_height > 1 m, i.e. OSM only
  // mapped the upper floors) the outline is kept as the ground-floor podium up to the lowest part, so nothing hovers
  // and the player can't walk underneath.
  // Also when the ground-level parts cover under 55% of the outline (OSM mapped only the tower pieces): podium up to
  // the lowest floating part.
  const partsOf = new Map();
  for (const b of world.buildings) if (b.pid) { if (!partsOf.has(b.pid)) partsOf.set(b.pid, []); partsOf.get(b.pid).push(b); }
  const pipR = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i] / 10, zi = r[i + 1] / 10, xj = r[j] / 10, zj = r[j + 1] / 10; if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
  const podiumH = (b) => {
    const ps = partsOf.get(b.id); if (!ps) return 0;
    const lowParts = ps.filter((p) => (p.mh || 0) <= 1), floatMin = Math.min(...ps.filter((p) => (p.mh || 0) > 1).map((p) => p.mh));
    if (!isFinite(floatMin)) return 0;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.r.length; i += 2) { x0 = Math.min(x0, b.r[i] / 10); x1 = Math.max(x1, b.r[i] / 10); z0 = Math.min(z0, b.r[i + 1] / 10); z1 = Math.max(z1, b.r[i + 1] / 10); }
    const st = Math.max(1.5, Math.sqrt((x1 - x0) * (z1 - z0) / 400)); let inN = 0, cov = 0;
    for (let x = x0 + st / 2; x < x1; x += st) for (let z = z0 + st / 2; z < z1; z += st) { if (!pipR(x, z, b.r)) continue; inN++; if (lowParts.some((p) => pipR(x, z, p.r))) cov++; }
    return inN && cov / inN < 0.55 ? floatMin : 0;
  };
  for (const b of world.buildings) {
    if (b.hp && !SKIP.has(b.id)) { const m = podiumH(b); if (m > 1) { b.h = m; b.podium = 1; } else b.hidden = 1; }
    if (b.pid && SKIP.has(b.pid)) b.hidden = 1;
  }
  // lidar roof levels (tools/lidar_levels.py): generated parts g=1 stand on b.sb (outline or a lower level) and take
  // the outline's style, name and collisions; they go when their outline is hidden or replaced
  { const byId = new Map(world.buildings.map((b, i) => [b.id, i]));
    for (const b of world.buildings) {
      if (!b.g) continue;
      const pi = byId.get(b.pid); b.par = world.buildings[pi]; b.pbi = pi; b.sup = world.buildings[byId.get(b.sb)];
      if (!b.par || !b.sup || b.par.hidden || b.par.c === 'houseboat' || SKIP.has(b.pid)) { b.hidden = 1; continue; }
      (b.par.kids || (b.par.kids = [])).push(b);
    } }
  { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; U.uLightMap.value = t; }
  const sky = createSky(scene);
  const terrain = buildTerrain(scene, world, quality);
  setLoad(0.72, 'Laying bricks in Red Square…'); await frame();

  const bld = buildBuildings(scene, world);
  buildGables(scene, world);
  const spatial = new Spatial(world, bld.colliders);
  buildBridges(scene, world);
  buildPiers(scene, world);
  const contactAO = buildContactAO(scene, world);
  setLoad(0.8, 'Building the landmarks…'); await frame();
  const lmGroup = new THREE.Group(); lmGroup.name = 'landmarks'; scene.add(lmGroup);
  const buildingRec = (key) => { const b = world.buildings.find((q) => q.id === key || q.n === key); if (!b) return null; if (!b.ring) { b.ring = []; for (let i = 0; i < b.r.length; i += 2) b.ring.push([b.r[i] / 10, b.r[i + 1] / 10]); } return b; };
  const lmUpdaters = [];
  for (const L of landmarks) {
    try {
      const g = new THREE.Group(); g.name = L.name || L.file; lmGroup.add(g);
      const res = L.build({ THREE, group: g, makeLit, U, GLSL_COMMON, ground, proj, world, spatial, building: buildingRec, tex: TEX, mergeGeos, rng, hash2, scene, camera, ao: contactAO, lightPool: terrain.lightPool }) || {};
      if (typeof res.update === 'function') lmUpdaters.push(res.update);
    } catch (e) { console.warn('landmark failed:', L.file, e); }
  }
  setLoad(0.86, 'Planting cherry trees on the Quad…'); await frame();
  let trees = buildTrees(scene, world, spatial, quality, settings.season);
  const props = buildProps(scene, world);
  const parking = buildParking(scene, world, spatial);
  buildFarCity(scene, world, terrain.DET);
  setLoad(0.9, 'Waking everyone up…'); await frame();

  const nav = new Nav(world);
  const D = buildDestinations(world, nav, spatial);
  const npcs = new NPCs(scene, world, nav, D, { count: +settings.people, pool: 720, far: 450, LOOKS, spatial });
  const player = new Player(scene, spatial);
  const [fx, fz] = proj(47.65380, -122.30780); // Drumheller Fountain
  const fountainY = ground(fx, fz);
  const dubs = new Dubs(scene, spatial, proj(47.65470, -122.30860), [fx, fz]);
  // duck water level: the fountain pool surface (landmark may override via world.fountainWaterY)
  const ducks = new Ducks(scene, [fx, fz, world.fountainWaterY ?? fountainY + 0.35], 11, 9);

  // rain streaks
  const rainN = PHONE ? 1200 : 3000;
  const rainGeo = new THREE.BufferGeometry(); const rp = new Float32Array(rainN * 6); rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rainSeed = new Float32Array(rainN * 3); { const r = rng(3); for (let i = 0; i < rainN; i++) { rainSeed[i * 3] = r() * 60 - 30; rainSeed[i * 3 + 1] = r() * 30; rainSeed[i * 3 + 2] = r() * 60 - 30; } }
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xb8c4d0, transparent: true, opacity: 0.45 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);

  const campusRings = world.campus.map((r) => r);
  // Walkable decks over water/terrain (Montlake Bridge). Linear ramp along the given axis.
  const surfaces = world.surfaces || [];
  // spatial grid over surfaces (3k+ with docks/bridges): built lazily, rebuilt if the list grows
  const SG = 32; let sGrid = null, sGridN = 0;
  const buildSGrid = () => { sGrid = new Map(); sGridN = surfaces.length; for (const s of surfaces) {
    let x0, z0, x1, z1; if (s.tri) { const t = s.tri; x0 = Math.min(t[0], t[2], t[4]); x1 = Math.max(t[0], t[2], t[4]); z0 = Math.min(t[1], t[3], t[5]); z1 = Math.max(t[1], t[3], t[5]); }
    else if (s.seg) { x0 = Math.min(s.seg[0], s.seg[2]) - s.w; x1 = Math.max(s.seg[0], s.seg[2]) + s.w; z0 = Math.min(s.seg[1], s.seg[3]) - s.w; z1 = Math.max(s.seg[1], s.seg[3]) + s.w; }
    else { x0 = Math.min(s.x0, s.x1); x1 = Math.max(s.x0, s.x1); z0 = Math.min(s.z0, s.z1); z1 = Math.max(s.z0, s.z1); }
    for (let gx = Math.floor(x0 / SG); gx <= Math.floor(x1 / SG); gx++) for (let gz = Math.floor(z0 / SG); gz <= Math.floor(z1 / SG); gz++) { const k = gx * 100003 + gz; let a = sGrid.get(k); if (!a) sGrid.set(k, a = []); a.push(s); } } };
  const surfaceAt = (x, z) => {
    if (!sGrid || sGridN !== surfaces.length) buildSGrid();
    const cell = sGrid.get(Math.floor(x / SG) * 100003 + Math.floor(z / SG)); if (!cell) return null;
    let best = null;
    for (const s of cell) {
      if (s.tri) { // flat walkable triangle (landmark steps / terraces)
        const t = s.tri, d1 = (x - t[2]) * (t[1] - t[3]) - (t[0] - t[2]) * (z - t[3]), d2 = (x - t[4]) * (t[3] - t[5]) - (t[2] - t[4]) * (z - t[5]), d3 = (x - t[0]) * (t[5] - t[1]) - (t[4] - t[0]) * (z - t[1]);
        if (((d1 < 0) || (d2 < 0) || (d3 < 0)) && ((d1 > 0) || (d2 > 0) || (d3 > 0))) continue;
        if (best === null || s.y0 > best) best = s.y0; continue;
      }
      if (s.seg) {
        const [x0, z0, x1, z1] = s.seg;
        if (x < Math.min(x0, x1) - s.w || x > Math.max(x0, x1) + s.w || z < Math.min(z0, z1) - s.w || z > Math.max(z0, z1) + s.w) continue; // cheap reject
        const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2));
        if (Math.hypot(x - x0 - dx * t, z - z0 - dz * t) > s.w) continue;
        const y = s.y0 + (s.y1 - s.y0) * t; if (best === null || y > best) best = y;
        continue;
      }
      if (x < Math.min(s.x0, s.x1) || x > Math.max(s.x0, s.x1) || z < Math.min(s.z0, s.z1) || z > Math.max(s.z0, s.z1)) continue;
      const t = s.axis === 'x' ? (x - s.x0) / ((s.x1 - s.x0) || 1) : (z - s.z0) / ((s.z1 - s.z0) || 1);
      const y = s.y0 + (s.y1 - s.y0) * Math.max(0, Math.min(1, t)); if (best === null || y > best) best = y;
    }
    return best;
  };
  const groundAt = (x, z, y) => { const g = ground(x, z), s = surfaceAt(x, z); if (s === null || s < g) return g; return (y === undefined || y > s - 1.2 || s - g < 1.0) ? s : g; }; // deck within 1 m of terrain (its ends): always step on
  const solid = solidifyLandmarks(lmGroup, spatial, world, (x, z) => { const t = ground(x, z), s2 = surfaceAt(x, z); return s2 !== null && s2 > t && s2 < t + 8 ? s2 : t; }); // landmark walls block, steps/terraces are walkable
  if (location.search.includes('debug')) console.log('landmark solids', solid);
  // preset -> live systems: terrain LOD distance and lines are read each frame / on resize; tree crowns need a new range
  const applyQuality = () => {
    Object.assign(quality, PRESETS[qName()]);
    if (game.shadows) game.shadows.enabled = qName() !== 'low';
    trees.setRange(quality.treeRange);
    post.setEra(settings.era, quality.lines[settings.era]);
  };
  const game = {
    world, terrain, spatial, nav, npcs, player, dubs, settings, tod: TOD, stamps: new Set(), waypoint: null, get touch() { return input.touch; },
    weekday: new Date().getDay(), season: settings.season, get rain() { return TOD.rain; }, npcRadius: 260, hour: 10.5, finals: false,
    isWater: (x, z) => world.isWater(x, z) && surfaceAt(x, z) === null,
    groundAt,
    onCampus: (x, z) => campusRings.some((r) => Spatial.pip(x, z, r, 0.1)),
    addressName: (b) => b.ad || null,
    placeName: () => spatial.placeAt(player.pos.x, player.pos.z)?.n || null,
    streetName: () => { let best = null, bd = 30; for (const r of world.roads) { if (!r.n || r.k !== 'road') continue; for (let i = 0; i + 3 < r.p.length; i += 2) { const x0 = r.p[i] / 10, z0 = r.p[i + 1] / 10, x1 = r.p[i + 2] / 10, z1 = r.p[i + 3] / 10, dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((player.pos.x - x0) * dx + (player.pos.z - z0) * dz) / L2)); const d = Math.hypot(player.pos.x - x0 - dx * t, player.pos.z - z0 - dz * t); if (d < bd) { bd = d; best = r.n; } } } return best; },
    nearestBuildingInfo: () => { const nb = spatial.nearestBuilding(player.pos.x, player.pos.z, 25); if (!nb) return null; const b = world.buildings[nb.bi]; const p = (b.p || []).map((i) => world.pois[i].n); return { name: b.n, c: b.c, inside: p.slice(0, 2).join(' and ') }; },
    dubsInfo: () => { const dx = dubs.x - player.pos.x, dz = dubs.z - player.pos.z; const ang = Math.atan2(dx, -dz) * 180 / Math.PI; const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']; return { dist: Math.hypot(dx, dz), dir: 'to the ' + dirs[Math.round(((ang + 360) % 360) / 45) % 8], x: dubs.x, z: dubs.z }; },
    setSetting: (k, v) => {
      settings[k] = v; try { localStorage.setItem('dd.settings', JSON.stringify(settings)); } catch { /* */ }
      if (k === 'era') { post.setEra(v, quality.lines[v]); }
      if (k === 'quality') { if (v === 'auto') autoTier = PHONE ? 'medium' : 'high'; applyQuality(); post.scale = 1; post.setEra(settings.era, quality.lines[settings.era]); }
      if (k === 'rain') TOD.rain = +v;
      if (k === 'season') { trees.dispose(); trees = buildTrees(scene, world, spatial, quality, v, false); /* same trunks: keep the first build's colliders */ trees.culler.update(camera, true); game.shadows?.reclassify(); game.season = v; TOD.dayOfYear = { spring: 85, summer: 180, autumn: 290, winter: 350 }[v]; }
      if (k === 'people') { npcs.max = Math.min(+v, npcs.crowd.max); if (npcs.far) npcs.far.max = Math.min(npcs.far.cap, npcs.max * 5); }
      if (k === 'transit') game.transit?.setEnabled(v !== 'sim');
    },
    toTitle: () => toTitle(),
    get qualityTier() { return qName(); },
    onUIClose: () => { if (state === 'play') setInputEnabled(true); },
  };
  npcs.crowd.max = Math.max(npcs.crowd.max, 90); // allow raising later
  TOD.dayOfYear = { spring: 85, summer: 180, autumn: 290, winter: 350 }[settings.season] || 85;
  TOD.rain = +settings.rain; U.uWet.value = TOD.rain > 0.2 ? 1 : 0; // start already wet when loading into drizzle
  TOD.hour = params.has('hour') ? +params.get('hour') : 10.5;
  const walkerGrid = new WalkerGrid();
  const traffic = buildTraffic(scene, world, groundAt, PHONE ? 48 : 70, { hideBuses: () => game.transit?.live });
  // live King County Metro buses + bus stops with arrivals boards (src/transit.js); snapshots stay simulated unless ?transit
  const transit = game.transit = new Transit({ scene, world, groundAt, game, phone: PHONE, autostart: !SNAP || params.has('transit') });
  const cyclists = buildTraffic(scene, world, groundAt, PHONE ? 12 : 16, { trail: true });
  const ui = new UI(game);
  game.ui = ui;
  const acts = new Activities(game); game.acts = acts;
  initInput(canvas);

  // spawn: Red Square, looking east at Suzzallo
  player.place(-20, 6, Math.PI / 2);
  dubs.x = -14; dubs.z = 10;

  // ---------------- state / title ----------------
  let state = 'title';
  const titleEl = document.getElementById('title'), hudEl = document.getElementById('hud'), touchEl = document.getElementById('touch');
  const fly = { i: 0, t: 0 };
  const FLY = ['Red Square', 'Suzzallo Library', 'Drumheller Fountain', 'The Quad', 'Husky Stadium', 'The Ave', 'Denny Hall', 'Montlake Cut', 'Greek Row'].map((n) => PASSPORT.find((p) => p.n === n)).filter(Boolean);
  function toTitle() { state = 'title'; ui.closeAll(); titleEl.classList.remove('hidden'); hudEl.classList.add('hidden'); touchEl.classList.add('hidden'); setInputEnabled(false); document.exitPointerLock?.(); }
  function play() { state = 'play'; titleEl.classList.add('hidden'); hudEl.classList.remove('hidden'); if (input.touch) touchEl.classList.remove('hidden'); setInputEnabled(true); clearPressed(); ui.banner('University of Washington', 'Red Square'); }
  titleEl.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'play') play();
    if (a === 'settings') ui.showSettings();
    if (a === 'custom') { titleEl.classList.add('hidden'); state = 'custom'; ui.showCustom(() => { ui.closeAll(); state = 'title'; titleEl.classList.remove('hidden'); }); }
  }));

  // ---------------- interaction ----------------
  let placeT = 0, lastBannerPlace = null;
  function interact() {
    const p = player.pos;
    if (Math.hypot(dubs.x - p.x, dubs.z - p.z) < 2.6) { dubs.pet(); acts.emit('pet'); ui.toast(`You pet Dubs. Good boy! ♥ ${Math.round(dubs.affection)}`); return; }
    const a = npcs.nearestTo(p.x, p.z, 2.8);
    if (a) { setInputEnabled(false); document.exitPointerLock?.(); ui.talk(a); acts.emit('talk'); return; }
    if (acts.mg.interact()) return;
    if (transit.interact(p.x, p.z)) return;
    const nb = spatial.nearestBuilding(p.x, p.z, 7);
    if (nb) { const hall = acts.hallNear(nb.bi); if (hall && acts.startLecture(hall)) { setInputEnabled(false); document.exitPointerLock?.(); return; } ui.showBuilding(nb.bi); return; }
    const pl = spatial.placeAt(p.x, p.z);
    if (pl && infoFor(pl.n)) { ui.showInfo(pl.n, infoFor(pl.n)); return; }
    const near = PASSPORT.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r && (infoFor(q.n) || INFO[q.n]));
    if (near) ui.showInfo(near.n, infoFor(near.n));
  }
  function promptText() {
    const p = player.pos;
    if (Math.hypot(dubs.x - p.x, dubs.z - p.z) < 2.6) return 'Pet Dubs';
    const a = npcs.nearestTo(p.x, p.z, 2.8); if (a) return `Talk to ${a.p.name.split(' ')[0]}`;
    const mg = acts.mg.prompt(); if (mg) return mg;
    const bs = transit.promptFor(p.x, p.z); if (bs) return bs;
    const nb = spatial.nearestBuilding(p.x, p.z, 7);
    if (nb) { const hall = acts.hallNear(nb.bi); if (hall) return acts.promptFor(hall); const b = world.buildings[nb.bi]; return `Info: ${b.n || (b.ad ? b.ad : 'building')}`; }
    const pl = spatial.placeAt(p.x, p.z); if (pl && infoFor(pl.n)) return `About ${pl.n}`;
    return null;
  }

  // ---------------- loop ----------------
  let last = performance.now(), ftAvg = 16, autoT = 0, slowN = 0;
  const clockReal = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
  function step(dt) {
    U.uTime.value += dt;
    // clock
    let gameDt = 0;
    if (state === 'play' || state === 'title') {
      if (CLOCK_RATE[settings.clock]) { gameDt = dt * CLOCK_RATE[settings.clock]; TOD.hour = (TOD.hour + gameDt) % 24; }
      else if (settings.clock === 'real') { const h = clockReal(); gameDt = Math.max(0, h - TOD.hour) || dt / 3600; TOD.hour = h; }
    }
    if (TOD.hour < game.hour - 12) game.weekday = (game.weekday + 1) % 7; // the clock passed midnight: next day (Fri night -> Saturday, no lectures)
    game.hour = TOD.hour;
    pollInput();
    if (state === 'play') {
      if (take('menu')) { if (ui.open) { ui.closeAll(); } else { setInputEnabled(false); document.exitPointerLock?.(); ui.showPause(); } }
      if (!ui.modal) {
        if (take('interact')) interact();
        if (take('whistle')) { dubs.whistle(); ui.toast('You whistle. 🐾 Dubs perks up!'); acts.mg.onEvent('whistle'); }
        if (take('ball')) { dubs.throwBall(player); acts.emit('ball'); }
        if (take('map')) { setInputEnabled(false); document.exitPointerLock?.(); ui.showMap(); }
        if (take('passport')) { setInputEnabled(false); document.exitPointerLock?.(); ui.showPassport(); }
        if (take('planner')) { setInputEnabled(false); document.exitPointerLock?.(); acts.showPlanner(); }
        if (take('time')) TOD.hour = (TOD.hour + 1) % 24;
        if (take('hint')) acts.mg.hint();
        if (take('rain')) game.setSetting('rain', TOD.rain > 0 ? '0' : '1');
      } else {
        for (let n = 1; n <= 5; n++) if (take('n' + n)) { if (ui.open === 'lecture') acts.pick(n); else ui.dialogKey(n); }
        if (take('interact')) { if (ui.open === 'info') ui.closeAll(); else if (ui.open === 'lecture') acts.advance(); }
        if (take('planner') && ui.open === 'planner') ui.closeAll();
        if (take('map') && ui.open === 'map') ui.closeAll();
      }
      clearPressed();
      player.frozen = !!ui.modal;
      player.update(dt, camera, { isWater: game.isWater, groundAt, bounds: [world.core[0] / 10 - 100, world.core[1] / 10 - 100, world.core[2] / 10 + 100, world.core[3] / 10 + 100] });
      if (game.customizing) customCam();
    } else if (state === 'title') { titleFlyover(dt); }
    else if (state === 'custom') { customCam(); player.update(0.0001, new THREE.PerspectiveCamera()); customCam(); }
    npcs.update(dt, TOD.hour, gameDt, player, game);
    dubs.update(dt, player, npcs, TOD.hour, game);
    walkerGrid.update(npcs.far?.W); // vehicles yield to far-crowd walkers too
    traffic.update(dt, player, U.uNight.value, npcs.agents, walkerGrid);
    transit.update(dt, player, npcs.agents, walkerGrid);
    player.setWet(TOD.rain > 0.2);
    cyclists.update(dt, player, U.uNight.value, npcs.agents, walkerGrid);
    ducks.update(dt, Math.hypot(dubs.x - fx, dubs.z - fz) < 20);
    for (const f of lmUpdaters) f(dt, camera);
    sky.update(camera, dt);
    terrain.update(camera); contactAO.update(camera);
    trees.culler.update(camera); props.userData.culler.update(camera); parking?.culler.update(camera);
    U.uCamPos.value.copy(camera.position);
    if (props.userData.glow) props.userData.glow.opacity = U.uNight.value;
    // rain
    rain.visible = TOD.rain > 0.2;
    if (rain.visible) {
      const t = U.uTime.value, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < rainN; i++) {
        const y = ((rainSeed[i * 3 + 1] - t * 14) % 30 + 30) % 30 - 10;
        const x = cx + ((rainSeed[i * 3] - cx) % 60 + 90) % 60 - 30, z = cz + ((rainSeed[i * 3 + 2] - cz) % 60 + 90) % 60 - 30;
        rp[i * 6] = x; rp[i * 6 + 1] = cy + y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x + 0.03; rp[i * 6 + 4] = cy + y - 0.7; rp[i * 6 + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (state === 'play') {
      placeT -= dt;
      if (placeT <= 0) {
        placeT = 0.25;
        const p = player.pos;
        const pl = spatial.placeAt(p.x, p.z);
        const nb = spatial.nearestBuilding(p.x, p.z, 18);
        const bn = nb ? world.buildings[nb.bi].n : null;
        ui.setPlace(pl?.n || (bn ? 'Near ' + bn : (game.onCampus(p.x, p.z) ? 'UW Campus' : 'U District')), game.onCampus(p.x, p.z) ? 'University of Washington' : 'Seattle');
        for (const s of PASSPORT) {
          if (Math.hypot(s.x - p.x, s.z - p.z) < s.r) {
            if (!game.stamps.has(s.n)) { game.stamps.add(s.n); acts.emit('stamp'); try { localStorage.setItem('dd.stamps', JSON.stringify([...game.stamps])); } catch { /* */ } ui.banner(`Passport stamp · ${game.stamps.size}/${PASSPORT.length}`, s.n); }
            else if (lastBannerPlace !== s.n) ui.banner(infoFor(s.n)?.kicker || '', s.n);
            acts.emit('visit', s.n); lastBannerPlace = s.n;
            break;
          }
        }
        if (!PASSPORT.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < s.r)) lastBannerPlace = null;
      }
      ui.prompt(ui.open ? null : promptText());
      ui.update(dt); acts.update(dt);
    }
  }
  try { (JSON.parse(localStorage.getItem('dd.stamps') || '[]')).forEach((s) => game.stamps.add(s)); } catch { /* */ }

  function titleFlyover(dt) {
    fly.t += dt;
    const L = FLY[fly.i % FLY.length];
    if (fly.t > 9) { fly.t = 0; fly.i++; }
    const a = fly.t * 0.07 + fly.i * 1.7, R = 125;
    const gy = ground(L.x, L.z);
    // keep the camera above whatever it is orbiting over
    const cx = L.x + Math.sin(a) * R, cz = L.z + Math.cos(a) * R;
    let lift = ground(cx, cz) + 55; const nb = spatial.nearestBuilding(cx, cz, 25); if (nb) lift = Math.max(lift, world.buildings[nb.bi].y + world.buildings[nb.bi].h + 25);
    fly.y = fly.y === undefined ? lift : fly.y + (lift - fly.y) * Math.min(1, dt * 1.5);
    camera.position.set(cx, Math.max(fly.y, gy + 55), cz);
    // the title menu covers the left of the screen: aim left of the landmark so it sits right of centre
    const fx2 = L.x - cx, fz2 = L.z - cz, fl = Math.hypot(fx2, fz2) || 1;
    const off = innerWidth > innerHeight ? 38 : 0;
    camera.lookAt(L.x + (fz2 / fl) * off, gy + 6, L.z - (fx2 / fl) * off);
    camera.fov = innerHeight > innerWidth ? 72 : 55; camera.updateProjectionMatrix();
    document.getElementById('flyname').textContent = L.n;
  }
  function customCam() {
    const p = player.pos; const yaw = player.yaw;
    camera.position.set(p.x + Math.sin(yaw) * 2.6 - Math.cos(yaw) * 0.7, p.y + 1.35, p.z + Math.cos(yaw) * 2.6 + Math.sin(yaw) * 0.7);
    camera.lookAt(p.x - Math.cos(yaw) * 0.5, p.y + 1.0, p.z + Math.sin(yaw) * 0.5);
  }

  // sun shadows: off on Low, 1024 px / 60 m redrawn every other frame on phones, 2048 px / 85 m elsewhere
  const shadows = initShadows(renderer, scene, { size: PHONE ? 1024 : 2048, radius: SHADOW_R, every: PHONE ? 2 : 1, strength: () => 1 - 0.65 * Math.min(1, TOD.rain) });
  shadows.enabled = qName() !== 'low';
  game.shadows = shadows;
  // Google Photorealistic 3D Tiles (src/gtiles.js) are the default look of the world (site key in src/gtiles_key.js);
  // the game's own buildings remain underneath as colliders and as the fallback if tiles fail. ?classic skips them
  // (the headless play check and snapshot tools use the classic world so they don't depend on Google).
  const gtiles = game.gtiles = new GTiles({ scene, camera, renderer, post, game, phone: PHONE });
  if (!params.has('classic') && (!SNAP || params.has('gtiles'))) gtiles.start();
  function render() { gtiles.update(); shadows.update(camera, player.pos); post.render(scene, camera, U.uNight.value); }
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    step(dt); render();
    // auto quality: steer render scale from frame time; hitches (tab switches, GC, loading) don't count
    if (dt < 0.1) ftAvg += (dt * 1000 - ftAvg) * 0.05;
    autoT += dt;
    if (settings.quality === 'auto' && autoT > 2) {
      autoT = 0;
      if (ftAvg > 22 && post.scale > 0.6) { post.scale = Math.max(0.6, post.scale - 0.1); post.resize(); }
      else if (ftAvg < 18 && post.scale < 1) { post.scale = Math.min(1, post.scale + 0.05); post.resize(); } // 18: a 60 Hz frame is 16.7 ms
      // still under ~28 fps at the lowest render scale for 6 s: the cost is geometry / shadows, not pixels, so drop a
      // preset tier (high -> medium -> low: shorter tree and terrain detail range, low has no sun shadows). 36 ms keeps
      // a 30 fps cap (iOS Low Power Mode) from triggering it.
      slowN = ftAvg > 36 && post.scale <= 0.6 && autoTier !== 'low' ? slowN + 1 : 0;
      if (slowN >= 3) {
        slowN = 0; autoTier = autoTier === 'high' ? 'medium' : 'low'; applyQuality();
        post.scale = 0.8; post.resize(); ftAvg = 24;
        if (location.search.includes('debug')) console.log('auto quality ->', autoTier);
      }
    }
    requestAnimationFrame(loop);
  }
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); post.resize(); if (ui.open === 'map') ui.showMap(); });
  post.resize();

  // ---------------- debug handles ----------------
  window.dd = {
    THREE, scene, camera, renderer, world, player, npcs, dubs, spatial, nav, post, TOD, U, game, ui, transit, walkerGrid,
    goto(x, z, yaw = player.yaw) { player.place(x, z, yaw); },
    latlon(la, lo, yaw) { const [x, z] = proj(la, lo); player.place(x, z, yaw); },
    setHour(h) { TOD.hour = h; },
    renderFrames(n = 1) { for (let i = 0; i < n; i++) { step(1 / 60); render(); } },
    bench(n = 60) {
      const gl = renderer.getContext(), px = new Uint8Array(4);
      render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t0 = performance.now(); let calls = 0, tris = 0;
      for (let i = 0; i < n; i++) { renderer.info.reset(); renderer.info.autoReset = false; render(); calls = renderer.info.render.calls; tris = renderer.info.render.triangles; }
      renderer.info.autoReset = true;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { ms: +((performance.now() - t0) / n).toFixed(2), calls, tris, glError: gl.getError(), internal: [post.iw, post.ih], landmarks: landmarks.map((l) => l.file) };
    },
    layer(name, on) { const o = scene.getObjectByName(name); if (o) o.visible = on; return !!o; },
    pos() { const p = player.pos; return { x: +p.x.toFixed(1), y: +p.y.toFixed(1), z: +p.z.toFixed(1), ground: +ground(p.x, p.z).toFixed(1), yaw: +player.yaw.toFixed(2), camYaw: +player.camYaw.toFixed(2) }; },
    ready: false,
  };

  // ---------------- start ----------------
  setLoad(0.96, 'First frame…'); await frame();
  if (SNAP) {
    state = 'play'; titleEl.classList.add('hidden'); hudEl.classList.add('hidden');
    const x = +params.get('x'), z = +params.get('z'), yaw = +params.get('yaw');
    player.place(x, z, yaw); player.camPitch = +(params.get('pitch') || 0.15); player.camDist = +(params.get('dist') || 4.6);
    if (params.has('free')) {
      state = 'free';
      const y = params.has('agl') ? groundAt(x, z) + +params.get('agl') : +(params.get('y') || 20), pitch = +(params.get('pitch') || 0); // agl = metres above local ground
      camera.position.set(x, y, z); camera.rotation.order = 'YXZ'; camera.rotation.set(-pitch, yaw + Math.PI, 0);
      player.pos.y = -999;
    }
    for (let i = 0; i < 30; i++) step(1 / 60);
  } else {
    titleEl.classList.remove('hidden');
  }
  render();
  document.getElementById('curtain').classList.add('gone');
  setTimeout(() => { document.getElementById('curtain').style.display = 'none'; }, 900);
  if (SNAP) document.getElementById('curtain').style.display = 'none';
  window.__booted = true; window.dd.ready = true;
  requestAnimationFrame(loop);
}

boot().catch((e) => { console.error(e); window.__fail?.(String(e && e.stack || e)); });
