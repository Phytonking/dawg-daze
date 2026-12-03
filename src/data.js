// Loads the baked data pack with streaming progress and exposes the terrain height function.
export const LAT0 = 47.65605, LON0 = -122.30965;
export const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110574;
export const proj = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const unproj = (x, z) => [LAT0 - z / KZ, LON0 + x / KX];

async function fetchBytes(url, onBytes, tries = 3) {
  for (let t = 0; ; t++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      const reader = res.body.getReader(); const chunks = []; let n = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; onBytes(value.length); }
      const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
      return out;
    } catch (e) { if (t >= tries - 1) throw e; await new Promise((r) => setTimeout(r, 400 * (t + 1))); }
  }
}
async function gunzip(bytes) {
  const ds = new DecompressionStream('gzip');
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
  return buf;
}

export async function loadData(progress) {
  const man = await (await fetch('data/manifest.json')).json();
  const total = Object.values(man.files).reduce((a, b) => a + b, 0);
  let got = 0; const on = (n) => { got += n; progress(got / total); };
  const [wb, hb] = await Promise.all([fetchBytes('data/world.json.gz', on), fetchBytes('data/height.u16.gz', on)]);
  const world = JSON.parse(new TextDecoder().decode(await gunzip(wb)));
  const hu = new Uint16Array(await gunzip(hb));
  const H = world.height;
  const hf = new Float32Array(hu.length);
  for (let i = 0; i < hu.length; i++) hf[i] = hu[i] / 10 + H.base;
  world.hgrid = hf;
  return world;
}

let HG = null, HH = null;
export function initHeight(world) { HG = world.hgrid; HH = world.height; }
/** Terrain height at (x, z), bilinear over the 4 m grid. Same maths as the terrain mesh. */
export function ground(x, z) {
  const fx = (x - HH.minX) / HH.step, fz = (z - HH.minZ) / HH.step;
  const i = Math.max(0, Math.min(HH.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(HH.nz - 2, Math.floor(fz)));
  const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
  const k = j * HH.nx + i;
  return (HG[k] * (1 - u) + HG[k + 1] * u) * (1 - v) + (HG[k + HH.nx] * (1 - u) + HG[k + HH.nx + 1] * u) * v;
}
export function heightInfo() { return HH; }
export function heightGrid() { return HG; }
