// Dubs walk: no leash, just you and Dubs from Rainier Vista past Drumheller Fountain and Red Square to the Quad.
// Dubs runs his usual utility model (dubs.js), so he still wanders off to sniff things, chase the Drumheller ducks and
// greet students; the walk nudges one of those drives every few seconds. Score is the share of walking time he stays
// within CLOSE metres, plus a bonus for petting him (E) at each stop. Three whistles (Q) are free, after that they cost.
// On a walk he is a bit more loyal than usual (loyalty floor) and checks back sooner once you are out of range.
import { PASSPORT } from './places.js';

const ROUTE = ['Rainier Vista', 'Drumheller Fountain', 'Red Square', 'The Quad'];
const CLOSE = 10, FREE_WHISTLES = 3, WHISTLE_COST = 10, PET_PTS = 25, FINISH = 40, LAST_STOP_WAIT = 12;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const near = (s, x, z, pad = 0) => Math.hypot(s.x - x, s.z - z) < Math.min(s.r, 30) + pad;

export const WALK = {
  name: 'Dubs walk', icon: '🐾', blurb: 'Walk Dubs from Rainier Vista to the Quad, no leash. Keep him close and pet him at each stop.',
  rec: (s) => (s.walk ? `${s.walk} walk${s.walk === 1 ? '' : 's'} · best ${s.bestWalk}% close` : 'Not tried yet'),
  start(mg) {
    const cps = ROUTE.map((n) => PASSPORT.find((p) => p.n === n)).filter(Boolean);
    if (cps.length < 3) return null;
    const g = mg.g; g.dubs.whistle();
    const C = { loy0: g.dubs.drive.loyalty, kind: 'walk', cps, i: 0, phase: 'meet', close: 0, tot: 0, pets: 0, petted: {}, at: -1, whistles: 0, nudge: 5, wp: cps[0].n, waitMsg: 0, finT: 0 };
    g.waypoint = { x: cps[0].x, z: cps[0].z, name: cps[0].n };
    g.ui.banner('Dubs walk', `Meet at ${cps[0].n} with Dubs`);
    return C;
  },
  dubsDist(mg) { const d = mg.g.dubs, p = mg.pos(); return Math.hypot(d.x - p.x, d.z - p.z); },
  onEvent(mg, C, type) {
    const p = mg.pos();
    if (type === 'whistle' && C.phase === 'walk') {
      C.whistles++;
      if (C.whistles > FREE_WHISTLES) mg.g.ui.toast(`Extra whistle · −${WHISTLE_COST} HP at the end`, 1.8);
      else mg.g.ui.toast(`Whistle ${C.whistles}/${FREE_WHISTLES} free`, 1.6);
    }
    if (type === 'pet' && C.at >= 1 && !C.petted[C.at] && near(C.cps[C.at], p.x, p.z, 20)) {
      C.petted[C.at] = true; C.pets++;
      setTimeout(() => mg.g.ui.toast(`Good boy! Stop bonus +${PET_PTS} HP`, 2), 0); // after the regular pet toast
      if (C.phase === 'finish') C.finT = Math.min(C.finT, 1.2);
    }
  },
  update(mg, C, dt, live) {
    const g = mg.g, d = g.dubs, p = mg.pos(), dd = this.dubsDist(mg);
    if (C.phase === 'meet') {
      if (near(C.cps[0], p.x, p.z)) {
        if (dd < CLOSE * 1.6) { C.phase = 'walk'; C.i = 1; this.target(mg, C); g.ui.banner('Walkies!', `Next stop: ${C.cps[1].n}`); }
        else if ((C.waitMsg -= dt) <= 0) { C.waitMsg = 6; g.ui.toast('Wait for Dubs to catch up (Q to whistle)', 2.5); }
      }
      return null;
    }
    if (!live) return null;
    C.tot += dt; if (dd < CLOSE) C.close += dt;
    d.drive.loyalty = Math.max(d.drive.loyalty, 0.8);
    if (dd > CLOSE + 4 && !/follow|fetch|return/.test(d.state) && d.timer > 1.5) d.timer = 1.5; // he notices you've walked on
    // he has no pathfinding: stuck behind a building for a while, he finds a shortcut and turns up just behind you
    if (dd > 40) { if ((C.farT = (C.farT || 0) + dt) > 8) { const pl = g.player; d.x = p.x - Math.sin(pl.yaw) * 3; d.z = p.z - Math.cos(pl.yaw) * 3; d.state = 'follow'; d.timer = 3; C.farT = 0; g.ui.toast('Dubs found a shortcut', 1.8); } } else C.farT = 0;
    // the world is very interesting: every few seconds one of Dubs' drives gets a nudge and he rethinks
    if ((C.nudge -= dt) <= 0) {
      C.nudge = 6 + Math.random() * 5;
      const k = ['curiosity', 'social', 'prey'][Math.floor(Math.random() * 3)];
      d.drive[k] = Math.min(1.4, d.drive[k] + 0.6);
      if (d.state === 'follow' || d.state === 'sit') d.timer = 0;
    }
    if (C.phase === 'finish') { if ((C.finT -= dt) <= 0) return 'win'; return null; }
    const s = C.cps[C.i];
    if (near(s, p.x, p.z)) {
      C.at = C.i;
      if (C.i === C.cps.length - 1) { C.phase = 'finish'; C.finT = LAST_STOP_WAIT; g.waypoint = null; g.ui.banner('Last stop · pet Dubs!', s.n); return null; }
      g.ui.banner(`Stop ${C.i}/${C.cps.length - 1} · pet Dubs for a bonus`, s.n);
      C.i++; this.target(mg, C);
    }
    return null;
  },
  target(mg, C) { const s = C.cps[C.i]; C.wp = s.n; mg.g.waypoint = { x: s.x, z: s.z, name: s.n }; },
  stop(mg, C) { // won, lost or quit: undo the walk's nudges and loyalty floor (each pet keeps a little)
    const dr = mg.g.dubs.drive; for (const k in dr) dr[k] = Math.min(1, dr[k]);
    dr.loyalty = Math.min(1, C.loy0 + 0.05 * C.pets);
  },
  pct(C) { return C.tot > 0 ? Math.round(100 * C.close / C.tot) : 0; },
  end(mg, C, win) {
    const st = mg.stats, g = mg.g, pct = this.pct(C);
    if (!win) return { pts: 0 };
    st.walk = (st.walk || 0) + 1; const best = pct > (st.bestWalk || 0); st.bestWalk = Math.max(st.bestWalk || 0, pct);
    const pts = Math.max(10, Math.round(pct * 1.5) + C.pets * PET_PTS + FINISH - Math.max(0, C.whistles - FREE_WHISTLES) * WHISTLE_COST);
    setTimeout(() => g.ui.banner(`Dubs stayed close ${pct}% · +${pts} HP${best ? ' · best!' : ''}`, `${C.pets}/${C.cps.length - 1} stops petted · good boy!`), 500); // after the place banner
    g.dubs.wag = 4;
    return { pts, later: true, data: { pct, pets: C.pets } };
  },
  render(mg, C) {
    const dd = this.dubsDist(mg), pct = this.pct(C), touch = mg.touch;
    const status = dd < CLOSE ? '<span class="ok">right beside you</span>' : `<span class="warn">${{ sniff: 'sniffing around', ducks: 'after the ducks!', greet: 'saying hi to someone', nap: 'napping' }[mg.g.dubs.state] || 'wandering'} · ${Math.round(dd)} m</span>`;
    if (C.phase === 'meet') {
      const s = C.cps[0];
      return `<div class="mg-h">🐾 Dubs walk</div><div class="mg-s">Meet at <b>${esc(s.n)}</b> · ${Math.round(mg.dist(s))} m</div><div class="mg-s">Dubs: ${status}</div>`;
    }
    const s = C.cps[C.phase === 'finish' ? C.cps.length - 1 : C.i];
    const next = C.phase === 'finish' ? `Pet Dubs (E) · ${Math.ceil(C.finT)} s` : `Next: <b>${esc(s.n)}</b> · ${Math.round(mg.dist(s))} m`;
    const wl = Math.max(0, FREE_WHISTLES - C.whistles);
    return `<div class="mg-h">🐾 Dubs walk <b>${pct}%</b></div><div class="mg-s">${next}</div><div class="mg-s">Dubs: ${status}</div>` +
      `<div class="mg-bar"><i style="width:${pct}%"></i></div><div class="mg-s mg-foot">${touch ? '♪' : 'Q'} ${wl} free whistle${wl === 1 ? '' : 's'} · pets ${C.pets}/${C.cps.length - 1}</div>`;
  },
};
