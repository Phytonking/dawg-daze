// Snapshot the game from a viewpoint. Usage:
//   node tools/snap.mjs --port 5173 --x 0 --z 0 --yaw 0 --pitch 0.15 --dist 4.6 --hour 11 --era ps2 --out labs/snap.png [--w 1280 --h 720] [--free 1 --y 30 | --free 1 --agl 6 (height above local ground)]
// --free 1 puts a free camera at (x, y, z) looking along yaw/pitch instead of the third-person rig.
// Prints the console errors, WebGL error and bench numbers after the shot.
import { chromium } from 'playwright';
const a = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith('--') ? acc.concat([[v.slice(2), arr[i + 1]]]) : acc), []));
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
