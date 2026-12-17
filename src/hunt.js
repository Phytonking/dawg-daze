// Campus scavenger hunt: a chain of five riddles, each pointing at a Husky Passport landmark. Every clue is drawn from
// the researched INFO write-ups in places.js (no invented trivia). Walk into a landmark's circle to solve its clue.
//  relaxed — no timer at all; the card just shows how long you've been at it (best time is kept).
//  timed   — each leg gets a walking-route time budget; leftover seconds pay a bonus, running out ends the hunt.
// Hints (H key, or tap the card) mark the spot with a waypoint for half the points.
import { PASSPORT } from './places.js';

// passport name -> riddle. Facts come from INFO (see places.js); names are left out on purpose.
export const CLUES = {
  'Red Square': 'Officially it\'s Central Plaza. Brick went down here around 1969–71 on top of an underground garage, and a student editor at The Daily popularised a name for its colour.',
  'Suzzallo Library': 'A Collegiate Gothic "cathedral of books" from 1926, with terra-cotta scholars on its façade and a vaulted reading room everyone calls the "Harry Potter room".',
  'Drumheller Fountain': 'A round pool where the 1909 exposition\'s Geyser Basin used to be. Its nickname is "Frosh Pond", and in spring the ducks get their own ramp.',
  'Rainier Vista': 'The Olmsted Brothers laid out this axis for the 1909 AYP Exposition and aimed it straight at a volcano 90 km to the southeast.',
  'The Quad': 'Twenty-nine Yoshino cherry trees, moved here from the Washington Park Arboretum in 1962, bloom every March between brick Collegiate Gothic halls.',
  'Denny Hall': 'Finished in 1895, the first building on this campus once held the whole university. Its old bell is rung once a year at Homecoming.',
  'Sylvan Grove': 'Four cedar columns from the Territorial University\'s first building (1861) stand here for Loyalty, Industry, Faith and Efficiency.',
  'Broken Obelisk': 'Barnett Newman\'s steel sculpture: a pyramid balancing the upside-down tip of a broken obelisk, in the corner of a brick plaza.',
  'Husky Stadium': 'Opened in 1920, its open east end looks over Union Bay and Lake Washington. Some fans arrive by boat to go "sailgating".',
  'Odegaard Library': 'The undergraduate library, opened in 1972 and open late: the default answer to "where are you studying tonight?"',
  'Kane Hall': 'A Brutalist concrete block on Red Square, built 1969–71 and named for the 14th UW president. Its two big auditoriums host intro lectures and public talks.',
  'Henry Art Gallery': 'Opened in 1927 as the first public art museum in Washington State; its 1997 expansion steps down the hill under 15th Ave NE.',
  'Burke Museum': 'Washington\'s oldest museum moved into an "inside-out" building in 2019, with labs behind glass and a 24 x 20 ft pivoting window wall.',
  'The HUB': 'The student union, opened in 1949 and rebuilt around its old core in 2012. Food court, games room, and a patio by the Burke-Gilman Trail.',
  'Gates Center': 'Opened in 2019 as the second home of the Allen School of Computer Science & Engineering, across Stevens Way from its 2003 sibling.',
  'Hec Ed Pavilion': 'Opened in 1927 and named for a longtime coach: Husky basketball and volleyball play in a modern arena inside its historic brick shell.',
  'Montlake Cut': 'A narrow canal opened in 1916–17 between Portage Bay and Union Bay. Every May the Opening Day boat parade and crew races fill it.',
  'The Ave': 'The U District\'s main street: cheap eats from every corner of the world, bubble tea, and a bookstore that has been here since 1900.',
};
const STOPS = 5, LEG_MIN = 80, LEG_MAX = 560;
const PTS = 60, PTS_HINT = 30, FINISH = 100;

