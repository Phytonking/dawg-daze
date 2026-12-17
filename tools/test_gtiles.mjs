// Unit test for the Google 3D tiles frame (src/gtiles.js): ECEF -> game coordinates. Usage: node tools/test_gtiles.mjs
import * as THREE from 'three';
import { llhToEcef, gameFromEcef, metresPerDegree, anisoScale } from '../src/gtiles.js';
import { LAT0, LON0, proj } from '../src/data.js';
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
// geodetic -> ECEF against known values
{ const [x, y, z] = llhToEcef(0, 0, 0); ok(near(x, 6378137, 1e-6) && near(y, 0, 1e-6) && near(z, 0, 1e-6), 'equator/prime meridian'); }
{ const [, , z] = llhToEcef(90, 0, 0); ok(near(z, 6356752.314245, 1e-3), 'north pole = semi-minor axis'); }
// Seattle reference (independently computed: lat 47.65605, lon -122.30965, h 24.34)
{ const [x, y, z] = llhToEcef(47.65605, -122.30965, 24.34); ok(near(Math.hypot(x, y, z), 6366830, 400), `radius plausible ${Math.hypot(x, y, z).toFixed(1)}`); ok(x < 0 && y < 0 && z > 0, 'Seattle octant (x<0, y<0, z>0)'); }
{ const [mx, mz] = metresPerDegree(LAT0); ok(near(mx, 75114, 30) && near(mz, 111184, 30), `m/deg at origin ${mx.toFixed(1)} ${mz.toFixed(1)}`); }
const h0 = 24.34, M = gameFromEcef(h0);
const toGame = (la, lo, h) => new THREE.Vector3(...llhToEcef(la, lo, h)).applyMatrix4(M);
{ const v = toGame(LAT0, LON0, h0); ok(v.length() < 1e-3, `origin -> (0,0,0) got ${v.toArray().map((n) => n.toFixed(4))}`); }
{ const v = toGame(LAT0, LON0, h0 + 100); ok(near(v.y, 100, 1e-3) && near(v.x, 0, 1e-3) && near(v.z, 0, 1e-3), 'up is +y'); }
// horizontal: tiles land where the game's own projection (OSM data) puts lat/lon, within curvature/sphericity error
let worst = 0;
for (const [la, lo] of [[47.6543, -122.3080], [47.6600, -122.3130], [47.6505, -122.3045], [47.6623, -122.2980], [47.6490, -122.3200], [47.6676, -122.3132]]) {
  const v = toGame(la, lo, h0), [x, z] = proj(la, lo);
  const d = Math.hypot(v.x - x, v.z - z); worst = Math.max(worst, d);
  ok(d < 0.6, `(${la}, ${lo}) -> game (${v.x.toFixed(2)}, ${v.z.toFixed(2)}) vs proj (${x.toFixed(2)}, ${z.toFixed(2)}) d=${d.toFixed(3)} m, y=${v.y.toFixed(2)}`);
}
// Suzzallo is east of Red Square spawn: x grows east, z grows south
{ const a = toGame(LAT0, LON0 + 0.001, h0), b = toGame(LAT0 + 0.001, LON0, h0); ok(a.x > 70 && Math.abs(a.z) < 0.1, 'east -> +x'); ok(b.z < -100 && Math.abs(b.x) < 0.1, 'north -> -z'); }
// runtime path: rigid ENU group matrix (true metres) + shader x/z scale must equal the full mapping
{ const [mx, mz] = metresPerDegree(LAT0), R = gameFromEcef(h0, LAT0, LON0, mx, mz), [ax, az] = anisoScale();
  const v = new THREE.Vector3(...llhToEcef(47.6623, -122.298, h0 + 12)).applyMatrix4(R); v.x *= ax; v.z *= az;
  const w = toGame(47.6623, -122.298, h0 + 12); ok(v.distanceTo(w) < 1e-6, `rigid frame + shader scale == full matrix (${v.distanceTo(w).toExponential(2)})`);
  const s = new THREE.Vector3().setFromMatrixScale(R); ok(Math.abs(s.x - 1) < 1e-9 && Math.abs(s.y - 1) < 1e-9 && Math.abs(s.z - 1) < 1e-9, 'group matrix is rigid (no non-uniform scale warning)'); }
console.log(fail ? `${fail} FAILED` : 'all passed', `(worst horizontal ${worst.toFixed(3)} m)`);
process.exit(fail ? 1 : 0);
