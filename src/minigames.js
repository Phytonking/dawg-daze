// Mini-games: short timed challenges with a HUD readout (#mg), Husky Points and to-do hooks (acts.emit).
//  bell   — Beat the bell: sprint to a randomly chosen lecture hall before class starts.
//  fetch  — Fetch frenzy: as many ball returns from Dubs as you can in 60 seconds.
//  coffee — Coffee run: pick up an order at a café on the Ave and deliver it on campus before it goes cold.
//  hunt   — Campus scavenger hunt (hunt.js): riddles about real landmarks, relaxed (no timer) or timed.
//  walk   — Dubs walk (dubswalk.js): Rainier Vista to the Quad with Dubs off the leash; keep him close.
// Start from the planner (J), or press E at an Ave café for a coffee run. Timers pause while a panel is open.
// Games in EXT live in their own modules and implement start/update/end/render (+ optional hint, onEvent, modes).
import { input } from './input.js';
import { HUNT } from './hunt.js';
import { WALK } from './dubswalk.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export const GAMES = {
  bell: { name: 'Beat the bell', icon: '🔔', blurb: 'Class starts soon somewhere on campus. Sprint there before the bell.' },
  fetch: { name: 'Fetch frenzy', icon: '🎾', blurb: 'Throw the ball and get as many returns from Dubs as you can in 60 seconds.' },
  coffee: { name: 'Coffee run', icon: '☕', blurb: 'Pick up an order at a café on the Ave and deliver it on campus before it goes cold.' },
};
const EXT = { hunt: HUNT, walk: WALK };
for (const [k, X] of Object.entries(EXT)) GAMES[k] = X;
export const FETCH_GOAL = 7;
const FETCH_TIME = 60;
const CAFES = ['Café On The Ave', 'Bulldog News & Cafe', 'Cafe Allegro', 'Cafe Solstice', 'The Ugly Mug'];
const DROPS = ['Suzzallo Library', 'Odegaard Undergraduate Library', 'Mary Gates Hall', 'Kane Hall', 'Gerberding Hall', 'Husky Union Building', 'Denny Hall', 'Savery Hall',
  'Paul G. Allen Center', 'Bagley Hall', 'Padelford Hall', 'Gowen Hall', 'Raitt Hall', 'Miller Hall', 'Thomson Hall', 'Smith Hall', 'Johnson Hall', 'Music Building'];
const DRINKS = ['oat-milk latte', 'drip coffee', 'mocha', 'chai latte', 'americano', 'cappuccino', 'London fog', 'flat white'];
const WHO = ['your TA', 'your lab partner', 'Prof. Szabo', 'your study group', 'the RSO president', 'your roommate', 'a very tired grad student', 'the front desk'];

function centroid(b) { let x = 0, z = 0; const n = b.r.length / 2; for (let i = 0; i < b.r.length; i += 2) { x += b.r[i] / 10; z += b.r[i + 1] / 10; } return { x: x / n, z: z / n }; }

export class MiniGames {
  constructor(game, acts) {
    this.g = game; this.acts = acts; this.cur = null;
    this.stats = load('dd.mg', { bell: 0, fetch: 0, coffee: 0, bestFetch: 0 });
    this.bldg = {}; // name -> { x, z } of a visible building
    for (const b of game.world.buildings) if (b.n && !b.hidden && !this.bldg[b.n] && DROPS.includes(b.n)) this.bldg[b.n] = centroid(b);
    this.cafes = [];
    for (const n of CAFES) { const p = (game.world.pois || []).find((q) => q.n === n); if (p) this.cafes.push({ n, x: p.x / 10, z: p.z / 10 }); }
    this.el = $('#mg');
  }
  get active() { return this.cur?.kind || null; }
  get touch() { return input.touch; }
  pos() { return this.g.player.pos; }
  dist(a) { const p = this.pos(); return Math.hypot(a.x - p.x, a.z - p.z); }
  // Walking-route length over the path network (falls back to 1.45x straight line). Timers use this, not crow-flies
  // distance: campus routes detour 1.4x on average and up to ~1.8x around buildings and hills.
  route(x0, z0, x1, z1) {
    const nav = this.g.nav, D = Math.hypot(x1 - x0, z1 - z0);
    try {
      const a = nav.nearest(x0, z0, 60), b = nav.nearest(x1, z1, 90), p = nav.path(a, b);
      if (p && p.length > 1) { let L = Math.hypot(nav.x[p[0]] - x0, nav.z[p[0]] - z0) + Math.hypot(x1 - nav.x[p[p.length - 1]], z1 - nav.z[p[p.length - 1]]); for (let i = 1; i < p.length; i++) L += Math.hypot(nav.x[p[i]] - nav.x[p[i - 1]], nav.z[p[i]] - nav.z[p[i - 1]]); return Math.max(L, D); }
    } catch { /* */ }
    return D * 1.45;
  }
  // reached a building: within a few metres of one of its walls (the waypoint target is its centre)
  atBuilding(name) { const p = this.pos(), nb = this.g.spatial.nearestBuilding(p.x, p.z, 9); return !!nb && this.g.world.buildings[nb.bi].n === name; }
  nearCafe() { return this.cafes.find((c) => this.dist(c) < 14) || null; }

