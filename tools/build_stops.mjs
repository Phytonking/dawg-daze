// Bus stops for the live transit layer (src/transit.js): OSM highway=bus_stop nodes and public_transport=platform
// ways inside the walkable core -> data/stops.json. Kept out of world.json so stops can be refreshed without a rebake.
// Each stop: [x, z] local metres (1 dp), n name, id OneBusAway stop id ("1_<KCM gtfs stop id>") when OSM has one,
// r route refs, sh shelter (1) / bench (1).
// Usage: node tools/build_stops.mjs   (reads data/osm.json, gitignored: run tools/fetch_osm.mjs first)
import { readFileSync, writeFileSync } from 'node:fs';
import { proj, CORE } from './config.mjs';

const osm = JSON.parse(readFileSync('data/osm.json'));
const nodes = new Map();
for (const e of osm.elements) if (e.type === 'node') nodes.set(e.id, e);
const inCore = (lat, lon) => lat >= CORE[0] && lat <= CORE[2] && lon >= CORE[1] && lon <= CORE[3];
const kcmId = (t) => t['gtfs:stop_id:US-WA-KCM'] || (t['gtfs:feed'] === 'US-WA-KCM' || t['gtfs:dataset_id'] ? t['gtfs:stop_id'] : null)
  || (/King County Metro/.test(t.operator || t.network || '') ? t.ref : null);
const out = [], seen = new Set();
const add = (lat, lon, t) => {
  if (!inCore(lat, lon) || !t.name) return;
  const sid = kcmId(t); const id = sid && /^\d+$/.test(sid) ? '1_' + sid : null;
  if (id && seen.has(id)) return; if (id) seen.add(id);
  const [x, z] = proj(lat, lon);
  const s = { x: +x.toFixed(1), z: +z.toFixed(1), n: t.name };
  if (id) s.id = id;
  if (t.route_ref) s.r = t.route_ref.split(/[;,]\s*/).filter(Boolean);
  if (/yes|separate/.test(t.shelter || '') || t.covered === 'yes') s.sh = 1;
  if (/yes|separate/.test(t.bench || '')) s.b = 1;
  out.push(s);
};
// nodes first (they sit on the kerb), then platform ways not already covered by a node with the same stop id
for (const e of osm.elements) if (e.type === 'node' && e.tags && (e.tags.highway === 'bus_stop' || (e.tags.public_transport === 'platform' && (e.tags.bus === 'yes' || e.tags.highway === 'bus_stop')))) add(e.lat, e.lon, e.tags);
for (const e of osm.elements) {
  if (e.type !== 'way' || !e.tags || e.tags.public_transport !== 'platform' || e.tags.railway || e.tags.train) continue;
  const ps = e.nodes.map((id) => nodes.get(id)).filter(Boolean); if (!ps.length) continue;
  add(ps.reduce((a, p) => a + p.lat, 0) / ps.length, ps.reduce((a, p) => a + p.lon, 0) / ps.length, e.tags);
}
// Dial-a-Ride / shuttle-only markers without a Metro id or routes are not bus stops a player can wait at
const stops = out.filter((s) => s.id || s.r);
stops.sort((a, b) => a.z - b.z || a.x - b.x);
writeFileSync('data/stops.json', '[\n' + stops.map((s) => JSON.stringify(s)).join(',\n') + '\n]\n');
console.log({ stops: stops.length, live: stops.filter((s) => s.id).length, shelters: stops.filter((s) => s.sh).length });
