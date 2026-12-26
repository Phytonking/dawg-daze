// Conversation as a decision tree over the NPC's state: needs, current goal and its reasons, traits, role and
// rapport with the player. Options offered and the NPC's answers both depend on that state.
import { GOALS, fmtHour } from './npc.js';
import { infoFor, catLabel } from './places.js';
import { isWeekend } from './shared.js';
import { COURSES } from './activities.js';

const pick = (arr, seed) => arr[Math.abs(Math.floor(seed)) % arr.length];
function mood(p) { const N = p.needs; const bad = N.hunger * 0.9 + (1 - N.energy) + N.study * 0.6 * p.traits.studious; return bad > 1.6 ? 'stressed' : bad > 1.0 ? 'ok' : 'great'; }

// First-person reasons for the spoken line (the numeric reasons stay in the decision panel).
function sayWhy(g, p, game) {
  const N = p.needs, h = game.hour;
  switch (g.goal) {
    case 'eat': return (N.hunger > 0.7 ? "I'm starving" : 'I could eat') + (/mealtime/.test(g.why) ? " and it's basically " + (h < 11 ? 'breakfast' : h < 16 ? 'lunch' : 'dinner') + ' time' : '') + (/favourite/.test(g.why) ? ", and it's my favourite spot" : '');
    case 'study': return N.study > 0.6 ? "I'm so behind on readings" : 'might as well get ahead for once';
    case 'social': return "I haven't really talked to anyone today";
    case 'relax': return N.energy < 0.35 ? "I'm fried and need a break" : 'I just need a break';
    case 'sights': return "it's my first time here and I want to see everything";
    case 'home': return h > 21 || h < 6 ? "it's late and I'm done" : "I'm exhausted";
    case 'exercise': return 'gotta keep moving';
    case 'shop': return 'I need to grab a few things';
    case 'ducks': return 'the ducks are back and I love them';
    case 'work': return "it's a work day";
    default: return g.why;
  }
}

