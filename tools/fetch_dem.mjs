// Fetch AWS Terrain Tiles (terrarium PNG, z15) over OUTER bbox, resample to a local-metre grid.
// Source: Mapzen/AWS Terrain Tiles (USGS 3DEP 1/3" + NED in the US). Output: data/height.bin (Float32) + meta.
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { OUTER, proj, unproj } from './config.mjs';
const Z = 15;
const lon2x = (lon) => (lon + 180) / 360 * 2 ** Z;
const lat2y = (lat) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** Z; };
const [S, W, N, E] = OUTER;
const x0 = Math.floor(lon2x(W)), x1 = Math.floor(lon2x(E)), y0 = Math.floor(lat2y(N)), y1 = Math.floor(lat2y(S));
mkdirSync('data/cache/dem', { recursive: true });
const tiles = new Map();
for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
  const f = `data/cache/dem/${Z}_${tx}_${ty}.png`;
  if (!existsSync(f)) {
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`);
    if (!r.ok) throw new Error('tile ' + r.status);
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  }
  tiles.set(`${tx}_${ty}`, PNG.sync.read(readFileSync(f)));
}
function sample(lat, lon) {
  const fx = lon2x(lon), fy = lat2y(lat);
  const px = (fx - x0) * 256 - 0.5, py = (fy - y0) * 256 - 0.5;
  const get = (X, Y) => {
    const tx = x0 + Math.floor(X / 256), ty = y0 + Math.floor(Y / 256);
    const t = tiles.get(`${tx}_${ty}`); if (!t) return 0;
    const i = ((Y & 255) * 256 + (X & 255)) * 4;
    return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768;
  };
  const ix = Math.floor(px), iy = Math.floor(py), u = px - ix, v = py - iy;
  return (get(ix, iy) * (1 - u) + get(ix + 1, iy) * u) * (1 - v) + (get(ix, iy + 1) * (1 - u) + get(ix + 1, iy + 1) * u) * v;
}
// Grid in local metres, 4 m spacing, covering OUTER.
const [minX, minZ] = proj(N, W), [maxX, maxZ] = proj(S, E);
const STEP = 4;
const nx = Math.ceil((maxX - minX) / STEP) + 1, nz = Math.ceil((maxZ - minZ) / STEP) + 1;
const h = new Float32Array(nx * nz);
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
  const [la, lo] = unproj(minX + i * STEP, minZ + j * STEP);
  h[j * nx + i] = sample(la, lo);
}
const [la0, lo0] = unproj(0, 0);
const h0 = sample(la0, lo0);
let mn = 1e9, mx = -1e9;
for (let k = 0; k < h.length; k++) { h[k] -= h0; mn = Math.min(mn, h[k]); mx = Math.max(mx, h[k]); }
writeFileSync('data/height.bin', Buffer.from(h.buffer));
writeFileSync('data/height.json', JSON.stringify({ minX: +minX.toFixed(2), minZ: +minZ.toFixed(2), step: STEP, nx, nz, originElev: +h0.toFixed(2), min: mn, max: mx }));
console.log({ nx, nz, h0, mn, mx, tiles: tiles.size });