  start(kind, opts = {}) {
    const g = this.g;
    if (this.cur) this.end(false, true);
    if (kind === 'bell') {
      const halls = Object.entries(this.acts.halls).map(([n, h]) => ({ n, ...h, d: this.dist(h) }));
      if (!halls.length) return false;
      let pool = halls.filter((h) => h.d > 120 && h.d < 450);
      if (!pool.length) pool = halls.sort((a, b) => a.d - b.d).slice(1, 4);
      const h = pick(pool), c = this.acts.courseAt(h.n);
      const p = this.pos(), t = Math.ceil(this.route(p.x, p.z, h.x, h.z) / 6 + 12); // sprint is 7.2 m/s: ~20% slack + 12 s
      this.cur = { kind, hall: h.n, code: c ? `${c.code}${this.acts.weekend ? ' review' : ''}` : 'Lecture', t, t0: t };
      g.waypoint = { x: h.x, z: h.z, name: h.n };
      g.ui.banner(`Beat the bell · ${t} s`, `${this.cur.code} · ${h.n}`);
    } else if (kind === 'fetch') {
      const d = g.dubs; if (Math.hypot(d.x - this.pos().x, d.z - this.pos().z) > 10) d.whistle();
      this.cur = { kind, t: FETCH_TIME, t0: FETCH_TIME, n: 0, prev: d.ballState };
      g.ui.banner(`Fetch frenzy · ${FETCH_TIME} s`, 'Press F to throw!');
    } else if (kind === 'coffee') {
      const at = opts.cafe || this.nearCafe();
      if (at) { this.cur = { kind, phase: 'pickup', cafe: at, t: 0 }; this.pickup(); }
      else {
        if (!this.cafes.length) return false;
        const c = this.cafes.slice().sort((a, b) => this.dist(a) - this.dist(b))[0];
        this.cur = { kind, phase: 'pickup', cafe: c, t: 0 };
        g.waypoint = { x: c.x, z: c.z, name: c.n };
        g.ui.toast(`Coffee run: head to ${c.n} on the Ave`, 3.5);
      }
    } else if (EXT[kind]) {
      const C = EXT[kind].start(this, opts); if (!C) return false;
      this.cur = C;
    } else return false;
    this.render();
    return true;
  }
  hint() { const C = this.cur, X = C && EXT[C.kind]; if (X?.hint) { X.hint(this, C); this.render(); } }
  onEvent(type, data) { const C = this.cur, X = C && EXT[C.kind]; if (X?.onEvent) X.onEvent(this, C, type, data); }
  pickup() {
    const C = this.cur, g = this.g;
    const drops = Object.entries(this.bldg).map(([n, b]) => ({ n, ...b, d: this.dist(b) }));
    let pool = drops.filter((b) => b.d > 150 && b.d < 650); if (!pool.length) pool = drops;
    const to = pick(pool);
    C.phase = 'deliver'; C.to = to; C.drink = pick(DRINKS); C.who = pick(WHO);
    { const p = this.pos(); C.t0 = C.t = Math.ceil(this.route(p.x, p.z, to.x, to.z) / 5.4 + 22); } // seconds until it's cold (sprint 7.2 m/s, carrying a drink)
    g.waypoint = { x: to.x, z: to.z, name: to.n };
    g.ui.banner(`Order up · ${C.cafe.n}`, `${C.drink[0].toUpperCase() + C.drink.slice(1)} for ${C.who}`);
    g.ui.toast(`Deliver to ${to.n} before it goes cold`, 3.5);
  }
  prompt() {
    if (this.cur?.kind === 'coffee' && this.cur.phase === 'pickup' && this.dist(this.cur.cafe) < 14) return `Pick up the order · ${this.cur.cafe.n}`;
    if (this.cur) return null;
    const c = this.nearCafe(); return c ? `Coffee run · ${c.n}` : null;
  }
  interact() {
    if (this.cur?.kind === 'coffee' && this.cur.phase === 'pickup' && this.dist(this.cur.cafe) < 14) { this.pickup(); this.render(); return true; }
    if (this.cur) return false;
    const c = this.nearCafe(); if (!c) return false;
    return this.start('coffee', { cafe: c });
  }
  quit() { if (this.cur) { this.end(false, true); this.g.ui.toast('Mini-game cancelled'); } }

