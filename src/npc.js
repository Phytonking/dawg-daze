// NPC decision models. Each persona has needs (hunger, energy, social, study, fun), traits and a class schedule.
// A utility model scores every possible goal from needs x traits x time of day x distance, picks the best (with a
// little inertia and noise), and paths there on the real footpath graph. Scores are kept so the player can ask
// "why are you doing that?" and see the reasoning.
import * as THREE from 'three';
import { rng, hash2, isWeekend } from './shared.js';
import { ground, proj } from './data.js';
import { Crowd, humanGeometry } from './character.js';
import { COURSES } from './activities.js';
import { Ambient } from './ambient.js';
import { FarCrowd } from './walkers.js';

const FIRST = ['Aiden', 'Maya', 'Jun', 'Priya', 'Lucas', 'Sofia', 'Kai', 'Emma', 'Noah', 'Ava', 'Ethan', 'Mei', 'Omar', 'Hana', 'Diego', 'Zoe', 'Liam', 'Isla', 'Arjun', 'Chloe', 'Mateo', 'Nora', 'Ben', 'Lily', 'Sam', 'Grace', 'Theo', 'Ruby', 'Leo', 'Jade', 'Max', 'Ivy', 'Eli', 'Anya', 'Finn', 'Yuna', 'Malik', 'Tess', 'Ravi', 'Elena', 'Kenji', 'Amara', 'Jonah', 'Sana', 'Cole', 'Lena', 'Tariq', 'Mina', 'Owen', 'Rosa'];
const LAST = ['Nguyen', 'Kim', 'Patel', 'Smith', 'Garcia', 'Chen', 'Johnson', 'Lee', 'Brown', 'Wang', 'Martinez', 'Singh', 'Tanaka', 'Davis', 'Lopez', 'Wilson', 'Park', 'Anderson', 'Ali', 'Thomas', 'Moore', 'Hernandez', 'Liu', 'Young', 'Wright', 'Scott', 'Ito', 'Green', 'Baker', 'Adams'];
const MAJORS = ['Computer Science', 'Informatics', 'Biology', 'Psychology', 'Business', 'Mechanical Engineering', 'Economics', 'Communication', 'Political Science', 'Nursing', 'Environmental Science', 'Art', 'Music', 'Statistics', 'Neuroscience', 'Architecture', 'Aquatic & Fishery Sciences', 'English', 'Bioengineering', 'Atmospheric Sciences'];
const YEARS = ['freshman', 'sophomore', 'junior', 'senior', 'grad student'];
export const ROLES = ['student', 'student', 'student', 'student', 'student', 'student', 'student', 'student', 'staff', 'professor', 'tourist', 'local'];

// Department prefixes for classes in halls without a lecture game (real UW curriculum abbreviations)
const DEPT = { 'Computer Science': 'CSE', Informatics: 'INFO', Biology: 'BIOL', Psychology: 'PSYCH', Business: 'B A', 'Mechanical Engineering': 'M E', Economics: 'ECON', Communication: 'COM',
  'Political Science': 'POL S', Nursing: 'NURS', 'Environmental Science': 'ENVIR', Art: 'ART', Music: 'MUSIC', Statistics: 'STAT', Neuroscience: 'NEURO', Architecture: 'ARCH',
  'Aquatic & Fishery Sciences': 'FISH', English: 'ENGL', Bioengineering: 'BIOE', 'Atmospheric Sciences': 'ATM S' };
// Class rhythm: lectures start on the half hour and run 50 minutes, so halls pour out at :20 and fill again by :30.
export const CLASS_LEN = 50 / 60;
const COURSE_HALLS = new Set(COURSES.map((c) => c.hall));
/** signed difference a - b in hours, wrapped to [-12, 12) */
const hdiff = (a, b) => ((a - b + 36) % 24) - 12;
/** the course that meets in a hall at a given hour; same rotation as Activities.schedule() */
export function courseIn(hall, hour) { const cs = COURSES.filter((c) => c.hall === hall); return cs.length ? cs[Math.floor(hour) % cs.length] : null; }
// University Way NE ("the Ave"): busy late into the night
const [AVE_X, AVE_Z0] = proj(47.6550, -122.31310), [, AVE_Z1] = proj(47.6685, -122.31310);

const NEED_RATES = { hunger: 0.075, energy: -0.045, social: 0.05, study: 0.06, fun: 0.05 }; // per game hour

function makePersona(id, D, nav) {
  const r = rng(id * 7919 + 13);
  const role = ROLES[Math.floor(r() * ROLES.length)];
  const p = {
    id, role,
    name: FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)],
    major: MAJORS[Math.floor(r() * MAJORS.length)], year: YEARS[Math.floor(r() * YEARS.length)],
    traits: { studious: 0.3 + r() * 0.7, social: 0.3 + r() * 0.7, athletic: r(), foodie: 0.3 + r() * 0.7, nightOwl: r(), fan: r() },
    needs: { hunger: r() * 0.6, energy: 0.5 + r() * 0.5, social: r() * 0.6, study: r() * 0.7, fun: r() * 0.5 },
    home: D.home.length ? D.home[Math.floor(r() * D.home.length)] : null,
    favFood: D.eat.length ? [0, 1, 2].map(() => D.eat[Math.floor(r() * D.eat.length)]) : [],
    classes: [],
    rapport: 0, met: 0,
    look: { skin: Math.floor(r() * 5), hair: Math.floor(r() * 12), shirt: Math.floor(r() * 16), pants: Math.floor(r() * 9), shoes: Math.floor(r() * 4), pack: Math.floor(r() * 5) },
    height: 0.92 + r() * 0.16,
    x: 0, z: 0, active: false, lastHour: 0,
  };
  if (role === 'student' && D.class.length) {
    // 3-5 lectures a day on the half hour; most in the halls that host the lecture game, so their course codes match the planner
    const n = 3 + Math.floor(r() * 3);
    const slots = [8.5, 9.5, 10.5, 11.5, 12.5, 13.5, 14.5, 15.5, 16.5];
    const halls = D.class.filter((d) => COURSE_HALLS.has(d.name));
    for (let k = 0; k < n; k++) {
      const t = slots[Math.floor(r() * slots.length)]; if (p.classes.some((c) => c.t === t)) continue;
      const where = halls.length && r() < 0.7 ? halls[Math.floor(r() * halls.length)] : D.class[Math.floor(r() * D.class.length)];
      const c = courseIn(where.name, t);
      p.classes.push({ t, where, code: c ? c.code : `${DEPT[p.major] || 'GEN ST'} ${100 + Math.floor(r() * 4) * 100 + Math.floor(r() * 9) * 10 + (r() < 0.5 ? 1 : 0)}`, title: c?.title });
    }
    p.classes.sort((a, b) => a.t - b.t);
  }
  if (role === 'professor' || role === 'staff') p.work = D.class[Math.floor(r() * D.class.length)];
  if (role === 'tourist') { p.traits.studious = 0; p.needs.study = 0; }
  return p;
}

