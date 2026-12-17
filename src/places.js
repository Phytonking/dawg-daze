// Destinations for the decision models, passport landmarks, and the info text for buildings and places.
import { proj } from './data.js';

// Research notes shown on info cards. Sources: UW Magazine, UW Libraries, Wikipedia, UW Facilities, gohuskies.com.
export const INFO = {
  'Red Square': { kicker: 'Central Plaza', text: 'Officially Central Plaza. Its brick paving went in around 1969–71 on top of an underground garage, and a student editor at The Daily popularised the name "Red Square" for the colour of the brick. Five buildings named for UW presidents and leaders frame it: Suzzallo, Odegaard, Kane, Meany and Gerberding. Look for Barnett Newman\'s Broken Obelisk and the brick towers that vent the garage below.', year: '1971' },
  'Suzzallo Library': { kicker: 'The jewel of campus', text: 'Opened in 1926 and named for Henry Suzzallo, the university\'s 15th president. A Collegiate Gothic cathedral of books by Bebb & Gould: tall stained-glass windows, a parade of terra-cotta scholars on the façade, and the vaulted Graduate Reading Room that everyone calls the "Harry Potter room". Its west face forms the eastern edge of Red Square.', year: '1926' },
  'Henry Suzzallo Library': { alias: 'Suzzallo Library' },
  'Drumheller Fountain': { kicker: 'Frosh Pond', text: 'The round pool on Rainier Vista sits where the 1909 Alaska-Yukon-Pacific Exposition\'s Geyser Basin was. It was named for regent Joseph Drumheller in the early 1960s and has long been nicknamed "Frosh Pond". In spring the resident ducks get their own duck ramp. On a clear day Mount Rainier floats right behind the jets.', year: '1961' },
  'Rainier Vista': { kicker: 'The great axis', text: 'Laid out by the Olmsted Brothers for the 1909 AYP Exposition and aimed straight at Mount Rainier, 90 km to the southeast. The vista runs from Red Square past Drumheller Fountain down to the land bridge over Montlake Boulevard toward Husky Stadium and the light-rail station.', year: '1909' },
  'The Quad': { kicker: 'Liberal Arts Quadrangle', text: 'Brick Collegiate Gothic halls — Savery, Raitt, Miller, Smith, Gowen and the Art Building — around a lawn crossed by diagonal paths. Its 29 Yoshino cherry trees were moved here from the Washington Park Arboretum in 1962 and are now around 90 years old. Every March the blossoms draw crowds from across the region.', year: '1916–1930s' },
  'Denny Hall': { kicker: 'The oldest building on campus', text: 'Completed in 1895 to a design by Charles W. Saunders, Denny Hall was the first building on the current campus and once held the whole university. Its bell, from the first Territorial University building, is rung once a year at Homecoming.', year: '1895' },
  'Husky Stadium': { kicker: 'Alaska Airlines Field', text: 'Opened in 1920. The open east end looks over Union Bay and Lake Washington toward the Cascades, which is why it is called one of the most beautiful settings in college football. Rebuilt in 2011–13 with twin cantilevered roofs that trap the noise. About 70,000 seats, and fans can arrive by boat for "sailgating".', year: '1920 / 2013' },
  'Odegaard Undergraduate Library': { kicker: '"Ode"', text: 'The undergraduate library on Red Square opened in 1972 and was named for president Charles Odegaard. Open late, full of group study rooms and a learning commons — the default answer to "where are you studying tonight?"', year: '1972' },
  'Kane Hall': { kicker: 'Lecture hall', text: 'A Brutalist concrete block on Red Square, built 1969–71 and named for Thomas Franklin Kane, the 14th UW president. Its two big auditoriums host intro lectures and public talks.', year: '1971' },
  'Meany Hall': { kicker: 'Performing arts', text: 'Named for Edmond Meany. The current hall opened in 1974 on the south side of Red Square and hosts dance, music and the Meany Center\'s performance series.', year: '1974' },
  'Gerberding Hall': { kicker: 'The Administration Building', text: 'Built in 1949 of cast stone at the southern edge of the Central Quadrangle as the Administration Building, and renamed in 1995 for president William Gerberding. The president\'s office is here.', year: '1949' },
  'Sylvan Grove': { kicker: 'The four columns', text: 'Four Ionic cedar columns from the Territorial University\'s first building (1861, downtown Seattle) were moved to this grove in 1921. They stand for Loyalty, Industry, Faith and Efficiency — "LIFE". Tradition says you visit twice: when you start at UW and when you graduate.', year: '1861 / 1921' },
  'Sylvan Theater': { alias: 'Sylvan Grove' },
  'Broken Obelisk': { kicker: 'Barnett Newman', text: 'One of only a few casts of Barnett Newman\'s steel sculpture: a pyramid balancing the inverted tip of a broken obelisk. It has stood in the northeast corner of Red Square since the early 1970s.', year: '1971' },
  'Husky Union Building': { kicker: 'The HUB', text: 'The student union, opened in 1949 and rebuilt around its old core in 2012. Food court, ballroom, student orgs, games room — and the patio where the HUB lawn meets the Burke-Gilman Trail.', year: '1949 / 2012' },
  'Burke Museum of Natural History and Culture': { kicker: 'The Burke', text: 'Washington\'s oldest museum moved into this "inside-out" building by Olson Kundig on October 12, 2019. Labs and collections are visible through glass, and a 24 x 20 ft pivoting window wall opens onto the Burke Yard.', year: '2019' },
  'Bill & Melinda Gates Center': { kicker: 'Computer Science & Engineering', text: 'Opened in 2019 as the second home of the Paul G. Allen School of Computer Science & Engineering, facing the Paul G. Allen Center (2003) across Stevens Way.', year: '2019' },
  'Paul G. Allen Center': { kicker: 'CSE', text: 'Opened in 2003 for Computer Science & Engineering; with the Gates Center across the street it forms the Allen School.', year: '2003' },
  'Mary Gates Hall': { kicker: 'Undergrad hub', text: 'Opened in 1928 as the Physics Building, restored and renamed for regent Mary Gates. Home to undergraduate advising and the iSchool\'s commons.', year: '1928' },
  'Clarence S. "Hec" Edmundson Pavilion': { kicker: 'Alaska Airlines Arena', text: 'Opened in 1927 and named for longtime coach Hec Edmundson. Home of Husky basketball and volleyball, with the modern arena built inside the historic brick shell.', year: '1927' },
  'Husky Ballpark': { kicker: 'Husky baseball', text: 'Home of Washington baseball on the east side of campus near Union Bay, rebuilt and reopened in 2014.', year: '2014' },
  'Henry Art Gallery': { kicker: 'Contemporary art', text: 'Opened in 1927 as the first public art museum in Washington State, with a 1997 expansion that steps down the hill under 15th Ave NE.', year: '1927' },
  'Montlake Cut': { kicker: 'Lake Washington Ship Canal', text: 'The narrow canal dug to link Portage Bay with Union Bay and Lake Washington, opened in 1916–17. Every May the Opening Day boat parade and the Windermere Cup crew races fill it, with crowds lining the banks.', year: '1916' },
  'George Washington Statue': { kicker: 'Lorado Taft, 1909', text: 'A bronze George Washington by the sculptor Lorado Taft, dedicated on Flag Day, June 14, 1909, during the Alaska-Yukon-Pacific Exposition. Taft designed its 24-foot (7.3 m) pedestal in 1908, but it was not funded in time for the fair; the Works Progress Administration built it in 1938. The statue stands just west of Red Square and faces west, toward the Olympic Mountains.', year: '1909 / 1938' },
  'University Village': { kicker: 'U Village', text: 'Open-air shopping centre north-east of campus, opened in 1956: shops, restaurants and a lot of brunch.', year: '1956' },
  'Union Bay Natural Area': { kicker: 'UBNA', text: 'Wetland, meadow and shoreline east of campus — a restored former landfill — run by the UW Botanic Gardens and loved by birders.', year: '' },
  'University Way Northeast': { kicker: 'The Ave', text: 'The U District\'s main street: cheap eats from every corner of the world, bubble tea, bookshops, the University Book Store (since 1900), street musicians and late-night pizza. North of NE 45th the apartment towers have grown up around the U District light-rail station.', year: '' },
  'Greek Row': { kicker: '17th Ave NE', text: 'North of NE 45th Street, dozens of fraternity and sorority chapter houses line 17th Ave NE and the streets around it — big brick and timber houses with Greek letters over the doors.', year: '' },
  'E1 Parking Lot': { kicker: 'Game-day central', text: 'The huge commuter lot east of Montlake Boulevard. On weekdays it is a sea of cars; on football Saturdays it becomes tailgate city.', year: '' },
  'University of Washington Medical Center - Montlake': { kicker: 'UW Medical Center', text: 'UW Medicine\'s Montlake hospital, at the south edge of campus right above the Montlake Cut — one of the region\'s major academic medical centers.', year: '1959' },
  'Trailside': { kicker: 'Apartments by the trail', text: 'An apartment complex on 24th Ave NE by the Burke-Gilman Trail, a short walk from University Village and east campus — bike out the door and you are on the trail.', year: '' },
  'E1': { alias: 'E1 Parking Lot' },
  'Paccar Hall': { kicker: 'Foster School of Business', text: 'The Foster School of Business moved into PACCAR Hall in 2010: two orange-brick wings with a glass entrance pavilion and wood-lined canopy between them, a glass box cantilevered over the south lawn, and broad steps down toward Denny Hall. Dempsey Hall followed next door in 2012.', year: '2010' },
  'Dempsey Hall': { kicker: 'Foster School of Business', text: 'The second Foster School building, opened in 2012 beside PACCAR Hall in matching orange brick.', year: '2012' },
  'The Standard at Seattle': { kicker: 'U District towers', text: 'Two 25-storey student-housing towers and a mid-rise on 12th Ave NE, completed in 2023 — the tallest of the towers that rose after the U District upzone.', year: '2023' },
  'The M': { kicker: 'U District towers', text: 'A 24-floor apartment tower on Brooklyn Ave NE, the first high-rise built in the U District since the early 1970s.', year: '2020' },
  'UW Tower': { kicker: 'U District landmark', text: 'Built in the 1970s as Safeco Insurance\'s headquarters tower and bought by the UW in 2006. It towers over the U District light-rail station.', year: '1970s' },
  'Montlake Bridge': { kicker: '1925 bascule bridge', text: 'The double-leaf drawbridge carrying Montlake Boulevard over the Montlake Cut, opened in 1925, with Gothic control towers capped in copper. It still opens for tall boats.', year: '1925' },
  'University Bridge': { kicker: 'Portage Bay crossing', text: 'The green steel bascule bridge carrying Eastlake Ave over Portage Bay into the U District, opened in 1919 and rebuilt in the 1930s.', year: '1919' },
  'University of Washington Tower': { alias: 'UW Tower' },
  'University Book Store': { kicker: 'The Ave', text: 'The U District\'s bookstore on University Way NE, in business since 1900.', year: '1900' },
  'Allen Library': { kicker: 'Library', text: 'Opened in 1991 and joined to Suzzallo; its Collegiate Gothic outside matches its older neighbour. Inside is a quiet place to hide during finals.', year: '1991' },
  'Savery Hall': { kicker: 'The Quad', text: 'Collegiate Gothic brick and terra cotta on the Quad, home to Philosophy, Sociology and Economics. Opened in 1917 and renovated in 2009.', year: '1917' },
  'Raitt Hall': { kicker: 'The Quad', text: 'Named for Effie Raitt; a brick Collegiate Gothic hall on the Quad.', year: '1916' },
  'Parrington Hall': { kicker: 'Evans School', text: 'Built in 1902 as the Science Hall, now home to the Evans School of Public Policy & Governance, overlooking Parrington Lawn.', year: '1902' },
  'Architecture Hall': { kicker: '1909 AYP', text: 'Built as the Fine Arts Palace for the 1909 Alaska-Yukon-Pacific Exposition — one of the few exposition buildings left on campus.', year: '1909' },
  'Dubs': { kicker: 'Dubs II', text: 'UW\'s live mascot is an Alaskan Malamute named Dubs II — the malamute being the largest and strongest of the husky breeds. He leads the football team onto the field at Husky Stadium and lives with a family of Husky alumni when off duty.' },
};
export function infoFor(name) { let i = INFO[name]; if (i && i.alias) i = INFO[i.alias]; return i || null; }

