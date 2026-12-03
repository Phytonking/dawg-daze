import { writeFileSync } from 'node:fs';
import { CORE } from './config.mjs';
const [S, W, N, E] = CORE;
const bb = `(${S},${W},${N},${E})`;
const q = `[out:json][timeout:180];
(
  way["building"]${bb}; relation["building"]${bb}; way["building:part"]${bb};
  way["highway"]${bb};
  way["landuse"]${bb}; relation["landuse"]${bb};
  way["leisure"]${bb}; relation["leisure"]${bb};
  way["natural"]${bb}; relation["natural"]${bb};
  way["waterway"]${bb};
  way["amenity"]${bb}; relation["amenity"]${bb};
  way["place"]${bb};
  node["natural"="tree"]${bb}; way["natural"="tree_row"]${bb};
  node["amenity"~"bench|fountain|bicycle_parking|waste_basket"]${bb};
  node["highway"="street_lamp"]${bb};
  node["tourism"]${bb}; node["amenity"]${bb}; node["shop"]${bb}; node["name"]${bb}; node["railway"]${bb};
  way["shop"]${bb}; way["tourism"]${bb}; node["historic"]${bb}; node["artwork_type"]${bb};
  way["man_made"]${bb}; node["man_made"]${bb};
);
out body; >; out skel qt;`;
const res = await fetch(process.env.OVERPASS || 'https://overpass.kumi.systems/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'campus-sim-bake/0.1', 'Content-Type': 'application/x-www-form-urlencoded' },
  body: 'data=' + encodeURIComponent(q),
});
if (!res.ok) { console.error(res.status, await res.text()); process.exit(1); }
const txt = await res.text();
writeFileSync('data/osm.json', txt);
console.log('saved', txt.length, 'bytes');