  update(dt) {
    const C = this.cur; if (!C) return;
    const g = this.g, live = !g.ui.modal;
    if (C.kind === 'bell') {
      if (this.atBuilding(C.hall)) return this.end(true);
      if (live) C.t -= dt;
      if (C.t <= 0) return this.end(false);
    } else if (C.kind === 'fetch') {
      const s = g.dubs.ballState;
      if (C.prev === 'carried' && s === 'none') { C.n++; g.ui.toast(`Fetch × ${C.n}${C.n === FETCH_GOAL ? ' · goal!' : ''}`, 1.4); }
      C.prev = s;
      if (live) C.t -= dt;
      if (C.t <= 0) return this.end(C.n >= FETCH_GOAL);
    } else if (C.kind === 'coffee' && C.phase === 'deliver') {
      if (this.atBuilding(C.to.n)) return this.end(true);
      if (live) C.t -= dt;
      if (C.t <= 0) return this.end(false);
    } else if (EXT[C.kind]) {
      const r = EXT[C.kind].update(this, C, dt, live);
      if (r) return this.end(r === 'win');
    }
    this.render();
  }
  end(win, silent = false) {
    const C = this.cur, g = this.g, A = this.acts; this.cur = null;
    EXT[C.kind]?.stop?.(this, C);
    if (g.waypoint && (C.hall || C.to || C.cafe || C.wp) && [C.hall, C.to?.n, C.cafe?.n, C.wp].includes(g.waypoint.name)) g.waypoint = null;
    this.render();
    if (silent) return;
    let pts = 0, later = false, data; // to-do credit lands after the result banner has been seen
    if (EXT[C.kind]) ({ pts = 0, later = false, data } = EXT[C.kind].end(this, C, win) || {});
    else if (C.kind === 'bell') {
      if (win) { pts = 50 + Math.round(100 * C.t / C.t0); this.stats.bell++; data = { left: Math.ceil(C.t) }; g.ui.banner(`Made it with ${Math.ceil(C.t)} s to spare · +${pts} HP`, `${C.code} · ${C.hall}`); g.ui.toast('Press E at the doors to take your seat', 3.5); later = true; }
      else g.ui.banner('The bell rang · doors closed', 'Late! Try again from the planner (J)');
    } else if (C.kind === 'fetch') {
      pts = C.n * 20; const best = C.n > this.stats.bestFetch; this.stats.bestFetch = Math.max(this.stats.bestFetch, C.n);
      if (win) { this.stats.fetch++; later = true; }
      g.ui.banner(`${C.n} fetch${C.n === 1 ? '' : 'es'}${best && C.n ? ' · new best!' : ''}${pts ? ` · +${pts} HP` : ''}`, win ? 'Good boy, Dubs!' : `Time! Goal was ${FETCH_GOAL}`);
    } else if (C.kind === 'coffee') {
      const warm = Math.round(100 * C.t / C.t0);
      if (win) { pts = 40 + Math.round(warm * 1.2); this.stats.coffee++; g.ui.banner(`Delivered at ${warm}% hot · +${pts} HP tip`, `${C.who[0].toUpperCase() + C.who.slice(1)} says thanks!`); later = true; }
      else g.ui.banner('The coffee went cold', 'Try another run on the Ave');
    }
    if (pts) { A.addHP(pts); A.renderTracker(); }
    if (later) setTimeout(() => A.emit(C.kind, data), 3300);
    save('dd.mg', this.stats);
  }
  render() {
    const el = this.el; if (!el) return;
    const C = this.cur;
    if (!C || (C.kind === 'coffee' && C.phase === 'pickup')) {
      this.lastHTML = null;
      el.classList.toggle('on', !!C);
      if (C) el.innerHTML = `<div class="mg-h">☕ Coffee run</div><div class="mg-s">Pick up at <b>${esc(C.cafe.n)}</b> · ${Math.round(this.dist(C.cafe))} m</div>`;
      return;
    }
    el.classList.add('on');
    el.classList.toggle('wide', !!EXT[C.kind]);
    if (EXT[C.kind]) { // rewrite only on change, so a tap on the hint button isn't lost to a re-render
      const html = EXT[C.kind].render(this, C); if (html === this.lastHTML) return;
      el.innerHTML = this.lastHTML = html; el.querySelector('[data-mghint]')?.addEventListener('pointerdown', (e) => { e.preventDefault(); this.hint(); });
      return;
    }
    this.lastHTML = null;
    const frac = Math.max(0, C.t / C.t0), low = C.t < 10;
    if (C.kind === 'bell') el.innerHTML = `<div class="mg-h">🔔 Beat the bell <b class="${low ? 'low' : ''}">${mmss(C.t)}</b></div><div class="mg-s">${esc(C.code)} · ${esc(C.hall)}</div><div class="mg-bar"><i style="width:${frac * 100}%"></i></div>`;
    else if (C.kind === 'fetch') el.innerHTML = `<div class="mg-h">🎾 Fetch frenzy <b class="${low ? 'low' : ''}">${mmss(C.t)}</b></div><div class="mg-s"><b>${C.n}</b> / ${FETCH_GOAL} returns · ${input.touch ? '● to throw' : 'F to throw'}</div><div class="mg-bar"><i style="width:${frac * 100}%"></i></div>`;
    else el.innerHTML = `<div class="mg-h">☕ ${esc(C.drink)} <b class="${low ? 'low' : ''}">${Math.round(frac * 100)}% hot</b></div><div class="mg-s">For ${esc(C.who)} · ${esc(C.to.n)}</div><div class="mg-bar warm"><i style="width:${frac * 100}%"></i></div>`;
  }
  // planner section
  html() {
    const s = this.stats, C = this.cur;
    const rec = { bell: `${s.bell} made`, fetch: `best ${s.bestFetch}`, coffee: `${s.coffee} delivered` };
    return `<div class="kick" style="margin-top:12px">Mini-games</div><div class="pl-games">${Object.entries(GAMES).map(([k, G]) => {
      const on = C?.kind === k, r = EXT[k] ? EXT[k].rec(s) : rec[k];
      if (!G.modes || on) return `<button data-mg="${k}" class="${on ? 'on' : ''}"><b>${G.icon} ${G.name}</b><span>${G.blurb}</span><em>${on ? 'Playing · tap to quit' : r}</em></button>`;
      return `<div class="pl-gm"><b>${G.icon} ${G.name}</b><span>${G.blurb}</span><em>${r}</em><div>${G.modes.map(([m, l]) => `<button data-mg="${k}" data-mode="${m}">${l}</button>`).join('')}</div></div>`;
    }).join('')}</div>`;
  }
  bind(el) {
    el.querySelectorAll('[data-mg]').forEach((b) => b.onclick = () => {
      const k = b.dataset.mg; this.g.ui.closeAll();
      if (this.cur?.kind === k) this.quit(); else this.start(k, { mode: b.dataset.mode });
    });
  }
}
