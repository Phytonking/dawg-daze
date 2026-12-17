// Conversation as a decision tree over the NPC's state: needs, current goal and its reasons, traits, role and
// rapport with the player. Options offered and the NPC's answers both depend on that state.
import { GOALS, fmtHour } from './npc.js';
import { infoFor, catLabel } from './places.js';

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

export function greeting(a, game) {
  const p = a.p, m = mood(p), first = p.name.split(' ')[0];
  const seed = p.id + p.met;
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
  if (ctx.length && (seed % 2 === 0)) return pick(ctx, Math.floor(seed / 2) + Math.floor(h));
  return pick([`Hey! What's up?`, `Hi! I'm ${first}. ${p.major} ${p.year}.`, `Yo! Purple and gold, baby.`, `Hey there!`], seed);
}

export function options(a, game) {
  const p = a.p, o = [];
  o.push({ id: 'doing', label: 'Where are you headed?' });
  o.push({ id: 'food', label: 'Know any good food around here?' });
  o.push({ id: 'place', label: 'What is this place?' });
  if (p.role === 'student') o.push({ id: 'major', label: 'What do you study?' });
  o.push({ id: 'dawgs', label: 'Go Dawgs!' });
  o.push({ id: 'dubs', label: 'Have you seen Dubs?' });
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
        : g.dest.name === 'here' ? `Just hanging out right here — ${sayWhy(g, p, game)}.`
        : `I'm about to ${verb} ${where}. ${sayWhy(g, p, game).replace(/^./, (c) => c.toUpperCase())}.`;
      if (second) text += ` ${pick(['Kinda tempted to', 'Part of me wants to', 'Could also'], seed)} ${GOALS[second.goal]?.verb || 'go to'} ${second.dest.name} though.`;
      if (g.goal === 'class' && a.hurry) text += ` I'm gonna be late!`;
      break;
    }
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