// What the player is up to right now (mini-game in progress), from the NPC's point of view
function aboutPlayer(a, game, seed) {
  const C = game.acts?.mg?.cur; if (!C) return null;
  if (C.kind === 'coffee' && C.phase === 'deliver') return pick([`Ooh, is that ${/^[aeiou]/.test(C.drink) ? 'an' : 'a'} ${C.drink}? Smells amazing. You'd better run, ${C.who} is waiting at ${C.to.n}!`, `Coffee delivery? For ${C.who}? Respect. Don't let it go cold!`, `Careful with that ${C.drink}! Don't spill it on me.`], seed);
  if (C.kind === 'coffee') return pick([`Coffee run? ${C.cafe.n} is the move.`, `Heading to ${C.cafe.n}? Get me something too, ha.`], seed);
  if (C.kind === 'bell') return pick([`Wait, aren't you late for ${C.code}? Go go go!`, `${C.hall}? That's a sprint from here. Why are you talking to me, run!`, `The bell's about to go for ${C.code}, isn't it? I can see it in your face.`], seed);
  if (C.kind === 'fetch') return pick([`Is Dubs playing fetch with you?! Best day ever.`, `Throw it far, he loves the long ones!`], seed);
  return null;
}
// the player's report card: GPA, Husky Points and today's to-do list
function aboutProgress(game, seed) {
  const A = game.acts; if (!A) return `I don't really know you yet, ha.`;
  const ts = A.day.tasks, done = ts.filter((t) => t.have >= t.n).length, gpa = A.gpa.n ? A.gpa.sum / A.gpa.n : null, out = [];
  if (gpa === null) out.push(pick([`You haven't sat in on a single lecture yet? Walk up to any lecture hall and press E.`, `No grades yet? The lectures are actually kind of fun, try one.`], seed));
  else if (gpa >= 3.7) out.push(pick([`A ${gpa.toFixed(2)} GPA? Okay, teach me your ways.`, `${gpa.toFixed(2)}?! Dean's list, look at you.`], seed));
  else if (gpa >= 3.0) out.push(pick([`${gpa.toFixed(2)} is solid. Honestly better than me.`, `A ${gpa.toFixed(2)}, nice. Keep showing up and it'll climb.`], seed));
  else if (gpa >= 2.0) out.push(pick([`${gpa.toFixed(2)}... hey, C's get degrees. Hit up office hours?`, `A ${gpa.toFixed(2)}. There's always the curve.`], seed));
  else out.push(pick([`Oof, a ${gpa.toFixed(2)}. Maybe actually read the slides before the next one?`, `${gpa.toFixed(2)}... we don't have to talk about it.`], seed));
  if (A.hp >= 1000) out.push(`And ${A.hp} Husky Points? You're everywhere.`);
  else if (A.hp > 0) out.push(`${A.hp} Husky Points so far.`);
  out.push(done === ts.length ? `And you finished your whole list today. Husky of the Day!` : done ? `${done} of ${ts.length} on your to-do list, not bad.` : `Nothing ticked off your list yet though.`);
  return out.join(' ');
}
// a tip pointing at the first unfinished to-do item; returns { text, waypoint }
function tipFor(a, game, seed) {
  const A = game.acts; if (!A) return null;
  const t = A.day.tasks.find((q) => q.have < q.n); if (!t) return { text: `You've done everything on your list today? Just enjoy campus then. Maybe get some teriyaki on the Ave.` };
  const w = A.target(t), p = a.p;
  if (t.k === 'course') {
    const c = COURSES.find((q) => q.code === t.code), mine = p.classes.find((q) => q.code === t.code);
    if (isWeekend(game.weekday)) return { text: `No ${t.code} lecture on a weekend, but ${c.prof} runs a review session in ${c.hall}. Same questions, timed, so don't overthink.`, waypoint: w };
    return { text: `${t.code} meets in ${c.hall}. ${c.prof} is ${pick(['great', 'tough but fair', 'kind of hilarious'], seed)}${mine ? ` — wait, I'm in that one too, at ${fmtHour(mine.t)}! Sit with me.` : ', sit near the front.'} Questions get timed, so don't overthink.`, waypoint: w };
  }
  if (t.k === 'visit') return { text: pick([`You should go see ${t.place} today. Trust me.`, `Have you been to ${t.place} yet? It's worth it.`], seed) + ` I'll put it on your map.`, waypoint: w };
  if (t.k === 'bell') return { text: `Try beating the bell sometime: open your planner (J) and sprint. Shortcuts across the lawns help.` };
  if (t.k === 'coffee') { const c = game.acts.mg.cafes[Math.floor(seed) % Math.max(1, game.acts.mg.cafes.length)]; return { text: `Do a coffee run! ${c ? c.n : 'Any café on the Ave'} has orders waiting. Press E at the counter.`, waypoint: c ? { x: c.x, z: c.z, name: c.n } : null }; }
  if (t.k === 'fetch' || t.k === 'ball' || t.k === 'pet') { const d = game.dubsInfo(); return { text: `Dubs is ${d.dist < 30 ? 'right around here' : `${d.dir} of here`}. ${t.k === 'pet' ? 'He loves a good scratch.' : 'Bring the ball (F), he never gets tired.'}`, waypoint: w }; }
  if (t.k === 'talk') return { text: `Talk to more people! Most of us don't bite. Well, except during finals.` };
  if (t.k === 'lecture' || t.k === 'ace') return { text: `The closest lecture hall is ${w ? w.name : 'nearby'}. Walk up and press E to sit in.`, waypoint: w };
  if (t.k === 'stamp') return { text: `Hunt for passport stamps: landmarks like Suzzallo, Drumheller Fountain and the Quad all have one.` };
  return { text: t.text + '? You got this.' };
}

export function greeting(a, game) {
  const p = a.p, m = mood(p), first = p.name.split(' ')[0];
  const seed = p.id + p.met;
  const ab = aboutPlayer(a, game, seed + Math.floor(game.hour * 7)); if (ab) return ab;
  if (a.goal?.goal === 'class' && a.goal.cls && !a.hidden) { const c = a.goal.cls; return a.hurry ? pick([`Sorry, can't stop, ${c.code} starts at ${fmtHour(c.t)}!`, `Ah, I'm gonna be late for ${c.code}!`], seed) : pick([`Hey! Just heading to ${c.code} in ${c.where.name}.`, `Hi! Off to ${c.code}${c.title ? `, ${c.title}` : ''}. Wish me luck.`], seed); }
  if (a.act === 'queue') return pick([`Hey. This line is taking forever.`, `Hi! Are you in line too? It's worth the wait, I promise.`], seed);
  if (a.act === 'frisbee') return pick([`Heads up! Oh — hi! Wanna play?`, `Hey! Careful, frisbee zone.`], seed);
  if (a.act === 'lawn') return pick([`Mmh? Oh, hey. Just soaking up the sun.`, `Hi! Best lawn on campus, right?`], seed);
  if (p.met > 0 && p.rapport >= 3) return pick([`${first}! Hey, it's you again. What's up?`, `Oh hey! Good to see you again.`, `There you are! Go Dawgs!`], seed);
  if (p.met > 0) return pick([`Oh — hi again.`, `Hey, we talked earlier, right?`], seed);
  if (p.role === 'tourist') return pick([`Hi! Sorry, is this the way to the cherry trees?`, `Hello! Beautiful campus, isn't it?`], seed);
  if (p.role === 'professor') return pick([`Good ${game.hour < 12 ? 'morning' : 'afternoon'}. Can I help you?`, `Hello there. Office hours are on the syllabus, you know.`], seed);
  if (m === 'stressed') return pick([`Hey... sorry, kind of a long day.`, `Hi. I'm running on like four hours of sleep.`, `Oh, hey. ${p.needs.hunger > 0.7 ? 'I am SO hungry.' : 'Midterms, man.'}`], seed);
  // small talk that reacts to the world: drizzle, season, time of day, weekday
  const h = game.hour, ctx = [];
  if (game.rain > 0) ctx.push(`Classic Seattle drizzle, huh? Nobody here owns an umbrella.`, `Hey! Don't mind the rain, it's basically a personality trait here.`);
  if (game.season === 'spring') ctx.push(`Hi! Have you seen the cherry blossoms in the Quad yet? It's peak week.`);
  if (game.season === 'autumn') ctx.push(`Hey! Love this time of year, the Quad trees go all orange.`);
  if (game.season === 'winter') ctx.push(`Hey. It gets dark at like 4pm, I'm not okay.`);
  if (h < 9) ctx.push(`Morning... I need coffee before I can be a person.`);
  else if (h >= 22 || h < 4) ctx.push(`Oh, hey. Late night, huh? I just left Odegaard.`, `Hey! Heading to the Ave for late-night teriyaki?`);
  else if (h >= 11.5 && h < 13.5) ctx.push(`Hey! It's lunch rush, the HUB is packed right now.`);
  if (game.weekday === 5) ctx.push(`Happy Friday! Any plans this weekend?`);
  if (isWeekend(game.weekday)) ctx.push(`Campus is so quiet on the weekend. I kind of love it.`, game.weekday === 0 ? `Sunday scaries... I have a problem set due tomorrow.` : `Saturday! No class, no alarm.`);
  if (ctx.length && (seed % 2 === 0)) return pick(ctx, Math.floor(seed / 2) + Math.floor(h));
  return pick([`Hey! What's up?`, `Hi! I'm ${first}. ${p.major} ${p.year}.`, `Yo! Purple and gold, baby.`, `Hey there!`], seed);
}

export function options(a, game) {
  const p = a.p, o = [], A = game.acts;
  o.push({ id: 'doing', label: a.state === 'dwell' || a.act ? 'What are you up to?' : 'Where are you headed?' });
  if (A && A.day.tasks.some((t) => t.have < t.n)) o.push({ id: 'tip', label: 'Any tips for today?' });
  o.push({ id: 'food', label: 'Know any good food around here?' });
  if (A && (A.gpa.n || A.hp)) o.push({ id: 'me', label: 'How am I doing?' });
  o.push({ id: 'place', label: 'What is this place?' });
  if (p.role === 'student') o.push({ id: 'major', label: 'What do you study?' });
  o.push({ id: 'dawgs', label: 'Go Dawgs!' });
  if (game.dubsInfo().dist > 15 || o.length < 7) o.push({ id: 'dubs', label: 'Have you seen Dubs?' });
  if (!a.following) o.push({ id: 'hang', label: 'Want to walk around with me?' });
  else o.push({ id: 'unhang', label: "I'll let you go." });
  o.push({ id: 'bye', label: 'See you!' });
  return o;
}

export function answer(id, a, game) {
  const p = a.p, first = p.name.split(' ')[0], g = a.goal, N = p.needs, T = p.traits;
  const seed = p.id * 7 + Math.floor(game.hour * 3); // p.id*3 made every 3-option pick identical across NPCs
  let text = '', effect = null;
  switch (id) {
    case 'doing': {
      if (!g) { const ch = game.npcs.evaluate(p, game.hour, a.x, a.z, game); if (ch[0]) { a.goal = ch[0]; a.choices = ch; return answer('doing', a, game); } text = `Honestly? No plan. Just wandering.`; break; }
      const verb = GOALS[g.goal]?.verb || 'go to';
      const second = a.choices && a.choices[1];
      const where = g.dest.name === 'here' ? 'right here' : g.dest.name;
      text = g.goal === 'class' && g.cls ? `I've got ${g.cls.code}${g.cls.title ? ` (${g.cls.title})` : ''} in ${g.dest.name} — it starts at ${fmtHour(g.cls.t)}.`
        : a.act === 'queue' ? `Waiting in line at ${g.dest.name}. ${sayWhy(g, p, game).replace(/^./, (c) => c.toUpperCase())}.`
        : a.act === 'frisbee' ? (isWeekend(game.weekday) ? `Frisbee! Best way to spend a weekend.` : `Frisbee! Between classes is the best time for it.`)
        : a.act === 'bench' ? `Just sitting here ${g.why}.`
        : a.act === 'lawn' ? `${a.spot?.pose === 4 ? 'Lying' : 'Sitting'} in the grass ${g.why}. ${game.season === 'spring' ? 'Cherry blossoms, sun, no lecture. Perfect.' : 'Seattle sun is rare, gotta use it.'}`
        : a.act === 'circle' ? `${g.why[0].toUpperCase() + g.why.slice(1)}.`
        : g.dest.name === 'here' ? `Just hanging out right here — ${sayWhy(g, p, game)}.`
        : `I'm about to ${verb} ${where}. ${sayWhy(g, p, game).replace(/^./, (c) => c.toUpperCase())}.`;
      if (second) text += ` ${pick(['Kinda tempted to', 'Part of me wants to', 'Could also'], seed)} ${GOALS[second.goal]?.verb || 'go to'} ${second.dest.name} though.`;
      if (g.goal === 'class' && a.hurry) text += ` I'm gonna be late!`;
      break;
    }
    case 'tip': {
      const t = tipFor(a, game, seed); text = t ? t.text : `Just explore. Campus is huge.`;
      if (t?.waypoint) effect = { waypoint: t.waypoint };
      p.rapport += 0.3;
      break;
    }
    case 'me': text = aboutProgress(game, seed); break;
    case 'food': {
      const dist = (d) => Math.hypot(game.nav.x[d.node] - a.x, game.nav.z[d.node] - a.z);
      let spot = p.favFood.slice().sort((u, v) => dist(u) - dist(v))[0] || null;
      if (!spot || dist(spot) > 500) { const near = game.npcs.D.eat.slice().sort((u, v) => dist(u) - dist(v))[Math.floor(seed) % 3]; if (near) spot = near; }
      if (!spot) { text = `Hit the Ave. Literally anything on the Ave.`; break; }
      const kind = spot.poi?.c ? ` (${spot.poi.c.replace(/_/g, ' ').replace(/;/g, ', ')})` : '';
      text = `${pick(['You HAVE to try', 'My go-to is', 'Honestly, nothing beats'], seed)} ${spot.name}${kind}, like ${Math.max(1, Math.round(dist(spot) / 80))} min from here.${N.hunger > 0.6 ? " Ugh, now I'm hungry too." : ''} I'll mark it on your map.`;
      effect = { waypoint: { x: game.nav.x[spot.node], z: game.nav.z[spot.node], name: spot.name } };
      p.rapport += 0.5;
      break;
    }
    case 'place': {
      const pl = game.placeName();
      const b = game.nearestBuildingInfo();
      if (b && b.name) {
        const inf = infoFor(b.name);
        text = inf ? `That's ${b.name}. ${inf.text.split('. ').slice(0, 2).join('. ').replace(/\.$/, '')}.` : `That's ${b.name} — ${catLabel(b.c).toLowerCase()}.${b.inside ? ` There's ${b.inside} inside.` : ''}`;
      } else if (pl) text = `We're at ${pl}. ${infoFor(pl) ? infoFor(pl).text.split('. ')[0] + '.' : "One of my favourite spots."}`;
      else { const st = game.streetName(); text = st ? `We're on ${st.replace(/ Northeast$/, ' NE')}${/University Way/.test(st) ? ' — the Ave. Best cheap food in Seattle' : ''}.${game.onCampus(a.x, a.z) ? ' Still technically campus.' : ''}` : `Somewhere in the U District? Check your map, ha.`; }
      break;
    }
    case 'major': {
      const lines = {
        'Computer Science': `CSE. I basically live in the Gates Center now.`, Informatics: `Informatics — I make apps and argue about UX.`,
        Biology: `Bio. Pre-med, probably. Ask me again after organic chem.`, 'Aquatic & Fishery Sciences': `Fisheries! UW is literally the best place for it.`,
        'Atmospheric Sciences': `Atmospheric sciences. Yes, I can explain why it's drizzling.`,
      };
      text = lines[p.major] || `${p.major}. ${p.year === 'senior' ? "Graduating soon — gotta visit the columns in Sylvan Grove again." : p.year === 'freshman' ? 'First year! Still getting lost in Mary Gates.' : 'It keeps me busy.'}`;
      break;
    }
    case 'dawgs': {
      if (T.fan > 0.4 || p.role === 'student') { text = pick(['GO DAWGS! WOOF WOOF!', 'Bow Down to Washington! 🎵', 'Woof woof! Purple reign!'], seed); a.cheer = 2.5; p.rapport += 1; }
      else { text = `Ha, yeah. Go Huskies, I guess.`; p.rapport += 0.3; }
      break;
    }
    case 'dubs': {
      const d = game.dubsInfo();
      text = d.dist < 15 ? pick([`He's right there! Look at that fluff.`, `Behind you! Go say hi!`], seed)
        : d.dist < 60 ? pick([`Yeah, he's just ${d.dir}, like ${Math.round(d.dist / 5) * 5} metres.`, `He was ${d.dir} a second ago. Can't miss him.`], seed)
        : pick([`Last I saw he was ${d.dir}, maybe ${Math.round(d.dist / 50) * 50} metres away.`, `I think someone was walking him ${d.dir}? A few minutes that way.`], seed);
      if (T.social > 0.6) text += pick([' Best boy on campus.', ' Such a good dog.', ' Go Dawgs.'], seed + 1);
      effect = { waypoint: { x: d.x, z: d.z, name: 'Dubs' } };
      break;
    }
    case 'hang': {
      const urgent = g && (g.goal === 'class' || g.goal === 'work') && g.score > 0.9;
      const willing = p.rapport >= 2 || T.social > 0.75;
      if (urgent) text = `I can't right now — ${g.why}. Catch me later?`;
      else if (N.energy < 0.2) text = `I'm wiped. I really need to get home.`;
      else if (!willing) text = `Ha, maybe once I know you a bit better.`;
      else { text = `Sure! Lead the way.`; effect = { follow: true }; p.rapport += 1; }
      break;
    }
    case 'unhang': text = `This was fun. See you around!`; effect = { unfollow: true }; break;
    case 'bye': text = pick([`Later!`, `See ya!`, `Bye! Go Dawgs!`], seed); effect = { close: true }; break;
    default: text = '...';
  }
  return { text, effect };
}

export function mindView(a) {
  const N = a.p.needs;
  const bars = [['Hunger', N.hunger], ['Energy', N.energy], ['Social', N.social], ['Study', N.study], ['Fun', N.fun]];
  const top = (a.choices || []).slice(0, 4).map((c) => ({ label: `${GOALS[c.goal]?.verb || c.goal} ${c.dest.name}`, score: c.score }));
  return { bars, top, classes: a.p.classes.map((c) => `${fmtHour(c.t)} ${c.code ? c.code + ' · ' : ''}${c.where.name}`) };
}
