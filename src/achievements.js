// Achievements: a small badge list shown in the planner (J), saved in localStorage ('dd.ach' = { id: unlock time }).
// Activities.emit() forwards every game event here; check() tests each locked badge against the saved stats and the
// event, and unlocks with a banner (queued behind whatever banner is showing). Badges a returning player has already
// earned (from saved stats) unlock quietly on load.
import { PASSPORT } from './places.js';

const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// test(A, type, data): A = Activities. Return true to unlock.
export const BADGES = [
  { id: 'lecture1', icon: '🎓', name: 'First lecture', desc: 'Sit in on a lecture', test: (A) => A.gpa.n >= 1 },
  { id: 'perfect', icon: '💯', name: 'Straight 4.0', desc: 'Get every question right in a lecture', test: (A) => A.gpa.log.some((l) => l.gp >= 4) },
  { id: 'honor', icon: '📜', name: "Dean's list", desc: 'Hold a 3.5 GPA over 5+ lectures', test: (A) => A.gpa.n >= 5 && A.gpa.sum / A.gpa.n >= 3.5 },
  { id: 'stamps', icon: '🗺️', name: 'Husky Passport', desc: `Collect all ${PASSPORT.length} passport stamps`, test: (A) => A.g.stamps.size >= PASSPORT.length },
  { id: 'bell30', icon: '🔔', name: 'Early bird', desc: 'Beat the bell with 30 s or more to spare', test: (A, t, d) => t === 'bell' && d?.left >= 30 },
  { id: 'coffee10', icon: '☕', name: 'Barista on wheels', desc: 'Deliver 10 coffees', test: (A) => (A.mg.stats.coffee || 0) >= 10 },
  { id: 'fetch', icon: '🎾', name: 'Fetch champ', desc: 'Hit the fetch frenzy goal', test: (A) => (A.mg.stats.fetch || 0) >= 1 },
  { id: 'hunt', icon: '🔎', name: 'Campus detective', desc: 'Finish a scavenger hunt without hints', test: (A, t, d) => t === 'hunt' && d?.hints === 0 },
  { id: 'walk', icon: '🐾', name: 'Best friends', desc: 'Keep Dubs close for 80% of a walk', test: (A, t, d) => t === 'walk' && d?.pct >= 80 },
  { id: 'todo', icon: '⭐', name: 'Husky of the Day', desc: 'Finish every to-do in a day', test: (A, t) => t === 'allDone' },
  { id: 'hp1000', icon: '💜', name: 'Purple & gold', desc: 'Earn 1,000 Husky Points', test: (A) => A.hp >= 1000 },
];

export class Achievements {
  constructor(acts) {
    this.A = acts; this.got = load('dd.ach', {}); this.queue = [];
    setTimeout(() => this.check(null, null, true), 0); // quietly award what saved progress already earns (stamps load later in boot)
  }
  check(type, data, quiet = false) {
    let any = false;
    for (const b of BADGES) {
      if (this.got[b.id]) continue;
      let ok = false; try { ok = b.test(this.A, type, data); } catch { /* stats not ready */ }
      if (!ok) continue;
      this.got[b.id] = Date.now(); any = true;
      if (!quiet) this.queue.push(b);
    }
    if (any) save('dd.ach', this.got);
    if (this.queue.length && !this.timer) this.flush();
  }
  // one banner at a time, after any banner already on screen
  flush() {
    const ui = this.A.g.ui;
    if (!this.queue.length) { this.timer = null; return; }
    if (ui.bannerT > 0.2) { this.timer = setTimeout(() => this.flush(), ui.bannerT * 1000 + 150); return; }
    const b = this.queue.shift();
    ui.banner(`Achievement unlocked · ${this.count}/${BADGES.length}`, `${b.icon} ${b.name}`);
    this.timer = setTimeout(() => this.flush(), 3400);
  }
  get count() { return BADGES.filter((b) => this.got[b.id]).length; }
  html() {
    return `<div class="kick" style="margin-top:12px">Achievements · ${this.count}/${BADGES.length}</div><div class="pl-ach">${BADGES.map((b) =>
      `<div class="${this.got[b.id] ? 'got' : ''}" title="${esc(b.desc)}"><i>${b.icon}</i><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div>`).join('')}</div>`;
  }
}