const CAT_LABEL = { civic: 'Civic building', uvillage: 'University Village shops', uni: 'University building', dorm: 'Residence hall', apartments: 'Apartments', apts_ave: 'Mixed-use apartments', retail: 'Shops & restaurants', house: 'House', greek: 'Chapter house (Greek Row)', generic: 'Building', church: 'Church', shed: 'Outbuilding', garage: 'Parking garage', modern: 'Medical / research' };
export const catLabel = (c) => CAT_LABEL[c] || 'Building';

// Passport landmarks (name, lat, lon, radius m).
const PASS = [
  ['Red Square', 47.65605, -122.30965, 45], ['Suzzallo Library', 47.65583, -122.30825, 30], ['Drumheller Fountain', 47.65380, -122.30780, 35],
  ['The Quad', 47.65745, -122.30755, 45], ['Denny Hall', 47.65855, -122.30880, 30], ['Husky Stadium', 47.65030, -122.30170, 80],
  ['Sylvan Grove', 47.65280, -122.30623, 25], ['Broken Obelisk', 47.65609, -122.30905, 15], ['The Ave', 47.66120, -122.31290, 40],
  ['Burke Museum', 47.66030, -122.31144, 30], ['The HUB', 47.65530, -122.30500, 40], ['Gates Center', 47.65291, -122.30451, 30],
  ['Hec Ed Pavilion', 47.65240, -122.30200, 45], ['Husky Ballpark', 47.65480, -122.29860, 45], ['University Village', 47.66270, -122.29890, 70],
  ['Montlake Cut', 47.64760, -122.30440, 60], ['Greek Row', 47.66380, -122.30920, 60], ['UW Medical Center', 47.64940, -122.30760, 50],
  ['Rainier Vista', 47.65229, -122.30646, 35], ['E1 Parking Lot', 47.65590, -122.29880, 80], ['Union Bay Natural Area', 47.65740, -122.29400, 70],
  ['Henry Art Gallery', 47.65660, -122.31190, 25], ['Montlake Bridge', 47.64760, -122.30410, 30], ['University Bridge', 47.65230, -122.32030, 35], ['Trailside', 47.66413, -122.30206, 50], ['Odegaard Library', 47.65644, -122.31041, 25], ['Kane Hall', 47.65656, -122.30915, 25], ['George Washington Statue', 47.6560625, -122.3111513, 14],
];
export const PASSPORT = PASS.map(([n, la, lo, r]) => { const [x, z] = proj(la, lo); return { n, x, z, r }; });

