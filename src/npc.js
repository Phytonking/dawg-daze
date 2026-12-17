// NPC decision models. Each persona has needs (hunger, energy, social, study, fun), traits and a class schedule.
// A utility model scores every possible goal from needs x traits x time of day x distance, picks the best (with a
// little inertia and noise), and paths there on the real footpath graph. Scores are kept so the player can ask
// "why are you doing that?" and see the reasoning.
import * as THREE from 'three';
import { rng, hash2 } from './shared.js';
import { ground, proj } from './data.js';
import { Crowd, humanGeometry } from './character.js';
import { COURSES } from './activities.js';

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
    this.crowd = new Crowd(humanGeometry(), this.max, 0);
    this.crowd.mesh.name = 'npcs';
    scene.add(this.crowd.mesh);
    this.r = rng(777);
    this.purpleFriday = new Date().getDay() === 5;
    this.LOOK = opts.LOOKS;
    this.rate = 1 / 60; // game hours per real second (smoothed): 1/60 on the fast clock, 1/3600 real time, 0 frozen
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
    if ((p.role === 'professor' || p.role === 'staff') && p.work && hour > 8 && hour < 17) out.push({ goal: 'work', dest: p.work, score: 0.75, why: `work hours (${fmtHour(8)}–${fmtHour(17)})` });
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
    for (const c of p.classes) { const until = hdiff(c.t, hour); if (until > -0.25 && until < this.lead(c, px, pz)) return c; }
    return null;
  }
  /** the class a student is sitting in right now (started, not over) */
  inSession(p, hour) { for (const c of p.classes) { const s = hdiff(hour, c.t); if (s >= 0 && s < CLASS_LEN) return c; } return null; }
  /** how close the player is to the Ave (m) */
  aveDist(x, z) { return z < AVE_Z1 ? Math.hypot(x - AVE_X, z - AVE_Z1) : z > AVE_Z0 ? Math.hypot(x - AVE_X, z - AVE_Z0) : Math.abs(x - AVE_X); }

  spawn(p, px, pz, nearPlayer) {
    const node = nearPlayer ? this.nav.randomNear(px, pz, 180, this.r) : this.nav.nearest(p.x, p.z, 200);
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
  arrive(a) {
    const g = a.goal; if (!g) { a.state = 'idle'; return; }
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
  }

  update(dt, hour, gameDt, player, game) {
    const px = player.pos.x, pz = player.pos.z;
    if (dt > 0) this.rate += (Math.min(gameDt / dt, 0.1) - this.rate) * Math.min(1, dt * 2);
    // needs drift (game hours)
    for (const a of this.agents) { const N = a.p.needs; for (const k in NEED_RATES) N[k] = Math.max(0, Math.min(1, N[k] + NEED_RATES[k] * gameDt * (k === 'energy' && a.state === 'dwell' && a.goal && a.goal.goal === 'home' ? -3 : 1))); }
    // despawn far, spawn near
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const a = this.agents[i];
      if (Math.hypot(a.x - px, a.z - pz) > game.npcRadius * 1.5 && !a.following) { a.p.x = a.x; a.p.z = a.z; a.p.active = false; this.agents.splice(i, 1); }
    }
    // campus empties out at night; the Ave keeps going until bars and teriyaki close
    const hN = hour, ave = this.aveDist(px, pz) < 120;
    let dens = hN >= 7 && hN < 21 ? 1 : hN >= 21 && hN < 22 ? 0.6 : hN >= 22 ? 0.35 : hN < 2 ? 0.2 : hN < 6 ? 0.08 : 0.5;
    if (ave && (hN >= 21 || hN < 2)) dens = Math.max(dens, 0.8); else if (ave && hN < 6) dens = Math.max(dens, 0.3);
    const want = Math.max(4, Math.round(this.max * dens));
    // students sitting in a lecture are indoors: they count half, so the halls fill up while the paths stay lively
    let hid = 0; for (const a of this.agents) if (a.until != null && a.hidden) hid++;
    if (this.agents.length - hid * 0.5 > want + 1) {
      // retire the farthest non-following agent
      let far = null, fd = -1; for (const a of this.agents) { if (a.following || a.talking) continue; const d = Math.hypot(a.x - px, a.z - pz); if (d > fd) { fd = d; far = a; } }
      if (far && fd > 60) { far.p.x = far.x; far.p.z = far.z; far.p.active = false; this.agents.splice(this.agents.indexOf(far), 1); }
    }
    let tries = 0;
    while (this.agents.length - hid * 0.5 < want && tries++ < 6) {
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
      if (this.agents.length - hid * 0.5 >= want) break;
      const nearSaved = p.x || p.z ? Math.hypot(p.x - px, p.z - pz) < game.npcRadius : false;
      const a = this.spawn(p, px, pz, !nearSaved);
      if (a) {
        this.agents.push(a); a.timer = this.r() * 2;
        // some people are already hanging out when you arrive: sitting on lawns, chatting in pairs
        const day = hour > 8 && hour < 20;
        if (day && this.r() < 0.3 && !game.isWater(a.x, a.z)) { a.state = 'dwell'; a.timer = 20 + this.r() * 60; a.pose = this.r() < 0.5 ? 1 : 2; a.goal = { goal: a.pose === 1 ? 'relax' : 'social', dest: { name: 'here', node: a.node }, score: 0.5, why: a.pose === 1 ? 'enjoying the weather' : 'catching up with a friend' }; }
      }
    }
    // think & move
    const sepR = 0.8;
    for (const a of this.agents) {
      a.extra += dt;
      if (a.following) { this.followPlayer(a, dt, player); continue; }
      if (a.talking) { a.stride *= 0.8; a.pose = 2; const dx = px - a.x, dz = pz - a.z; a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 6); continue; }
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
        if (a.timer <= 0 && a.until == null) { a.hidden = false; a.pose = 0; this.decide(a, hour, game); }
        // idle chatting with neighbours outside
        if (!a.hidden && a.goal && (a.goal.goal === 'social') && a.pose === 0) a.pose = 2;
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
        let lane = hw > 0 ? Math.sign(a.lane || 1) * (hw + 1.3) : a.lane;
        if (hw > 0 && this.spatial && this.spatial.buildingAt(tx - sz / sl * lane, tz + sx / sl * lane) >= 0) lane = a.lane; // street hugs a wall: stay on the road edge
        tx += -sz / sl * lane; tz += sx / sl * lane;
        const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
        if (d < 1.2) {
          a.node = n; a.pi++;
          if (a.pi >= a.path.length) { this.arrive(a); continue; }
          continue;
        }
        const sp = a.speed * (a.hurry ? 1.75 : 1) * (game && game.rain > 0 ? 1.15 : 1); // late for class: jog; brisker in drizzle
        a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 5);
        let mx = Math.sin(a.yaw) * sp * dt, mz = Math.cos(a.yaw) * sp * dt;
        // separation from player and neighbours
        const ex = a.x - px, ez = a.z - pz, ed = Math.hypot(ex, ez);
        if (ed < 1.1 && ed > 1e-3) { mx += ex / ed * (1.1 - ed) * 0.5; mz += ez / ed * (1.1 - ed) * 0.5; }
        a.x += mx; a.z += mz;
        const moved = Math.hypot(mx, mz);
        a.phase += moved / (sp > 1.8 ? 2.0 : 1.3) * Math.PI;
        a.stride += (Math.min(1, sp / 1.4) - a.stride) * Math.min(1, dt * 6);
      }
    }
    // neighbour separation (O(n^2), n <= ~100)
    for (let i = 0; i < this.agents.length; i++) for (let j = i + 1; j < this.agents.length; j++) {
      const a = this.agents[i], b = this.agents[j]; if (a.hidden || b.hidden) continue;
      const dx = a.x - b.x, dz = a.z - b.z, d2 = dx * dx + dz * dz;
      if (d2 < sepR * sepR && d2 > 1e-6) { const d = Math.sqrt(d2), k = (sepR - d) * 0.5 / d; a.x += dx * k; a.z += dz * k; b.x -= dx * k; b.z -= dz * k; }
    }
    // write instances
    let n = 0;
    for (const a of this.agents) {
      if (a.hidden) continue;
      a.y += (ground(a.x, a.z) - a.y) * Math.min(1, dt * 10);
      const wet = !!(game && game.rain > 0);
      if (a.idx !== n || !a.colored || a.wet !== wet) { this.crowd.setColors(n, this.colorsFor(a.p)); const h = hash2(a.p.id, 77); // drizzle: Seattle hoods up (no umbrellas), drawn with the beanie slot
        this.crowd.setStyle(n, h < 0.38, hash2(a.p.id, 31) < 0.16 || (wet && hash2(a.p.id, 53) < 0.55), a.p.role === 'student' && hash2(a.p.id, 13) < 0.8); a.colored = true; a.wet = wet; }
      a.idx = n;
      this.crowd.set(n, a.x, a.y, a.z, a.yaw, a.p.height, a.phase, a.stride, a.pose, a.extra);
      n++;
    }
    // colours must follow the instance slot
    this.crowd.commit(n);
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
