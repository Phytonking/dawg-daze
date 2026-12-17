// Snapshot the game from a viewpoint. Usage:
//   node tools/snap.mjs --port 5173 --x 0 --z 0 --yaw 0 --pitch 0.15 --dist 4.6 --hour 11 --era ps2 --out labs/snap.png [--w 1280 --h 720] [--free 1 --y 30 | --free 1 --agl 6 (height above local ground)]
// --free 1 puts a free camera at (x, y, z) looking along yaw/pitch instead of the third-person rig.
// Prints the console errors, WebGL error and bench numbers after the shot.
import { chromium } from 'playwright';
const a = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith('--') ? acc.concat([[v.slice(2), arr[i + 1]]]) : acc), []));
// --id <osm id>: frame that building from 1.7 m eye height, standing off its longest wall (overrides x/z/yaw/pitch).
if (a.id) {
  const fs = await import('fs'); const w = JSON.parse(fs.readFileSync(new URL('../data/world.json', import.meta.url)));
  const ring = (b) => { const r = []; for (let i = 0; i < b.r.length; i += 2) r.push([b.r[i] / 10, b.r[i + 1] / 10]); return r; };
  const inPoly = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const b = w.buildings.find((b) => b.id === a.id); if (!b) { console.error('no building ' + a.id); process.exit(2); }
  const r = ring(b), cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
  const near = w.buildings.filter((o) => o !== b && !o.hidden && Math.abs(o.r[0] / 10 - cx) < 160 && Math.abs(o.r[1] / 10 - cz) < 160).map(ring);
  const blocked = (x0, z0, x1, z1) => { for (let k = 1; k <= 12; k++) { const t = k / 12, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; if (near.some((o) => inPoly(o, x, z))) return true; } return false; };
  const edges = r.map((p, i) => { const q = r[(i + 1) % r.length]; return { p, q, L: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }).filter((e) => e.L > 3).sort((x, y) => y.L - x.L);
  let pick = null;
  for (const e of edges) {
    const tx = (e.q[0] - e.p[0]) / e.L, tz = (e.q[1] - e.p[1]) / e.L, mx = (e.p[0] + e.q[0]) / 2, mz = (e.p[1] + e.q[1]) / 2;
    let ox = tz, oz = -tx; if (inPoly(r, mx + ox * 0.5, mz + oz * 0.5)) { ox = -ox; oz = -oz; }
    const d0 = +(a.dist || Math.min(60, Math.max(18, b.h * 1.3, e.L * 0.7)));
    for (const d of [d0, d0 * 0.7, d0 * 0.45, 10]) if (!blocked(mx + ox * 0.6, mz + oz * 0.6, mx + ox * d, mz + oz * d)) { pick = { mx, mz, ox, oz, d }; break; }
    if (pick) break;
  }
  if (!pick) { console.error('no clear view of ' + a.id); process.exit(3); }
  const { mx, mz, ox, oz, d } = pick; if (a.debug) console.error(JSON.stringify(pick));
  Object.assign(a, { x: mx + ox * d, z: mz + oz * d, yaw: Math.atan2(-ox, -oz), pitch: a.pitch ?? -Math.min(0.35, Math.atan2(b.h * 0.5, d)), free: 1, agl: a.agl ?? 1.7 });
}
const port = a.port || 5173, w = +(a.w || 1280), h = +(a.h || 720);
const q = new URLSearchParams({ snap: 1, x: a.x || 0, z: a.z || 0, yaw: a.yaw || 0, pitch: a.pitch || 0.15, dist: a.dist || 4.6, hour: a.hour || 11, era: a.era || 'ps2', ...(a.free ? (a.agl !== undefined ? { free: 1, agl: a.agl } : { free: 1, y: a.y || 20 }) : {}), ...(a.season ? { season: a.season } : {}), ...(a.rain ? { rain: a.rain } : {}) });
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${port}/?${q}`);
await page.waitForFunction(() => window.dd && window.dd.ready, null, { timeout: 120000 });
await page.evaluate(() => window.dd.renderFrames(6));
await page.screenshot({ path: a.out || 'labs/snap.png' });
const info = await page.evaluate(() => window.dd.bench(30));
console.log(JSON.stringify(info));
if (errors.length) console.log(errors.slice(0, 20).join('\n'));
await browser.close();