/** Destinations for NPC decisions, derived from the map data. */
export function buildDestinations(world, nav, spatial) {
  const D = { study: [], class: [], eat: [], relax: [], home: [], exercise: [], shop: [], ducks: [], social: [] };
  const bnode = (b) => { const n = nav.nearest(b.cx, b.cz, 200); return n; };
  world.buildings.forEach((b, i) => {
    if (b.bb === undefined) return;
    const name = b.n || '';
    if (/Library/.test(name) && b.c === 'uni') D.study.push({ name, node: bnode(b), bi: i, inside: true });
    else if (b.c === 'uni' && /Hall|Center|Building|Laborator|Pavilion|Gallery|Museum/.test(name) && !/Medical|Clinic|Hospital|Roosevelt|Garage|Police|Utility|Facilities|Pavilion Pool|Storage|Safety|Disability|Plant|Substation|Warehouse/.test(name)) D.class.push({ name, node: bnode(b), bi: i, inside: true });
    if (b.c === 'dorm' || b.c === 'greek' || (b.c === 'apartments' && b.n) || b.c === 'apts_ave') D.home.push({ name: name || 'home', node: bnode(b), bi: i, inside: true });
  });
  for (const p of world.pois) {
    const x = p.x / 10, z = p.z / 10; const node = nav.nearest(x, z, 150); if (node < 0) continue;
    if (p.k === 'food') D.eat.push({ name: p.n, node, inside: p.b !== undefined, poi: p, sub: p.s });
    else if (p.k === 'shop' || p.k === 'grocery') D.shop.push({ name: p.n, node, inside: p.b !== undefined, poi: p });
    else if (p.k === 'library') D.study.push({ name: p.n, node, inside: true, poi: p });
  }
  const relaxNames = /Quad|Lawn|Field|Grove|Rainier Vista|Garden|Park|Plaza|Natural Area|Square/;
  for (const pl of spatial.places) {
    if (!relaxNames.test(pl.n)) continue;
    let cx = 0, cz = 0; for (let k = 0; k < pl.r.length; k += 2) { cx += pl.r[k]; cz += pl.r[k + 1]; } cx /= pl.r.length / 2; cz /= pl.r.length / 2;
    const node = nav.nearest(cx, cz, 120); if (node >= 0) { D.relax.push({ name: pl.n, node, x: cx, z: cz }); D.social.push({ name: pl.n, node, x: cx, z: cz }); }
  }
  const add = (key, name, la, lo, extra = {}) => { const [x, z] = proj(la, lo); const node = nav.nearest(x, z, 150); if (node >= 0) D[key].push({ name, node, x, z, ...extra }); };
  add('social', 'Red Square', 47.65605, -122.30965); add('social', 'the HUB lawn', 47.65500, -122.30540); add('social', 'Drumheller Fountain', 47.65380, -122.30780);
  add('relax', 'Drumheller Fountain', 47.65380, -122.30780); add('relax', 'Rainier Vista', 47.65250, -122.30520);
  add('ducks', 'Drumheller Fountain', 47.65380, -122.30780);
  add('exercise', 'the IMA', 47.65370, -122.29980, { inside: true }); add('exercise', 'the Burke-Gilman Trail', 47.65700, -122.30300); add('exercise', 'Husky Track', 47.65200, -122.30000);
  add('shop', 'University Village', 47.66270, -122.29890);
  for (const k of Object.keys(D)) D[k] = D[k].filter((d) => d.node >= 0);
  return D;
}
