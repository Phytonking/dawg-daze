// Headless boot + play check. Fails (exit 1) on console errors / page errors / WebGL error.
// Usage: node tools/check.mjs [port] [--shots dir]
import { chromium } from 'playwright';
const port = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 5173;
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
// third-party live feeds (OneBusAway: shared TEST key, rate limited) may refuse a request; the game falls back, so it is not a failure
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text()) && !/onebusaway\.org/.test(m.location()?.url || '')) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${port}/?classic`); // classic world: the check must not depend on the Google tiles key
await page.waitForFunction(() => window.dd && window.dd.ready, null, { timeout: 120000 });
await page.waitForTimeout(1500);
if (shots) await page.screenshot({ path: `${shots}/c0-title.png` });
await page.click('[data-act=play]');
await page.waitForTimeout(500);
await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
if (shots) await page.screenshot({ path: `${shots}/c1-walk.png` });
// talk to the nearest NPC: teleport next to one
const talked = await page.evaluate(() => { const a = dd.npcs.agents.find((q) => !q.hidden); if (!a) return false; dd.goto(a.x + 1.2, a.z, -Math.PI / 2); return a.p.name; });
await page.waitForTimeout(200);
await page.keyboard.press('KeyE'); await page.waitForTimeout(400);
await page.keyboard.press('Digit1'); await page.waitForTimeout(400);
if (shots) await page.screenshot({ path: `${shots}/c2-talk.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
await page.evaluate(() => dd.goto(95, 20, Math.PI / 2)); await page.waitForTimeout(300);
await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
if (shots) await page.screenshot({ path: `${shots}/c3-info.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
await page.keyboard.press('KeyM'); await page.waitForTimeout(500);
if (shots) await page.screenshot({ path: `${shots}/c4-map.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
await page.keyboard.press('KeyQ'); await page.keyboard.press('KeyF'); await page.waitForTimeout(1500);
const st = await page.evaluate(() => ({ glError: dd.renderer.getContext().getError(), npcs: dd.npcs.agents.length, dubs: dd.dubs.state, why: dd.dubs.why, pos: dd.pos(), bench: dd.bench(20) }));
console.log(JSON.stringify({ talked, ...st }));
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
process.exit(errors.length || st.glError ? 1 : 0);