const fmt = (t) => { t = Math.max(0, Math.floor(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** a chain of landmarks starting near (x, z): each next stop among the 3 nearest unvisited ones LEG_MIN..LEG_MAX away */
export function buildChain(x, z, rand = Math.random, n = STOPS) {
  const pool = PASSPORT.filter((p) => CLUES[p.n]), out = [];
  let cur = { x, z };
  for (let i = 0; i < n; i++) {
    const c = pool.filter((p) => !out.includes(p) && out.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= LEG_MIN))
      .map((p) => ({ p, d: Math.hypot(p.x - cur.x, p.z - cur.z) })).filter((q) => q.d >= LEG_MIN && q.d <= LEG_MAX)
      .sort((a, b) => a.d - b.d).slice(0, 3);
    if (!c.length) break;
    cur = c[Math.floor(rand() * c.length)].p; out.push(cur);
  }
  return out;
}

export const HUNT = {
  name: 'Scavenger hunt', icon: '🔎', blurb: 'Five riddles about real campus landmarks. Walk to each answer. Relaxed has no timer.',
  modes: [['relaxed', 'Relaxed'], ['timed', 'Timed']],
  rec: (s) => (s.hunt ? `${s.hunt} solved${s.bestHunt ? ` · best ${fmt(s.bestHunt)}` : ''}` : 'Not tried yet'),
  start(mg, opts) {
    const p = mg.pos();
    let stops = buildChain(p.x, p.z);
    if (stops.length < 4) { const rs = PASSPORT.find((q) => q.n === 'Red Square'); stops = buildChain(rs.x, rs.z); } // off campus: a chain around Red Square
    if (stops.length < 4) return null;
    const C = { kind: 'hunt', mode: opts.mode === 'timed' ? 'timed' : 'relaxed', stops, i: 0, el: 0, hinted: false, hints: 0, pts: 0, t: 0, t0: 0 };
    this.leg(mg, C);
    mg.g.ui.banner(`Scavenger hunt · ${C.mode === 'timed' ? 'timed' : 'relaxed'}`, `${stops.length} clues`);
    return C;
  },
  leg(mg, C) {
    const s = C.stops[C.i], p = mg.pos(); C.hinted = false;
    if (C.mode === 'timed') C.t0 = C.t = Math.ceil(mg.route(p.x, p.z, s.x, s.z) / 4.5 + 35); // jog pace plus time to puzzle it out
  },
  hint(mg, C) {
    const s = C.stops[C.i]; if (C.hinted) return;
    C.hinted = true; C.hints++; C.wp = s.n; mg.g.waypoint = { x: s.x, z: s.z, name: s.n };
    mg.g.ui.toast(`Hint: ${s.n} (half points)`, 3);
  },
  update(mg, C, dt, live) {
    if (live) C.el += dt;
    const s = C.stops[C.i];
    if (mg.dist(s) < Math.max(20, s.r + 5)) {
      const pts = C.hinted ? PTS_HINT : PTS + (C.mode === 'timed' ? Math.round(30 * C.t / C.t0) : 0);
      C.pts += pts; mg.acts.addHP(pts); mg.acts.renderTracker();
      if (mg.g.waypoint?.name === s.n) mg.g.waypoint = null;
      C.i++;
      if (C.i >= C.stops.length) return 'win';
      mg.g.ui.toast(`✔ ${s.n} · clue ${C.i}/${C.stops.length} solved · +${pts} HP`, 3.2); // the place's own banner (stamp / kicker) shows too
      this.leg(mg, C);
      return null;
    }
    if (C.mode === 'timed' && live) { C.t -= dt; if (C.t <= 0) return 'lose'; }
    return null;
  },
  end(mg, C, win) {
    const st = mg.stats, g = mg.g;
    if (!win) { g.ui.banner(`Time's up · ${C.i}/${C.stops.length} clues`, `You kept ${C.pts} HP`); return { pts: 0 }; }
    st.hunt = (st.hunt || 0) + 1;
    const best = !st.bestHunt || C.el < st.bestHunt; if (best) st.bestHunt = Math.round(C.el);
    const last = C.stops[C.stops.length - 1].n;
    setTimeout(() => g.ui.banner(`Hunt complete in ${fmt(C.el)}${best ? ' · best!' : ''} · +${FINISH} HP`, last), 500); // after the last place's own banner
    return { pts: FINISH, later: true, data: { hints: C.hints, time: C.el, mode: C.mode } };
  },
  render(mg, C) {
    const s = C.stops[C.i], n = C.stops.length, low = C.mode === 'timed' && C.t < 15;
    const clock = C.mode === 'timed' ? `<b class="${low ? 'low' : ''}">${fmt(C.t)}</b>` : `<b class="soft">${fmt(C.el)}</b>`;
    const hint = C.hinted ? `<div class="mg-hint">📍 ${esc(s.n)} · ${Math.round(mg.dist(s))} m</div>` : `<button class="mg-hint" data-mghint>${mg.touch ? 'Tap for a hint' : 'H · hint'} <small>(half points)</small></button>`;
    return `<div class="mg-h">🔎 Clue ${C.i + 1}/${n} ${clock}</div><div class="mg-clue">${esc(CLUES[s.n])}</div>${hint}` +
      (C.mode === 'timed' ? `<div class="mg-bar"><i style="width:${Math.max(0, C.t / C.t0) * 100}%"></i></div>` : '');
  },
};