export const GOALS = {
  eat: { verb: 'grab food at', need: 'hunger' },
  study: { verb: 'study at', need: 'study' },
  class: { verb: 'get to class in', need: 'study' },
  work: { verb: 'head to work at', need: 'study' },
  relax: { verb: 'chill at', need: 'fun' },
  social: { verb: 'hang out at', need: 'social' },
  home: { verb: 'head home to', need: 'energy' },
  exercise: { verb: 'work out at', need: 'fun' },
  shop: { verb: 'go shopping at', need: 'fun' },
  ducks: { verb: 'watch the ducks at', need: 'fun' },
  sights: { verb: 'see the sights at', need: 'fun' },
  follow: { verb: 'hang out with', need: 'social' },
};

const pick3 = (r, arr) => arr[Math.floor(r() * arr.length)];

export class NPCs {
  constructor(scene, world, nav, D, opts) {
    this.nav = nav; this.D = D; this.world = world; this.spatial = opts && opts.spatial;
    // nav nodes that sit on a drivable street centreline: half the road width, so walkers keep to the sidewalk there
    this.roadHW = new Float32Array(nav.x.length);
    { const DRIVE = /^(residential|service|living_street|unclassified|tertiary|secondary|primary)/; const G = new Map(), C = 24;
      for (const r of world.roads) { if (r.k !== 'road' || !DRIVE.test(r.hw || '') || r.br) continue; for (let i = 0; i + 3 < r.p.length; i += 2) { const ax = r.p[i] / 10, az = r.p[i + 1] / 10, bx = r.p[i + 2] / 10, bz = r.p[i + 3] / 10;
        for (let gx = Math.floor(Math.min(ax, bx) / C); gx <= Math.floor(Math.max(ax, bx) / C); gx++) for (let gz = Math.floor(Math.min(az, bz) / C); gz <= Math.floor(Math.max(az, bz) / C); gz++) { const k = gx + ',' + gz; if (!G.has(k)) G.set(k, []); G.get(k).push([ax, az, bx, bz, r.w]); } } }
      for (let n = 0; n < nav.x.length; n++) { const x = nav.x[n], z = nav.z[n]; let best = 0; for (const [ax, az, bx, bz, w] of G.get(Math.floor(x / C) + ',' + Math.floor(z / C)) || []) { const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz || 1; const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2)); if (Math.hypot(ax + vx * t - x, az + vz * t - z) < 1.0) best = Math.max(best, w / 2); } this.roadHW[n] = best; } }
    this.max = opts.count;
    this.pool = [];
    for (let i = 0; i < opts.pool; i++) this.pool.push(makePersona(i, D, nav));
    // load rapport
    try { const s = JSON.parse(localStorage.getItem('dd.rapport') || '{}'); for (const [k, v] of Object.entries(s)) if (this.pool[k]) { this.pool[k].rapport = v.r; this.pool[k].met = v.m; } } catch { /* */ }
    this.agents = [];
    this.crowd = new Crowd(humanGeometry(), Math.max(this.max, 96), 0); // headroom: scenes can briefly run a few over the budget
    this.cap = Math.max(this.max, 96);
    this.crowd.mesh.name = 'npcs';
    scene.add(this.crowd.mesh);
    this.r = rng(777);
    this.purpleFriday = new Date().getDay() === 5;
    this.LOOK = opts.LOOKS;
    this.amb = new Ambient(scene, world, this.spatial, nav, D);
    this.groups = []; this.sceneT = 0; // chat circles and frisbee pairs
    this.rate = 1 / 60; // game hours per real second (smoothed): 1/60 on the fast clock, 1/360 campus pace, 1/3600 real time, 0 frozen
    // far crowd: cheap walkers beyond the full NPCs, so campus looks busy from anywhere (src/walkers.js)
    this.far = opts.far > 0 ? new FarCrowd(scene, this, opts.far) : null;
    if (this.far) this.far.max = Math.min(opts.far, Math.round(this.max * 5));
  }
  /** the player came close to far walker w: carry on as a full NPC (same persona, spot, heading) if the budget allows */
  adoptWalker(w) {
    if (!this.game || this.agents.length >= this.cap - 2) return false;
    let hid = 0; for (const a of this.agents) if (a.until != null && a.hidden) hid++;
    if (this.agents.length - hid >= this.want + 1) {
      // full: only if someone walking far off can swap down to a far walker instead
      if (!this.far) return false;
      let far = null, fd = this.far.rHand; for (const a of this.agents) { if (a.act || a.following || a.talking || a.state !== 'walk' || a.hidden) continue; const d = Math.hypot(a.x - this.px, a.z - this.pz); if (d > fd) { fd = d; far = a; } }
      if (!far || !this.far.adopt(far)) return false;
      this.release(far); far.p.x = far.x; far.p.z = far.z; this.agents.splice(this.agents.indexOf(far), 1);
    }
    const p = w.p; p.x = w.x; p.z = w.z; p.far = false;
    const a = this.spawn(p, this.px, this.pz, false); if (!a) return false;
    a.x = w.x; a.z = w.z; a.y = w.y; a.yaw = w.yaw; a.phase = w.phase; a.stride = 1; a.speed = w.speed;
    a.node = w.a; a.path = [w.a, w.b]; a.pi = 1; a.state = 'walk'; a.goal = null; a.timer = 0; a.rethink = 1e9; a.lane = w.side * Math.abs(a.lane);
    this.agents.push(a);
    return true;
  }
  /** take agent a off the full-NPC list: walkers heading away past the hand-off ring carry on as far walkers */
  drop(a) {
    if (this.far && a.state === 'walk' && !a.hidden && !a.act && Math.hypot(a.x - this.px, a.z - this.pz) > this.far.rHand && this.far.adopt(a)) { this.release(a); a.p.x = a.x; a.p.z = a.z; }
    else this.retire(a);
    this.agents.splice(this.agents.indexOf(a), 1);
  }
  saveRapport() {
    const s = {}; for (const p of this.pool) if (p.met) s[p.id] = { r: p.rapport, m: p.met };
    try { localStorage.setItem('dd.rapport', JSON.stringify(s)); } catch { /* */ }
  }
  colorsFor(p) {
    const L = this.LOOK, l = p.look;
    let shirt = L.shirt[l.shirt];
    if (this.purpleFriday && p.role === 'student' && hash2(p.id, 5) < 0.7) shirt = hash2(p.id, 9) < 0.75 ? 0x4b2e83 : 0xb7a57a;
    if (p.role === 'professor') shirt = [0x6a5a4a, 0x3a4a5a, 0x5a5a5e][p.id % 3];
    if (p.role === 'tourist') shirt = [0xe07a3a, 0x3aa0c0, 0xf0d040][p.id % 3];
    return [L.skin[l.skin], L.hair[l.hair], shirt, L.pants[l.pants], L.shoes[l.shoes], p.role === 'student' ? L.pack[l.pack] : shirt];
  }

  /** Utility of each goal for persona p at game hour h. Returns sorted [{goal, dest, score, why}] */
  evaluate(p, hour, px, pz, game) {
    const N = p.needs, T = p.traits, out = [];
    const near = (list, k = 10) => {
      if (!list.length) return null;
      let best = null, bd = 1e9;
      for (let i = 0; i < k; i++) { const d = list[Math.floor(this.r() * list.length)]; const dist = Math.hypot(this.nav.x[d.node] - px, this.nav.z[d.node] - pz); if (dist < bd) { bd = dist; best = d; } }
      return best ? { d: best, dist: bd } : null;
    };
    const distPen = (dist) => 1 / (1 + dist / 280);
    const day = hour > 7 && hour < 22;
    const lateNight = hour >= 21 || hour < 2 ? 0.5 + 0.5 * T.nightOwl : 0; // late-night teriyaki / pho on the Ave
    const meal = Math.max(lateNight, Math.exp(-((hour - 12.2) ** 2) / 1.2), Math.exp(-((hour - 18.5) ** 2) / 1.5), 0.6 * Math.exp(-((hour - 8.5) ** 2) / 0.8));
    // eat
    { const fav = p.favFood.length && this.r() < 0.5 ? { d: p.favFood[Math.floor(this.r() * p.favFood.length)], dist: 0 } : near(this.D.eat, 8);
      if (fav) { const dist = Math.hypot(this.nav.x[fav.d.node] - px, this.nav.z[fav.d.node] - pz);
        const s = Math.pow(N.hunger, 1.4) * (0.6 + 0.8 * meal) * (0.7 + 0.5 * T.foodie) * (0.6 + 0.4 * distPen(dist));
        out.push({ goal: 'eat', dest: fav.d, score: s, why: `hunger ${Math.round(N.hunger * 100)}%${meal > 0.5 ? ', it\'s mealtime' : ''}${p.favFood.includes(fav.d) ? ', a favourite spot' : ''}` }); } }
    // class (students): trumps everything once it's time to leave for it (see classDue)
    if (p.role === 'student') { const c = this.classDue(p, hour, px, pz); if (c) out.push({ goal: 'class', dest: c.where, cls: c, score: 1.6 - Math.max(0, hdiff(c.t, hour)) * 0.3, why: `${c.code} in ${c.where.name} at ${fmtHour(c.t)}` }); }
    if ((p.role === 'professor' || p.role === 'staff') && p.work && hour > 8 && hour < 17 && !isWeekend(game.weekday)) out.push({ goal: 'work', dest: p.work, score: 0.75, why: `work hours (${fmtHour(8)}–${fmtHour(17)})` });
    // study
    if (p.role === 'student') { const lib = near(this.D.study, 5); if (lib) {
      const s = N.study * T.studious * (day ? 1 : 0.5 + 0.5 * T.nightOwl) * (0.6 + 0.4 * distPen(lib.dist)) * (game.finals ? 1.5 : 1);
      out.push({ goal: 'study', dest: lib.d, score: s, why: `study pressure ${Math.round(N.study * 100)}%, ${T.studious > 0.7 ? 'very studious' : 'studious enough'}` }); } }
    // social
    { const s0 = near(this.D.social, 5); if (s0) { const s = N.social * T.social * (day ? 1 : 0.6 + T.nightOwl * 0.6) * distPen(s0.dist) * 0.95;
      out.push({ goal: 'social', dest: s0.d, score: s, why: `wants company (social ${Math.round(N.social * 100)}%)` }); } }
    // relax
    { const s0 = near(this.D.relax, 6); if (s0) { const s = N.fun * (1.1 - N.energy * 0.4) * (day ? 1 : 0.3) * distPen(s0.dist) * 0.95;
      out.push({ goal: p.role === 'tourist' ? 'sights' : 'relax', dest: s0.d, score: s * (p.role === 'tourist' ? 2.2 : 1), why: p.role === 'tourist' ? 'visiting campus' : `needs a break (fun ${Math.round(N.fun * 100)}%)` }); } }
    // ducks in spring
    if (this.D.ducks.length && game.season === 'spring' && day) out.push({ goal: 'ducks', dest: this.D.ducks[0], score: N.fun * 0.45 * (p.role === 'tourist' ? 2 : 1), why: 'the ducks are back at Frosh Pond' });
    // exercise
    { const e = near(this.D.exercise, 3); if (e && day) out.push({ goal: 'exercise', dest: e.d, score: T.athletic * N.energy * N.fun * 0.9, why: `athletic (${Math.round(T.athletic * 100)}%) and has energy` }); }
    // shop
    { const s0 = near(this.D.shop, 6); if (s0 && hour > 9 && hour < 21) out.push({ goal: 'shop', dest: s0.d, score: N.fun * 0.35 * (p.role === 'local' || p.role === 'tourist' ? 2 : 1) * distPen(s0.dist), why: 'errands' }); }
    // home
    if (p.home) { const late = hour > 21 || hour < 6 ? 1 : 0; const s = Math.pow(1 - N.energy, 1.6) * 0.8 + late * (1 - T.nightOwl * 0.6) * 0.8;
      out.push({ goal: 'home', dest: p.home, score: s, why: `${late ? 'it\'s late, ' : ''}energy ${Math.round(N.energy * 100)}%` }); }
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  /** walking time to a class in game hours (depends on the clock speed), plus a few minutes' margin */
  lead(c, px, pz) { const d = Math.hypot(this.nav.x[c.where.node] - px, this.nav.z[c.where.node] - pz) * 1.3; return Math.min(0.75, Math.max(5 / 60, d / 1.3 * this.rate * 1.15 + 3 / 60)); }
  /** the class a student should be heading to now: from when they need to leave until 15 min after it starts */
  classDue(p, hour, px, pz) {
    if (isWeekend(this.game?.weekday)) return null; // no lectures on Saturday or Sunday
    for (const c of p.classes) { const until = hdiff(c.t, hour); if (until > -0.25 && until < this.lead(c, px, pz)) return c; }
    return null;
  }
  /** the class a student is sitting in right now (started, not over) */
  inSession(p, hour) { if (isWeekend(this.game?.weekday)) return null; for (const c of p.classes) { const s = hdiff(hour, c.t); if (s >= 0 && s < CLASS_LEN) return c; } return null; }
  /** how close the player is to the Ave (m) */
  aveDist(x, z) { return z < AVE_Z1 ? Math.hypot(x - AVE_X, z - AVE_Z1) : z > AVE_Z0 ? Math.hypot(x - AVE_X, z - AVE_Z0) : Math.abs(x - AVE_X); }

  spawn(p, px, pz, nearPlayer) {
    let node = -1;
    if (nearPlayer && this.far) { const h = this.game ? this.game.hour : 12; node = this.far.nodeNear(px, pz, 120, h >= 21 || h < 6.5, this.r); } // busy corridors first
    if (node < 0) node = nearPlayer ? this.nav.randomNear(px, pz, this.far ? 120 : 180, this.r) : this.nav.nearest(p.x, p.z, 200);
    if (node < 0) return null;
    const a = {
      p, x: this.nav.x[node], z: this.nav.z[node], y: 0, yaw: this.r() * 6.28, path: null, pi: 0, node,
      goal: null, choices: [], state: 'idle', timer: 1 + this.r() * 3, phase: this.r() * 6, stride: 0, pose: 0, extra: 0,
      lane: (this.r() - 0.5) * 1.4, speed: 1.15 + this.r() * 0.4, talkT: 0, hidden: false, idx: 0,
    };
    a.y = ground(a.x, a.z);
    p.active = true;
    return a;
  }
  decide(a, hour, game) {
    const p = a.p;
    if (a.act) this.release(a);
    a.choices = this.evaluate(p, hour, a.x, a.z, game);
    // inertia: keep the current goal if it is still close to the best
    let pick = a.choices[0];
    if (a.goal && a.choices.length) { const cur = a.choices.find((c) => c.goal === a.goal.goal); if (cur && cur.score > pick.score * 0.85 && a.state === 'walk') pick = cur; }
    // a pinch of noise among the top two
    if (a.choices.length > 1 && pick.goal !== 'class' && this.r() < 0.15) pick = a.choices[1];
    if (!pick) return;
    a.goal = pick;
    const path = this.nav.path(a.node, pick.dest.node);
    if (path && path.length > 1) { a.path = path; a.pi = 1; a.state = 'walk'; }
    else { a.state = 'dwell'; a.timer = 20 + this.r() * 40; }
  }
  arrive(a, hour, game) {
    const g = a.goal; if (!g) { a.state = 'idle'; a.timer = 0; a.rethink = undefined; return; }
    const N = a.p.needs;
    // satisfy needs; dwell
    const sat = { eat: ['hunger', -0.8], study: ['study', -0.5], class: ['study', -0.35], work: ['study', -0.4], relax: ['fun', -0.6], social: ['social', -0.6], home: ['energy', 0.9], exercise: ['fun', -0.5], shop: ['fun', -0.4], ducks: ['fun', -0.6], sights: ['fun', -0.6] }[g.goal];
    if (sat) N[sat[0]] = Math.max(0, Math.min(1, N[sat[0]] + sat[1]));
    if (g.goal === 'exercise') N.energy = Math.max(0, N.energy - 0.25);
    a.state = 'dwell';
    const inside = g.dest.inside;
    a.hidden = !!inside;
    a.pose = !inside && (g.goal === 'relax' || g.goal === 'social') && this.r() < 0.5 ? 1 : 0;
    a.timer = inside ? 40 + this.r() * 120 : 25 + this.r() * 50; // real seconds
    a.until = g.goal === 'class' && g.cls ? g.cls.t + CLASS_LEN : null; // in class until the bell (game hours), whatever the clock speed
    a.hurry = false;
    // outside: find something to do on the spot (a bench, a patch of lawn); cafés: join the line at the door
    if (inside && g.goal === 'eat' && g.dest.queue && g.dest.queue.q.length < 5 && this.r() < 0.8) { a.hidden = false; this.joinQueue(a, g.dest); }
    else if (!inside && /relax|social|sights|ducks/.test(g.goal)) this.pickActivity(a, hour, game);
  }
  /** good weather for sitting on the grass */
  dry(hour, game) { return !(game.rain > 0) && hour > 8.5 && hour < 20.5 && game.season !== 'winter'; }
  pickActivity(a, hour, game) {
    const A = this.amb, r = this.r();
    let s = null;
    if (r < 0.45 || (game.rain > 0 && r < 0.6)) { const st = A.seat(a.x, a.z, 0, 35, this.r); if (st) { s = { x: st.x, z: st.z, yaw: st.yaw, pose: 1 }; st.b.occ[st.k] = a; a.seat = st; a.act = 'bench'; } }
    if (!s && this.dry(hour, game) && r < 0.9) { const l = A.lawnSpot(a.x, a.z, 3, 35, this.r); if (l) { s = { x: l.x, z: l.z, yaw: this.r() * 6.28, pose: this.r() < 0.3 ? 4 : 5 }; a.act = 'lawn'; } }
    if (!s) { a.pose = a.goal.goal === 'social' ? 2 : 0; return; }
    if (!A.lineClear(a.x, a.z, s.x, s.z)) { this.release(a); return; }
    a.spot = s; a.state = 'approach'; a.apT = 30; a.pose = 0;
  }
  joinQueue(a, d) { const Q = d.queue; Q.q.push(a); a.qd = d; a.act = 'queue'; a.state = 'queue'; a.qT = 4 + this.r() * 6; a.pose = 0; }
  /** leave whatever ambient activity the agent is part of (bench seat, queue spot, group) */
  release(a) {
    if (a.seat) { if (a.seat.b.occ[a.seat.k] === a) a.seat.b.occ[a.seat.k] = null; a.seat = null; }
    if (a.qd) { const q = a.qd.queue.q, i = q.indexOf(a); if (i >= 0) q.splice(i, 1); a.qd = null; }
    if (a.grp) {
      const g = a.grp, i = g.m.indexOf(a); if (i >= 0) g.m.splice(i, 1); a.grp = null;
      if (g.kind === 'frisbee' || g.m.length < 2) { if (g.disc >= 0) this.amb.disc(g.disc, false); for (const o of g.m) { o.grp = null; o.act = null; o.spot = null; o.pose = 0; o.timer = Math.min(o.timer, 2 + this.r() * 6); } g.m.length = 0; }
    }
    a.act = null; a.spot = null;
  }
  retire(a) { this.release(a); a.p.x = a.x; a.p.z = a.z; a.p.active = false; }
  /** a free persona (not sitting in a lecture right now) */
  takePersona(free, hour) {
    for (let t = 0; t < 8 && free.length; t++) { const i = Math.floor(this.r() * free.length), p = free[i]; if (p.role === 'student' && this.inSession(p, hour)) continue; free.splice(i, 1); return p; }
    return null;
  }
  /** spawn persona p standing at exactly (x, z) */
  placeAt(p, x, z, px, pz) { p.x = x; p.z = z; const a = this.spawn(p, px, pz, false); if (!a) return null; a.x = x; a.z = z; a.y = ground(x, z); this.agents.push(a); return a; }
  hangOut(a, act, spot, goal, why, timer) {
    a.act = act; a.spot = spot; a.state = 'dwell'; a.pose = spot.pose; a.yaw = spot.yaw; a.timer = timer; a.stride = 0;
    a.goal = { goal, dest: { name: 'here', node: a.node }, score: 0.5, why };
  }
  /** Set up a little scene near the player: people on a lawn, on a bench, chatting in a circle, throwing a frisbee or
   *  queuing at a café. Returns how many people it used (0 if nothing fit). */
  spawnScene(px, pz, hour, game, free, room) {
    const A = this.amb, R = this.r, dry = this.dry(hour, game), night = hour >= 20.5 || hour < 6;
    const meal = Math.max(Math.exp(-((hour - 12.3) ** 2) / 0.8), Math.exp(-((hour - 8.3) ** 2) / 0.5) * 0.8, Math.exp(-((hour - 18.5) ** 2) / 1.2) * 0.6, night ? 0.5 : 0);
    const W = { lawn: dry ? 3 : 0, bench: night ? 0.5 : game.rain > 0 ? 0.6 : 2, circle: night ? 1.5 : 2, frisbee: dry && hour > 10 && hour < 19.5 && this.groups.filter((g) => g.kind === 'frisbee').length < A.discs.length ? 0.9 : 0, queue: 0.4 + 3 * meal };
    let tot = 0; for (const k in W) tot += W[k]; let u = R() * tot, kind = 'circle'; for (const k in W) { u -= W[k]; if (u <= 0) { kind = k; break; } }
    const tm = () => 45 + R() * 110, r0 = 30, r1 = 150;
    if (kind === 'lawn') {
      const l = A.lawnSpot(px, pz, r0, r1, R, 1.6); if (!l) return 0;
      const n = Math.min(room, 1 + Math.floor(R() * 3)), ang = R() * 6.28; let k = 0;
      const why = R() < 0.5 ? 'enjoying the sun' : isWeekend(game.weekday) ? 'having a lazy weekend' : 'taking a break between classes', T = tm();
      for (let i = 0; i < n; i++) {
        const t = ang + i * 6.28 / n, x = l.x + Math.sin(t) * (n > 1 ? 0.9 : 0), z = l.z + Math.cos(t) * (n > 1 ? 0.9 : 0);
        if (!A.clear(x, z, 0.4)) continue; const p = this.takePersona(free, hour); if (!p) break; const a = this.placeAt(p, x, z, px, pz); if (!a) continue;
        const lie = n === 1 ? R() < 0.5 : R() < 0.2;
        this.hangOut(a, 'lawn', { x, z, yaw: lie ? R() * 6.28 : t + Math.PI, pose: lie ? 4 : 5 }, 'relax', why, T * (0.8 + R() * 0.4)); k++;
      }
      return k;
    }
    if (kind === 'bench') {
      const st = A.seat(px, pz, r0, r1, R); if (!st) return 0;
      const p = this.takePersona(free, hour); if (!p) return 0; const a = this.placeAt(p, st.x, st.z, px, pz); if (!a) return 0;
      st.b.occ[st.k] = a; a.seat = st; this.hangOut(a, 'bench', { x: st.x, z: st.z, yaw: st.yaw, pose: 1 }, 'relax', R() < 0.5 ? 'people-watching' : 'resting my feet', tm());
      if (room > 1 && R() < 0.4 && !st.b.occ[1 - st.k]) {
        const k2 = 1 - st.k, sx = k2 ? 0.45 : -0.45, c = Math.cos(st.yaw), sn = Math.sin(st.yaw), x = st.b.x + c * sx - sn * 0.02, z = st.b.z - sn * sx - c * 0.02;
        const q = this.takePersona(free, hour), b = q && this.placeAt(q, x, z, px, pz);
        if (b) { st.b.occ[k2] = b; b.seat = { b: st.b, k: k2 }; this.hangOut(b, 'bench', { x, z, yaw: st.yaw, pose: 1 }, 'social', 'catching up with a friend', a.timer); return 2; }
      }
      return 1;
    }
    if (kind === 'circle' || kind === 'frisbee') {
      let c = null;
      if (kind === 'frisbee') { c = A.lawnSpot(px, pz, r0, r1, R, 2.5); if (!c) return 0; }
      else { c = A.plazaSpot(px, pz, r0, r1, R) || (dry ? A.lawnSpot(px, pz, r0, r1, R, 1.6) : null); if (!c) { const nd = this.nav.randomNear(px, pz, r1, R); if (nd < 0) return 0; const x = this.nav.x[nd] + (R() - 0.5) * 6, z = this.nav.z[nd] + (R() - 0.5) * 6; if (Math.hypot(x - px, z - pz) < r0 || !A.clear(x, z, 1.4)) return 0; c = { x, z }; } }
      let pts;
      if (kind === 'frisbee') {
        const t = R() * 6.28, d = 8 + R() * 5, x2 = c.x + Math.sin(t) * d, z2 = c.z + Math.cos(t) * d;
        if (!A.inLawn(c.lawn, x2, z2) || !A.lineClear(c.x, c.z, x2, z2)) return 0;
        pts = [[c.x, c.z, t, 0], [x2, z2, t + Math.PI, 0]];
      } else {
        const n = Math.min(room, 2 + Math.floor(R() * 3)), rr = n === 2 ? 0.65 : 0.9, a0 = R() * 6.28; pts = [];
        for (let i = 0; i < n; i++) { const t = a0 + i * 6.28 / n + (R() - 0.5) * 0.4; pts.push([c.x + Math.sin(t) * rr, c.z + Math.cos(t) * rr, t + Math.PI, 0]); }
      }
      const g = { kind, m: [], t: 0, sp: 0, disc: -1, from: 0, hold: 1 };
      const why = kind === 'frisbee' ? 'frisbee on the lawn, obviously' : night ? 'out with friends' : pick3(R, ['catching up with friends', 'waiting for my study group', 'arguing about the midterm']);
      const T = tm();
      for (const [x, z, yaw] of pts) { const p = this.takePersona(free, hour); if (!p) break; const a = this.placeAt(p, x, z, px, pz); if (!a) continue; this.hangOut(a, kind, { x, z, yaw, pose: 0 }, kind === 'frisbee' ? 'relax' : 'social', why, T * (kind === 'frisbee' ? 1 : 0.85 + R() * 0.3)); a.grp = g; g.m.push(a); }
      if (g.m.length < 2) { for (const a of g.m.slice()) this.release(a); return g.m.length; }
      if (kind === 'frisbee') { const used = new Set(this.groups.map((q) => q.disc)); g.disc = [0, 1, 2].find((i) => !used.has(i)) ?? -1; if (g.disc < 0) { for (const a of g.m.slice()) this.release(a); return 0; } }
      this.groups.push(g);
      return g.m.length;
    }
    // queue at a café
    const d = A.cafeNear(px, pz, r1, R); if (!d) return 0;
    const Q = d.queue, n = Math.min(room, 2 + Math.floor(R() * 3 * (0.4 + meal))); let k = 0;
    for (let i = 0; i < n && Q.q.length < 5; i++) {
      const s0 = A.queueSpot(Q, Q.q.length); if (!A.clear(s0.x, s0.z, 0.3)) break;
      const p = this.takePersona(free, hour); if (!p) break; const a = this.placeAt(p, s0.x, s0.z, px, pz); if (!a) continue;
      a.goal = { goal: 'eat', dest: d, score: 0.8, why: `in line at ${d.name}` }; a.yaw = Q.yaw; this.joinQueue(a, d); a.qT += i * 3; k++;
    }
    return k;
  }
  /** chat circles take turns talking; frisbee pairs throw a disc back and forth */
  updateGroups(dt) {
    for (let i = this.groups.length - 1; i >= 0; i--) {
      const g = this.groups[i];
      if (g.m.length < 2) { if (g.disc >= 0) this.amb.disc(g.disc, false); this.groups.splice(i, 1); continue; }
      if (g.kind === 'circle') {
        if ((g.t -= dt) <= 0) { g.t = 2 + this.r() * 4.5; g.sp = Math.floor(this.r() * g.m.length); g.laugh = this.r() < 0.12 ? 1.2 : 0; }
        g.laugh = Math.max(0, (g.laugh || 0) - dt);
        g.m.forEach((a, k) => { if (a.spot) a.spot.pose = k === g.sp ? (g.laugh > 0 ? 3 : 2) : 0; });
      } else {
        const A = g.m[g.from], B = g.m[1 - g.from];
        if (!A || !B) continue;
        if (g.hold > 0) { // A has the disc
          g.hold -= dt; const f = Math.sin(A.yaw), h = Math.cos(A.yaw);
          this.amb.disc(g.disc, true, A.x + f * 0.45, A.z + h * 0.45, A.x + f * 0.45, A.z + h * 0.45, 0, 0); this.amb.discs[g.disc].position.y -= 1.25 - 1.15 + 0.12;
          A.spot.pose = g.hold < 0.35 ? 6 : 0; B.spot.pose = 0;
          if (g.hold <= 0) g.t = 0;
        } else {
          g.t += dt / 1.35; g.spin = (g.spin || 0) + dt * 14;
          this.amb.disc(g.disc, true, A.x, A.z, B.x, B.z, Math.min(1, g.t), g.spin);
          A.spot.pose = g.t < 0.2 ? 6 : 0; B.spot.pose = g.t > 0.75 ? 6 : 0;
          if (g.t >= 1) { g.from = 1 - g.from; g.hold = 0.8 + this.r() * 1.4; }
        }
      }
    }
  }

  update(dt, hour, gameDt, player, game) {
    const px = player.pos.x, pz = player.pos.z;
    this.px = px; this.pz = pz; this.game = game;
    if (dt > 0) this.rate += (Math.min(gameDt / dt, 0.1) - this.rate) * Math.min(1, dt * 2);
    // needs drift (game hours)
    for (const a of this.agents) { const N = a.p.needs; for (const k in NEED_RATES) N[k] = Math.max(0, Math.min(1, N[k] + NEED_RATES[k] * gameDt * (k === 'energy' && a.state === 'dwell' && a.goal && a.goal.goal === 'home' ? -3 : 1))); }
    // despawn far, spawn near
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const a = this.agents[i];
      if (Math.hypot(a.x - px, a.z - pz) > game.npcRadius * 1.5 && !a.following) this.drop(a);
    }
    // campus empties out at night; the Ave keeps going until bars and teriyaki close
    const hN = hour, ave = this.aveDist(px, pz) < 120;
    let dens = hN >= 7 && hN < 21 ? 1 : hN >= 21 && hN < 22 ? 0.6 : hN >= 22 ? 0.35 : hN < 2 ? 0.2 : hN < 6 ? 0.08 : 0.5;
    if (ave && (hN >= 21 || hN < 2)) dens = Math.max(dens, 0.8); else if (ave && hN < 6) dens = Math.max(dens, 0.3);
    const want = this.want = Math.max(4, Math.round(this.max * dens));
    // students sitting in a lecture are indoors: they don't count against the visible crowd (own cap below), so the
    // halls fill up while the paths stay lively and the :20 pour-out has people in it
    let hid = 0; for (const a of this.agents) if (a.until != null && a.hidden) hid++;
    const hidCap = Math.round(this.max * 0.5);
    // class-goers near the player (walking to or sitting in a lecture) are never the ones swapped out for the budget
    const keep = (a) => a.goal?.goal === 'class' && Math.hypot(a.x - px, a.z - pz) < game.npcRadius;
    if (this.agents.length - hid > want + 1) {
      // retire the farthest non-following agent
      let far = null, fd = -1; for (const a of this.agents) { if (a.following || a.talking || keep(a)) continue; const d = Math.hypot(a.x - px, a.z - pz) - (a.act ? 80 : 0); if (d > fd) { fd = d; far = a; } } // passers-by go before people in a scene
      if (far && fd > (far.act ? -20 : 60)) this.drop(far);
    }
    // little scenes near the player (lawn sitters, bench, chat circle, frisbee, café line), a share of the crowd budget
    const night = hour >= 20.5 || hour < 6, sceneShare = night ? (ave ? 0.3 : 0.12) : game.rain > 0 ? 0.25 : 0.45;
    let inScene = 0; for (const a of this.agents) if (a.act && Math.hypot(a.x - px, a.z - pz) < 170) inScene++;
    this.sceneT -= dt;
    if (this.sceneT <= 0 && inScene < want * sceneShare) {
      this.sceneT = 0.3 + this.r() * 0.6;
      // crowd full: hand the slot of the farthest passer-by to the scene
      if (this.agents.length - hid >= want) { let far = null, fd = 110; for (const a of this.agents) { if (a.act || a.following || a.talking || a.state !== 'walk' || keep(a)) continue; const d = Math.hypot(a.x - px, a.z - pz); if (d > fd) { fd = d; far = a; } } if (far) this.drop(far); }
      const free = this.pool.filter((p) => !p.active);
      this.spawnScene(px, pz, hour, game, free, Math.max(3, Math.min(4, Math.ceil(want - (this.agents.length - hid))))); // a few over budget: far walkers retire next frames
    }
    if (hid < hidCap && hour >= 7 && hour < 21) {
      let seated = 0;
      for (const p of this.pool) {
        if (seated >= 2 || hid >= hidCap) break;
        if (p.active || p.role !== 'student') continue;
        const sess = this.inSession(p, hour); if (!sess) continue;
        const hx = this.nav.x[sess.where.node], hz = this.nav.z[sess.where.node];
        if (Math.hypot(hx - px, hz - pz) > game.npcRadius) continue;
        p.x = hx; p.z = hz; const a = this.spawn(p, px, pz, false); if (!a) continue;
        a.goal = { goal: 'class', dest: sess.where, cls: sess, score: 1.5, why: `${sess.code} in ${sess.where.name} at ${fmtHour(sess.t)}` };
        a.state = 'dwell'; a.hidden = true; a.until = sess.t + CLASS_LEN; a.timer = 1e9; this.agents.push(a); hid++; seated++;
      }
    }
    let tries = 0;
    while (this.agents.length - hid < want && tries++ < 6) {
      const free = this.pool.filter((p) => !p.active);
      if (!free.length) break;
      // prefer personas whose last known spot is near; else spawn near the player
      const p = free[Math.floor(this.r() * free.length)];
      // a student whose lecture is on right now is in that hall: spawn them inside if it is near (they pour out at :20), else skip
      const sess = p.role === 'student' ? this.inSession(p, hour) : null;
      if (sess) {
        const hx = this.nav.x[sess.where.node], hz = this.nav.z[sess.where.node];
        if (Math.hypot(hx - px, hz - pz) > game.npcRadius) continue;
        p.x = hx; p.z = hz; const a = this.spawn(p, px, pz, false); if (!a) continue;
        a.goal = { goal: 'class', dest: sess.where, cls: sess, score: 1.5, why: `${sess.code} in ${sess.where.name} at ${fmtHour(sess.t)}` };
        a.state = 'dwell'; a.hidden = true; a.until = sess.t + CLASS_LEN; a.timer = 1e9; this.agents.push(a); continue;
      }
      if (this.agents.length - hid >= want) break;
      const nearSaved = p.x || p.z ? Math.hypot(p.x - px, p.z - pz) < game.npcRadius : false;
      const a = this.spawn(p, px, pz, !nearSaved);
      if (a) { this.agents.push(a); a.timer = this.r() * 2; }
    }
    this.updateGroups(dt);
    // think & move
    const sepR = 0.8;
    for (const a of this.agents) {
      a.extra += dt;
      a.av = a.avN || 0; a.avN = 0; // sidestep computed in last frame's neighbour pass
      if (a.following) { if (a.act) this.release(a); this.followPlayer(a, dt, player); continue; }
      if (a.talking) {
        a.stride *= 0.8;
        if (a.spot && a.spot.pose && a.spot.pose !== 6) { a.pose = a.spot.pose === 4 ? 5 : a.spot.pose; continue; } // seated: stay put (lying down: sit up)
        a.pose = 2; const dx = px - a.x, dz = pz - a.z; a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 6); continue;
      }
      // students keep an eye on the clock: once it's time to leave for a lecture they drop what they're doing
      if (a.p.role === 'student' && a.until == null && (a.clsChk = (a.clsChk ?? this.r()) - dt) <= 0) {
        a.clsChk = 0.8 + this.r() * 0.4;
        if (a.goal?.goal !== 'class' && this.classDue(a.p, hour, a.x, a.z)) { a.hidden = false; a.pose = 0; this.decide(a, hour, game); }
        if (a.goal?.goal === 'class' && a.goal.cls && a.state === 'walk') {
          const c = a.goal.cls, d = Math.hypot(this.nav.x[c.where.node] - a.x, this.nav.z[c.where.node] - a.z) * 1.3;
          a.hurry = hdiff(c.t, hour) < Math.min(0.12, d / 1.3 * this.rate + 2 / 60); // the bell is about to go and they're not there: jog
          if (hdiff(hour, c.t) > 0.25) { a.hurry = false; a.rethink = 0; } // too late now; skip it
        }
      }
      if (a.state === 'idle') { a.timer -= dt; if (a.timer <= 0) this.decide(a, hour, game); a.stride *= 0.9; continue; }
      if (a.state === 'dwell') {
        a.timer -= dt; a.stride *= 0.9;
        if (a.until != null && hdiff(hour, a.until) >= 0) { a.until = null; a.timer = 0; a.hurry = false; } // the bell: lecture's out
        if (a.timer <= 0 && a.until == null) { a.hidden = false; a.pose = 0; this.decide(a, hour, game); continue; }
        if (a.spot) { a.pose = a.spot.pose; a.yaw = turn(a.yaw, a.spot.yaw, dt * 4); a.x += (a.spot.x - a.x) * Math.min(1, dt * 4); a.z += (a.spot.z - a.z) * Math.min(1, dt * 4); }
        // idle chatting with neighbours outside
        else if (!a.hidden && a.goal && (a.goal.goal === 'social') && a.pose === 0) a.pose = 2;
        continue;
      }
      if (a.state === 'approach' || a.state === 'queue') {
        // short straight walk to a bench / lawn spot / place in line
        let s = a.spot;
        if (a.state === 'queue') {
          const Q = a.qd && a.qd.queue, k = Q ? Q.q.indexOf(a) : -1;
          if (k < 0) { a.state = 'idle'; a.timer = 0; a.act = null; continue; }
          s = this.amb.queueSpot(Q, k);
          if (k === 0 && (a.qT -= dt) <= 0) { this.release(a); a.state = 'dwell'; a.hidden = true; a.pose = 0; a.timer = 25 + this.r() * 60; continue; } // order up: inside to eat
        }
        const dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz);
        if (a.state === 'approach' && ((a.apT -= dt) <= 0 || d < 0.15)) { if (d > 0.15) { a.spot = null; this.release(a); } a.state = 'dwell'; continue; }
        if (d > 0.12) {
          const sp = Math.min(a.speed * 0.9, d * 2.5); a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 6);
          const m = Math.min(d, sp * dt); a.x += Math.sin(a.yaw) * m; a.z += Math.cos(a.yaw) * m; a.phase += m / 1.3 * Math.PI;
          a.stride += (Math.min(1, sp / 1.4) - a.stride) * Math.min(1, dt * 6);
        } else { a.stride *= 0.85; a.yaw = turn(a.yaw, s.yaw, dt * 4); }
        continue;
      }
      if (a.state === 'walk') {
        a.rethink = (a.rethink ?? 15 + this.r() * 15) - dt;
        if (a.rethink <= 0) {
          a.rethink = 20 + this.r() * 15;
          const ch = this.evaluate(a.p, hour, a.x, a.z, game), cur = ch.find((c) => c.goal === a.goal?.goal);
          if (ch[0] && (!cur || ch[0].score > cur.score * 1.3) && ch[0].goal !== a.goal?.goal) {
            const path = this.nav.path(a.node, ch[0].dest.node);
            if (path && path.length > 1) { a.goal = ch[0]; a.choices = ch; a.path = path; a.pi = 1; }
          } else if (cur) { a.goal.score = cur.score; a.goal.why = cur.why; a.choices = ch; }
        }
        const n = a.path[a.pi];
        // lane offset perpendicular to the segment
        const prev = a.path[a.pi - 1];
        let tx = this.nav.x[n], tz = this.nav.z[n];
        const sx = tx - this.nav.x[prev], sz = tz - this.nav.z[prev], sl = Math.hypot(sx, sz) || 1;
        const hw = Math.min(this.roadHW[n], this.roadHW[prev]); // both ends on a street -> walk the sidewalk
        let lane = a.noLane === a.pi ? 0 : hw > 0 ? Math.sign(a.lane || 1) * (hw + 1.3) : a.lane;
        if (hw > 0 && this.spatial && this.spatial.buildingAt(tx - sz / sl * lane, tz + sx / sl * lane) >= 0) lane = a.lane; // street hugs a wall: stay on the road edge
        tx += -sz / sl * lane; tz += sx / sl * lane;
        const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
        if (d < 1.2) {
          a.node = n; a.pi++;
          if (a.pi >= a.path.length) { this.arrive(a, hour, game); continue; }
          continue;
        }
        const sp = a.speed * (a.hurry ? 1.75 : 1) * (game && game.rain > 0 ? 1.15 : 1); // late for class: jog; brisker in drizzle
        a.yaw = turn(a.yaw, Math.atan2(dx, dz) + Math.max(-0.7, Math.min(0.7, a.av)), dt * 5); // sidestep people ahead
        let mx = Math.sin(a.yaw) * sp * dt, mz = Math.cos(a.yaw) * sp * dt;
        // separation from player and neighbours
        const ex = a.x - px, ez = a.z - pz, ed = Math.hypot(ex, ez);
        if (ed < 1.1 && ed > 1e-3) { mx += ex / ed * (1.1 - ed) * 0.5; mz += ez / ed * (1.1 - ed) * 0.5; }
        // never step into a building: a lane offset that cuts a corner collapses onto the path centreline
        if (this.spatial && this.spatial.buildingAt(a.x + mx, a.z + mz) >= 0 && this.spatial.buildingAt(a.x, a.z) < 0) { a.noLane = a.pi; mx = mz = 0; }
        a.x += mx; a.z += mz;
        const moved = Math.hypot(mx, mz);
        a.phase += moved / (sp > 1.8 ? 2.0 : 1.3) * Math.PI;
        a.stride += (Math.min(1, sp / 1.4) - a.stride) * Math.min(1, dt * 6);
      }
    }
    // neighbour separation + look-ahead sidestep (O(n^2), n <= ~100). People who are settled (sitting, in a circle,
    // in line, talking) don't get shoved: walkers flow around them. Head-on walkers both keep right.
    const AG = this.agents, mob = (a) => a.state === 'walk' || a.state === 'approach' || a.state === 'idle';
    for (let i = 0; i < AG.length; i++) {
      const a = AG[i]; if (a.hidden) continue; const am = mob(a) && !a.talking;
      for (let j = i + 1; j < AG.length; j++) {
        const b = AG[j]; if (b.hidden) continue;
        const dx = a.x - b.x, dz = a.z - b.z, d2 = dx * dx + dz * dz;
        if (d2 > 9 || d2 < 1e-6) continue;
        const bm = mob(b) && !b.talking;
        if (!am && !bm) continue;
        if (d2 < sepR * sepR) {
          const d = Math.sqrt(d2), k = (sepR - d) / d, wa = am ? (bm ? 0.5 : 1) : 0, wb = bm ? (am ? 0.5 : 1) : 0;
          a.x += dx * k * wa; a.z += dz * k * wa; b.x -= dx * k * wb; b.z -= dz * k * wb;
        }
        if (am && a.state === 'walk') a.avN += this.dodge(a, -dx, -dz, bm);
        if (bm && b.state === 'walk') b.avN += this.dodge(b, dx, dz, am);
      }
    }
    // write instances
    let n = 0;
    for (const a of this.agents) {
      if (a.hidden || n >= this.cap) continue;
      a.y += (ground(a.x, a.z) - a.y) * Math.min(1, dt * 10);
      const wet = !!(game && game.rain > 0);
      if (a.idx !== n || !a.colored || a.wet !== wet) { this.crowd.setColors(n, this.colorsFor(a.p)); const h = hash2(a.p.id, 77);
        // drizzle: Seattle hoods up (beanie slot); umbrellas are mostly a visitor/professor thing
        const umb = wet && hash2(a.p.id, 61) < (a.p.role === 'tourist' ? 0.7 : a.p.role === 'professor' || a.p.role === 'staff' ? 0.4 : 0.08);
        this.crowd.setStyle(n, h < 0.38, hash2(a.p.id, 31) < 0.16 || (wet && !umb && hash2(a.p.id, 53) < 0.6), a.p.role === 'student' && hash2(a.p.id, 13) < 0.8, umb); a.colored = true; a.wet = wet; }
      a.idx = n;
      this.crowd.set(n, a.x, a.y, a.z, a.yaw, a.p.height, a.phase, a.stride, a.pose, a.extra);
      n++;
    }
    // colours must follow the instance slot
    this.crowd.commit(n);
    if (this.far) this.far.update(dt, hour, player, game);
  }
  /** steering nudge (radians) for walker a away from someone at offset (rx, rz) ahead of it */
  dodge(a, rx, rz, moving) {
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), ahead = rx * fx + rz * fz; if (ahead <= 0.2 || ahead > 3) return 0;
    const lat = rx * fz - rz * fx, room = moving ? 0.9 : 1.1; if (Math.abs(lat) > room) return 0; // lat > 0: they're on our left
    const w = (room - Math.abs(lat)) / room * (1 - ahead / 3.2) * 1.6;
    return lat > 0.05 ? -w : lat < -0.05 ? w : -w; // dead ahead: everyone keeps to the same side
  }
  followPlayer(a, dt, player) {
    const tx = player.pos.x - Math.sin(player.yaw) * 1.6 + Math.cos(player.yaw) * 1.0, tz = player.pos.z - Math.cos(player.yaw) * 1.6 - Math.sin(player.yaw) * 1.0;
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d > 60) { a.x = tx; a.z = tz; }
    const sp = d > 0.6 ? Math.min(7, d * 1.8) : 0;
    if (sp > 0) a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 6); else a.yaw = turn(a.yaw, player.yaw, dt * 3);
    const mx = Math.sin(a.yaw) * sp * dt, mz = Math.cos(a.yaw) * sp * dt;
    a.x += mx; a.z += mz; a.phase += Math.hypot(mx, mz) / (sp > 3 ? 2.0 : 1.3) * Math.PI; a.stride += ((sp > 0.1 ? Math.min(1, sp / 1.4) : 0) - a.stride) * Math.min(1, dt * 6);
    a.pose = 0; a.followT -= dt;
    if (a.followT <= 0) { a.following = false; a.state = 'idle'; a.timer = 1; a.node = this.nav.nearest(a.x, a.z); }
  }
  nearestTo(x, z, maxD) {
    let best = null, bd = maxD;
    for (const a of this.agents) { if (a.hidden) continue; const d = Math.hypot(a.x - x, a.z - z); if (d < bd) { bd = d; best = a; } }
    return best;
  }
}
export function turn(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * Math.min(1, k); }
export function fmtHour(h) { h = ((h % 24) + 24) % 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); const ap = hh >= 12 ? 'pm' : 'am'; return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')}${ap}`; }
