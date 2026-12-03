// U District high-rises (agent D): hand-built massing for podium + tower sites whose OSM footprint is one big
// outline. Plain single-volume towers are handled in styles_local.js (BY_ID h/colours) instead.
//
// The Standard at Seattle (4220 12th Ave NE, Ankrom Moisan, Landmark Properties, 2023): two 25-storey towers on
// white podiums + a 7-storey CLT mid-rise on Brooklyn Ave NE (OSM w1259509547, styled in styles_local.js), joined by
// an east-west through-block walkway. Sources (viewed, reference only): Ankrom Moisan project pages, photos by
// Moris Moreno 181850_N65 (aerial from the west), _N20 (south tower from 12th & 42nd), _N21 + _N61 (walkway,
// wood-clad block, blue tower faces); Mapillary 1165245222413848, 1368860958108566, 1381442690293629 (12th Ave /
// NE 42nd, Nov 2025), 1332876858139532 + 2301775683568500 (Brooklyn Ave, mid-rise). They show: warm-grey panel
// shafts with near-black glass slots, faces turned to each other clad in dark blue panels, a faceted blue sloped
// "hat" crown, 4-5-storey white stone-panel podiums with a glazed ground floor (rounded corner at 12th & 42nd), and
// a 5-storey wood-tone block on a glass base at the walkway's 12th Ave end.
// Height: 25 storeys (Ankrom Moisan; DJC Oct 2023). No published height in feet; roof 77.7 m / penthouse 80.8 m
// and tower plan positions come from the OSM building:parts (unconfirmed by any architect drawing).
import { Kit } from './suzzallo.js';

// colours (hex, tinted by a near-white window texture)
const GREY = 0xbdb8ad, BLUE = 0x4a63a0, BLUE_D = 0x3b5288, SLOT = 0x2a2f37, WHITE = 0xe4e3dd, GLASS = 0x3d4852,
  WOOD = 0xc08a5c, ROOF = 0x8a8b8c, CROWN = 0x5571b4;

let texCache = null;
function facadeTex(THREE) {
  if (texCache) return texCache;
  // 128 px = 6 m wide x 6 m tall (two 3 m floors). Bottom-left 8x8 px is plain wall (used for roofs).
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#ececea'; x.fillRect(0, 0, 128, 128);
  // panel joints
  x.fillStyle = 'rgba(0,0,0,0.10)';
  for (let f = 0; f < 2; f++) x.fillRect(0, f * 64 + 63, 128, 1);
  x.fillRect(42, 0, 1, 128); x.fillRect(85, 0, 1, 128);
  // windows: narrow vertical openings, shifted per floor (the Standard / Accolade style irregular rhythm)
  const W = [[[8, 18], [30, 10], [58, 18], [96, 18]], [[14, 18], [48, 10], [70, 18], [104, 10]]];
  for (let f = 0; f < 2; f++) for (const [wx, ww] of W[f]) {
    const y0 = f * 64 + 14;
    x.fillStyle = '#6f828c'; x.fillRect(wx, y0, ww, 40);
    x.fillStyle = 'rgba(200,225,235,0.45)'; x.fillRect(wx, y0, ww, 14); // sky reflection
    x.fillStyle = '#2a3038'; x.fillRect(wx, y0 + 39, ww, 2);
  }
  x.fillStyle = '#ececea'; x.fillRect(0, 120, 8, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  return (texCache = t);
}

// axis-aligned box with per-face colours {n,s,e,w,t}; top uses the plain texel so roofs carry no windows
function box(k, x0, x1, z0, z1, y0, y1, col) {
  k.frame(0, 0, 0, 1, 0);
  const plain = [[0.02, 0.02], [0.05, 0.02], [0.05, 0.05], [0.02, 0.05]];
  if (col.s !== undefined) { k.color(col.s); k.box(x0, x1, y0, y1, z0, z1, { skip: 'krlt' }); }
  if (col.n !== undefined) { k.color(col.n); k.box(x0, x1, y0, y1, z0, z1, { skip: 'frlt' }); }
  if (col.e !== undefined) { k.color(col.e); k.box(x0, x1, y0, y1, z0, z1, { skip: 'fklt' }); }
  if (col.w !== undefined) { k.color(col.w); k.box(x0, x1, y0, y1, z0, z1, { skip: 'fkrt' }); }
  if (col.t !== undefined) { k.color(col.t); k.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], plain); }
}
const all = (c, t = ROOF) => ({ n: c, s: c, e: c, w: c, t });

