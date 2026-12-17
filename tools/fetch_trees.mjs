// UW Seattle campus tree inventory -> data/cache/uwtrees.json (compact). Source: UW Facilities BIT "PublicTrees"
// layer (gis.maps.uw.edu PublicData MapServer/37). License: educational and research use only, with UW and BIT
// credited as the data provider (credited on the title screen and in the README). Re-run, then node tools/build_world.mjs.
import { writeFileSync, mkdirSync } from 'node:fs';
import { proj } from './config.mjs';
const B = 'https://gis.maps.uw.edu/federated/rest/services/PublicData/PublicData/MapServer/37/query';
const out = [];
for (let off = 0; ; off += 2000) {
  const q = new URLSearchParams({ where: '1=1', outFields: 'TreeType,CommonNameGenus,DSH,Height', returnGeometry: 'true', outSR: '4326', resultOffset: off, resultRecordCount: 2000, orderByFields: 'OBJECTID', f: 'json' });
  const j = await (await fetch(`${B}?${q}`)).json();
  if (!j.features?.length) break;
  for (const f of j.features) {
    const a = f.attributes, g = f.geometry; if (!g) continue;
    const [x, z] = proj(g.y, g.x);
    const type = (a.TreeType || '').toLowerCase(), genus = a.CommonNameGenus || '';
    // kind: 0 deciduous, 1 conifer, 2 cherry, 3 broadleaf evergreen (madrone, magnolia grandiflora, holly, palms)
    const kind = genus === 'Cherry' ? 2 : type.includes('conifer') ? 1 : /evergreen|palm/.test(type) ? 3 : 0;
    // tint: 0 default, 1 dark crown (oak, elm, sycamore, hornbeam, zelkova, beech), 2 yellow-green (honeylocust, birch, poplar, tulip, linden, ash)
    const tint = /Oak|Elm|Sycamore|Hornbeam|Zelkova|Beech|Chestnut/.test(genus) ? 1 : /Honeylocust|Birch|Poplar|Tulip|Linden|Ash|Locust/.test(genus) ? 2 : 0;
    let h = (a.Height || 0) * 0.3048; // feet -> m
    if (h < 1.5 && a.DSH > 0) h = 1.3 + 0.85 * Math.pow(a.DSH, 0.75); // allometric guess from trunk diameter (inches)
    h = h ? Math.max(2.5, Math.min(45, h)) : 0;
    out.push(Math.round(x * 10), Math.round(z * 10), kind, Math.round(h * 10), tint);
  }
  if (j.features.length < 2000) break;
}
mkdirSync('data/cache', { recursive: true });
writeFileSync('data/cache/uwtrees.json', JSON.stringify(out));
console.log('trees', out.length / 5);