export default {
  name: 'U District towers',
  replaces: ['w1033341521'], // its OSM building:parts are dropped with it
  build(ctx) {
    const { THREE, group, makeLit, ground, building } = ctx;
    const k = Kit(THREE); k.uvs = 1 / 6;
    const gmin = (x0, x1, z0, z1) => Math.min(ground(x0, z0), ground(x1, z0), ground(x0, z1), ground(x1, z1), ground((x0 + x1) / 2, (z0 + z1) / 2));

    // ------------------------------------------------------------------ The Standard at Seattle
    // Plan + heights follow the OSM building:parts (towers w1033341524/27 south, w1033341523/26 north: roof 77.7 m,
    // penthouse 80.8 m, podium w1033341528 13.7 m); colours/cladding from the photos (OSM parts are tagged glass,
    // which the generic shader draws near-black, unlike the warm-grey + blue panel towers in the photos).
    {
      const b = building('w1033341521');
      const pad = b ? b.y : -1.6;
      const TOP = pad + 77.7, POD = pad + 13.7, GF = pad + 4.6;
      // --- south tower (12th & NE 42nd), south lobe of the outline x -431..-401, z -308.6..-263.6
      {
        const x0 = -431.2, x1 = -401.4, z0 = -308.4, z1 = -263.8, gb = gmin(x0, x1, z0, z1) - 0.6;
        box(k, x0, x1, z0, z1, gb, GF, all(GLASS));                                         // glazed ground floor
        box(k, x0, x1, z0, z1, GF, POD, { n: WHITE, s: WHITE, e: WHITE, w: WHITE, t: 0x9fa39a }); // white podium
        box(k, x0 - 0.6, x1 + 0.6, z0 - 0.6, z1 + 0.6, GF - 0.5, GF, all(0xd8d6d0));         // canopy band
        const tx0 = -430.0, tx1 = -404.0, tz0 = -307.0, tz1 = -266.0;
        box(k, tx0, tx1, tz0, tz1, POD - 0.2, TOP, { w: GREY, s: GREY, n: BLUE, e: BLUE_D, t: ROOF });
        // near-black glass slots: one down the south face, one at the north end of the west face
        box(k, -414.5, -411.0, tz1, tz1 + 0.25, POD, TOP + 0.6, { s: SLOT, e: SLOT, w: SLOT, t: SLOT });
        box(k, tx0 - 0.25, tx0, -307.0, -302.0, POD, TOP + 0.6, { w: SLOT, n: SLOT, s: SLOT, t: SLOT });
        // faceted blue crown: screen to the penthouse height + hip "hat"
        box(k, tx0 + 0.4, tx1 - 0.4, tz0 + 0.4, tz1 - 0.4, TOP, pad + 80.8, all(CROWN));
        k.frame(0, 0, 0, 1, 0); k.color(CROWN); k.hip(tx0 + 0.4, tx1 - 0.4, tz0 + 0.4, tz1 - 0.4, pad + 80.8, 6.5);
      }
      // --- north tower, north lobe x -430..-400, z -383..-315 (tower part spans z -380..-338)
      {
        const x0 = -429.9, x1 = -400.6, gbN = gmin(x0, x1, -383, -315) - 0.6;
        // 4-storey base under/around the tower: white stone panels, glazed ground floor
        box(k, x0, x1, -382.8, -331.0, gbN, GF, all(GLASS));
        box(k, x0, x1, -382.8, -331.0, GF, POD, { n: WHITE, s: GLASS, e: WHITE, w: WHITE, t: 0x9fa39a });
        // wood-clad block on a glass base at the walkway (12th Ave end), behind the stepped plaza notch
        box(k, -421.4, -401.0, -331.0, -315.2, gbN, GF, all(GLASS));
        box(k, -421.4, -401.0, -331.0, -315.2, GF, POD + 1.0, { n: WOOD, s: WOOD, e: WOOD, w: WOOD, t: 0x8e8c86 });
        box(k, -429.0, -421.4, -331.0, -330.2, gbN, GF, all(GLASS));
        const tx0 = -429.3, tx1 = -403.0, tz0 = -380.0, tz1 = -338.0;
        box(k, tx0, tx1, tz0, tz1, POD - 0.2, TOP, { w: GREY, n: GREY, s: BLUE, e: BLUE_D, t: ROOF });
        box(k, tx0 - 0.25, tx0, -362.0, -357.5, POD, TOP + 0.6, { w: SLOT, n: SLOT, s: SLOT, t: SLOT });
        box(k, -419.0, -415.5, tz1, tz1 + 0.25, POD, TOP + 0.6, { s: SLOT, e: SLOT, w: SLOT, t: SLOT });
        // blue panel band wrapping from the south face onto the south third of the west face
        box(k, tx0 - 0.15, tx0, tz1 - 13.0, tz1, POD, TOP, { w: BLUE, n: BLUE });
        box(k, tx0 + 0.4, tx1 - 0.4, tz0 + 0.4, tz1 - 0.4, TOP, pad + 80.8, all(CROWN));
        k.frame(0, 0, 0, 1, 0); k.color(CROWN); k.hip(tx0 + 0.4, tx1 - 0.4, tz0 + 0.4, tz1 - 0.4, pad + 80.8, 6.5);
      }
      // --- skybridge over the walkway (wood block <-> south podium)
      box(k, -419.0, -414.0, -315.2, -308.4, POD - 1.8, POD, all(0xc9ccce));
    }

    const mat = makeLit({ map: facadeTex(THREE), vcol: true });
    const mesh = new THREE.Mesh(k.geo(), mat); mesh.name = 'udtowers';
    group.add(mesh);
    return { tris: k.count(), calls: 1 };
  },
};
