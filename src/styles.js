// Building style table. Archetype rules for the ~4,700 ordinary buildings, plus per-building entries for
// named UW and U District buildings (researched from photos; landmark builders may replace the geometry).
// tile: 0 brick, 1 cast stone, 2 concrete, 3 lap siding, 4 stucco, 5 curtain wall, 6 rough brick, 7 metal panel
// win: 0 punched, 1 ribbon, 2 tall gothic, 3 full curtain glass, 4 sparse slits
// roof: 'flat' | 'hip' | 'gable'   ground: 0 none, 1 storefront, 2 glass lobby
import { hash2 } from './shared.js';
import { BY_ID as LOCAL } from './styles_local.js';
import { CAMPUS_W } from './styles_campus_w.js';
import { CAMPUS_E } from './styles_campus_e.js';
// All per-id overrides (later files win for the same id).
export const BY_ID = { ...LOCAL, ...CAMPUS_W, ...CAMPUS_E };

const A = (wall, trim, tile, win, floor, roof, roofC, extra = {}) => ({ wall, trim, tile, win, floor, roof, roofC, ...extra });

export const ARCHETYPES = {
  uni: [A(0xa0583f, 0xd9cdb2, 0, 0, 4.0, 'flat', 0x8d8a84), A(0x9a5440, 0xe0d6bd, 0, 2, 4.2, 'flat', 0x8d8a84), A(0xb9b2a4, 0x8d8a84, 2, 1, 4.0, 'flat', 0x8d8a84), A(0xa8644c, 0xcfc4ae, 0, 0, 3.9, 'flat', 0x7e7b76)],
  dorm: [A(0xb8a48c, 0x55585e, 7, 1, 3.0, 'flat', 0x8d8a84), A(0x8f5a46, 0xd0c8b8, 0, 0, 3.0, 'flat', 0x8d8a84), A(0xc6c1b6, 0x4b2e83, 7, 1, 3.0, 'flat', 0x8d8a84)],
  apartments: [A(0xd8ccb4, 0x6c6258, 4, 0, 3.0, 'flat', 0x7d7a74), A(0x8f9aa4, 0xe8e4da, 3, 0, 3.0, 'flat', 0x7d7a74), A(0xa45a44, 0xd9d0bf, 0, 0, 3.0, 'flat', 0x7d7a74),
    A(0x5f6b73, 0xd8d2c4, 7, 1, 3.1, 'flat', 0x7d7a74), A(0xc9b896, 0x5a4a3c, 4, 0, 3.0, 'flat', 0x7d7a74), A(0x7a8f7c, 0xf0ece2, 3, 0, 3.0, 'flat', 0x7d7a74),
    // U District walk-ups (Mapillary 1807868932748526, 606409997781108, NE 47th 2021): light grey / white lap siding, white trim
    A(0xb9bec0, 0xf2f2ee, 3, 0, 3.0, 'flat', 0x7d7a74), A(0xd8dad6, 0x5a6066, 3, 0, 3.0, 'flat', 0x7d7a74), A(0x9aa3a8, 0xf0efe8, 3, 0, 3.0, 'flat', 0x7d7a74)],
  apts_ave: [A(0x6e7a84, 0xd8d2c4, 7, 1, 3.2, 'flat', 0x7d7a74, { ground: 1 }), A(0xa65e48, 0xe6dfd0, 0, 0, 3.2, 'flat', 0x7d7a74, { ground: 1 }), A(0xd2c6ae, 0x3c3a36, 4, 1, 3.2, 'flat', 0x7d7a74, { ground: 1 })],
  retail: [A(0xb06a4e, 0xe9e0cc, 0, 0, 4.2, 'flat', 0x6e6e70, { ground: 1 }), A(0xd8c9a8, 0x5a3e2e, 4, 0, 4.2, 'flat', 0x6e6e70, { ground: 1 }), A(0x7d8a8a, 0xf2eee4, 4, 0, 4.2, 'flat', 0x6e6e70, { ground: 1 }),
    A(0xc2b49a, 0x4b2e83, 1, 0, 4.2, 'flat', 0x6e6e70, { ground: 1 }), A(0x9c4f3f, 0xd7c9a8, 6, 0, 4.2, 'flat', 0x6e6e70, { ground: 1 })],
  // Portage Bay / Lake Union floating homes: low, bright siding, flat or shallow roofs
  houseboat: [A(0x3f8fa0, 0xf4f0e6, 3, 0, 2.8, 'flat', 0x4a4e52), A(0xe0b040, 0x2f3a4a, 3, 0, 2.8, 'gable', 0x4a4440), A(0xc24a3a, 0xf4f0e6, 3, 0, 2.8, 'flat', 0x3a3e44), A(0xeae6da, 0x2a5a7a, 3, 0, 2.8, 'gable', 0x55504c), A(0x6a8a5a, 0xf0ece0, 3, 0, 2.8, 'flat', 0x4a4e52), A(0x2f4a66, 0xf4f0e6, 3, 0, 2.8, 'gable', 0x3a3e44)],
  house: [A(0x8ea08a, 0xf2eee2, 3, 0, 3.0, 'hip', 0x4f4a48), A(0x7f93a6, 0xf2eee2, 3, 0, 3.0, 'hip', 0x45484c), A(0xd8cba8, 0x6a5a48, 3, 0, 3.0, 'hip', 0x5a4e46), A(0x9e6e52, 0xe8e0d0, 3, 0, 3.0, 'hip', 0x4a4440),
    A(0xc4c2b8, 0x3f4a56, 3, 0, 3.0, 'hip', 0x3e4044), A(0x6f7c6a, 0xe0d6c0, 3, 0, 3.0, 'hip', 0x4e4440), A(0xb59a6e, 0xf4f0e6, 4, 0, 3.0, 'hip', 0x8a4e3a)],
  greek: [A(0xa4553f, 0xf4f0e6, 0, 0, 3.4, 'hip', 0x4a4e56, { greek: 1 }), A(0xf0ece2, 0x2f3a4a, 3, 0, 3.4, 'hip', 0x3a3e44, { greek: 1 }), A(0x94503c, 0xeae2cc, 6, 0, 3.4, 'hip', 0x55504c, { greek: 1 }),
    A(0xd9cfb6, 0x5a2e2a, 4, 0, 3.4, 'hip', 0x4a4440, { greek: 1 })],
  generic: [A(0xc8bca4, 0x6a625a, 4, 0, 3.5, 'flat', 0x7d7a74), A(0x9e9a92, 0xe0dcd2, 2, 1, 3.6, 'flat', 0x7d7a74), A(0xaa6a52, 0xe0d6c4, 0, 0, 3.4, 'flat', 0x7d7a74), A(0xd6d0c2, 0x4b4f55, 4, 0, 3.4, 'flat', 0x7d7a74)],
  // University Village (Commons 'University Village, Seattle, Washington, 2024' + 2014-10-13 02): single-storey
  // light stucco shops, accent-coloured facades, big glass storefronts, deep dark canopies
  uvillage: [A(0xd9d6ce, 0x2e3236, 4, 5, 6.5, 'flat', 0x8d8a84, { ground: 1, awning: 0x2a2d31 }), A(0x2f4a7a, 0xe8e6e0, 7, 5, 6.5, 'flat', 0x8d8a84, { ground: 1, awning: 0x24272b }),
    A(0x3f6f6a, 0xe4e2dc, 7, 5, 6.5, 'flat', 0x8d8a84, { ground: 1, awning: 0x2a2d31 }), A(0xc9c3b6, 0x4a4e54, 4, 5, 6.5, 'flat', 0x8d8a84, { ground: 1, awning: 0x3a2e28 }),
    A(0x4a4e54, 0xd8d4cc, 7, 5, 6.5, 'flat', 0x8d8a84, { ground: 1, awning: 0x2a2d31 }), A(0xe6e2da, 0x6b4a3a, 4, 5, 6.5, 'flat', 0x8d8a84, { ground: 1, awning: 0x7a3a2a })],
  // schools, fire stations, libraries, offices: 1950s-70s brick and concrete civic boxes
  civic: [A(0xa45f44, 0xd8d0c0, 0, 0, 3.8, 'flat', 0x7d7a74), A(0xbcb6aa, 0x5a5e64, 2, 1, 3.8, 'flat', 0x7d7a74), A(0x8f9aa0, 0xe6e2da, 7, 1, 3.8, 'flat', 0x7d7a74)],
  church: [A(0xb8ad94, 0x8a7f6a, 1, 2, 5.0, 'gable', 0x4a5058), A(0xa4553f, 0xdcd2bc, 0, 2, 5.0, 'gable', 0x4a5058)],
  shed: [A(0xa09a8e, 0x6a6660, 3, 4, 3.5, 'flat', 0x6a6a6a)],
  garage: [A(0xb3afa6, 0x8a8780, 2, 5, 3.0, 'flat', 0x8d8a84)],
  modern: [A(0xd4d6d8, 0x6c7680, 5, 3, 4.2, 'flat', 0x8d8a84)],
};

// Named buildings (OSM name -> style). Colours from photo research; refined per landmark later.
export const NAMED = {
  // Quad Collegiate Gothic (photos: Commons "Savery Hall seen from diagonally across the Quad", "UDub Raitt Hall",
  // "Mary Gates Hall, April 2008"): grey-tan or dark brown brick under heavy cream cast-stone trim, big multi-pane
  // windows, green-grey slate roofs with copper ridges.
  'Savery Hall': A(0x9c9282, 0xddd5c0, 1, 0, 4.4, 'gable', 0x667a71, { pitch: 1.1, surround: 0xddd5c0 }),
  'Raitt Hall': A(0x7a5444, 0xe0d7c2, 0, 0, 4.2, 'hip', 0x6f8e82, { pitch: 1.1, surround: 0xe0d7c2 }),
  'Miller Hall': A(0x8c5c46, 0xdcd3bd, 0, 0, 4.2, 'gable', 0x667a71, { pitch: 1.1, surround: 0xdcd3bd }),
  'Smith Hall': A(0x8c5c46, 0xdcd3bd, 0, 0, 4.2, 'gable', 0x667a71, { pitch: 1.1, surround: 0xdcd3bd }),
  'Gowen Hall': A(0x8c5c46, 0xdcd3bd, 0, 0, 4.2, 'gable', 0x667a71, { pitch: 1.1, surround: 0xdcd3bd }),
  'Mary Gates Hall': A(0x9a6449, 0xd8ccb0, 0, 0, 4.4, 'gable', 0x6a7a70, { pitch: 1.1, surround: 0xd8ccb0 }),
  'Parrington Hall': A(0x9c5039, 0xd6c8a6, 0, 0, 4.4, 'hip', 0x4f565e, { pitch: 1.0, surround: 0xd6c8a6 }),
  'Architecture Hall': A(0xa45a40, 0xe2d8c0, 0, 0, 4.6, 'hip', 0x8a4e3a),
  'Lewis Hall': A(0xa45a40, 0xe2d8c0, 0, 0, 3.8, 'hip', 0x4f565e, { pitch: 1.0, surround: 0xe2d8c0 }),
  'Clark Hall': A(0xa45a40, 0xe2d8c0, 0, 0, 3.8, 'hip', 0x4f565e, { pitch: 1.0, surround: 0xe2d8c0 }),
  'Gerberding Hall': A(0xd2c6a8, 0xe4dbc3, 1, 2, 4.2, 'gable', 0x4f565e),
  'Kane Hall': A(0xb9b2a4, 0x8f5a46, 2, 4, 5.0, 'flat', 0x8d8a84),
  'Odegaard Undergraduate Library': A(0xb4ad9f, 0x8f5a46, 2, 1, 4.6, 'flat', 0x8d8a84),
  'Meany Hall': A(0x9a4b3c, 0xc4c0b6, 0, 4, 5.0, 'flat', 0x8d8a84),
  'Husky Union Building': A(0x9e5a44, 0xd8d2c4, 0, 1, 4.4, 'flat', 0x8d8a84, { ground: 2 }),
  'Bill & Melinda Gates Center': A(0xc9b9a0, 0x3d3f44, 7, 3, 4.2, 'flat', 0x8d8a84, { ground: 2 }),
  'Paul G. Allen Center': A(0x9c5a45, 0x6a7078, 0, 1, 4.2, 'flat', 0x8d8a84, { ground: 2 }),
  // Foster School of Business (photos: Commons 'Univ of Wash Paccar Hall 03', 'Dempsey Hall'; Mapillary 1243083054008023):
  // orange-red brick, dark grey punched windows, flat roofs; PACCAR's glass entrance pavilion is in landmarks/foster.js
  'Paccar Hall': A(0xb8623f, 0x3a3d42, 0, 0, 4.2, 'flat', 0x8d8a84, { frame: 0x34373c }),
  'Dempsey Hall': A(0xbc6641, 0x3a3d42, 0, 0, 4.0, 'flat', 0x8d8a84, { frame: 0x34373c }),
  'Foster Business Library': A(0xb8623f, 0x3a3d42, 0, 1, 4.0, 'flat', 0x8d8a84, { frame: 0x34373c , hvac: false }),
  'Bank of America Executive Education Center': A(0xb65f3d, 0x3a3d42, 0, 0, 4.0, 'flat', 0x8d8a84, { frame: 0x34373c, ground: 2 }),
  // Burke (2019, Olson Kundig): weathered tan/bronze terra-cotta fins, big glass, charcoal base (Commons "Burke Museum of Natural History and Culture.jpg").
  'Burke Museum of Natural History and Culture': A(0xa98462, 0x3a3c40, 7, 4, 5.0, 'flat', 0x6e6e70, { ground: 2 }),
  'Henry Art Gallery': A(0xbab4aa, 0x8a8680, 2, 4, 5.0, 'flat', 0x8d8a84),
  // Padelford: orange-red brick with exposed-aggregate concrete window bays (Commons "Padelford Hall, University of Washington.JPG").
  'Padelford Hall': A(0xa65a3c, 0x9a968c, 0, 0, 3.6, 'flat', 0x8d8a84),
  'Allen Library': A(0x9a6449, 0xd8ccb0, 0, 2, 4.4, 'gable', 0x667a71),
  'Art Building': A(0x94604a, 0xd8ccb0, 0, 0, 4.2, 'flat', 0x8d8a84),
  'Bagley Hall': A(0xa65a40, 0xd6ccb4, 0, 1, 4.2, 'flat', 0x8d8a84),
  'Thomson Hall': A(0x9a6448, 0xe0d6c0, 0, 0, 3.8, 'flat', 0x8d8a84), // variegated brick + cream terra-cotta (Commons "Thomson Hall, University of Washington.jpg")
  // Communications: variegated brick Collegiate Gothic, cast-stone bands, slate gables (Commons "Communications Building, University of Washington.jpg").
  'Communications Building': A(0x8e5a44, 0xd6ccb4, 0, 0, 3.8, 'gable', 0x5c6468),
  'Hec Edmundson Pavilion': A(0xa05a42, 0xe0d6c0, 0, 2, 6.0, 'gable', 0x5f9c88),
  'Clarence S. "Hec" Edmundson Pavilion': A(0xa05a42, 0xe0d6c0, 0, 2, 6.0, 'gable', 0x5f9c88),
  'Lander Hall': A(0xb8a48c, 0x4b2e83, 7, 1, 3.0, 'flat', 0x8d8a84),
  'Alder Hall': A(0x9a5a46, 0xd0c8b8, 7, 1, 3.0, 'flat', 0x8d8a84),
  'Elm Hall': A(0xb8a48c, 0x55585e, 7, 1, 3.0, 'flat', 0x8d8a84),
  'Maple Hall': A(0xa05a46, 0xc8c2b6, 7, 1, 3.0, 'flat', 0x8d8a84),
  'McMahon Hall': A(0xbab4a6, 0x6a6660, 2, 1, 3.0, 'flat', 0x8d8a84),
  'Haggett Hall': A(0xbab4a6, 0x6a6660, 2, 1, 3.0, 'flat', 0x8d8a84),
  'Terry Hall': A(0xb8a48c, 0x4b2e83, 7, 1, 3.0, 'flat', 0x8d8a84),
  'University of Washington Medical Center - Montlake': A(0xcfcac0, 0x6c7680, 2, 1, 4.0, 'flat', 0x8d8a84),
};

/** Apply per-id overrides that change geometry/category (height, archetype) before buildings are built. */
export function applyOverrides(world) {
  for (const b of world.buildings) { const o = BY_ID[b.id]; if (!o) continue; if (o.h) b.h = o.h; if (o.cat) b.c = o.cat; if (o.hide) b.hidden = 1; if (o.done) b.uc = undefined; }
}
const GLASS = A(0x9aa6ae, 0x3a3d42, 5, 3, 4.0, 'flat', 0x8d8a84, { frame: 0x34373c });
const MAT_TILE = { brick: 0, stone: 1, sandstone: 1, limestone: 1, concrete: 2, wood: 3, plaster: 4, metal: 7, steel: 7 };
export function styleFor(b, idx) {
  if (b.g && b.par) return styleFor(b.par); // lidar roof level: exactly its outline's style
  if (b.pid && !BY_ID[b.id]) {
    // building part: own glass/material tags first, then the parent's researched style, then NAMED / archetype
    if (b.glass) return GLASS;
    const base = BY_ID[b.pid] ? { ...((b.n && NAMED[b.n]) || (ARCHETYPES[b.c] || ARCHETYPES.generic)[0]), ...BY_ID[b.pid] } : ((b.n && NAMED[b.n]) || (ARCHETYPES[b.c] || ARCHETYPES.generic)[Math.floor(hash2(b.r[0], b.r[1]) * (ARCHETYPES[b.c] || ARCHETYPES.generic).length) % (ARCHETYPES[b.c] || ARCHETYPES.generic).length]);
    return b.mat && MAT_TILE[b.mat] !== undefined && !BY_ID[b.pid] ? { ...base, tile: MAT_TILE[b.mat] } : base;
  }
  if (BY_ID[b.id]) { const o = BY_ID[b.id]; const base = (b.n && NAMED[b.n]) || (ARCHETYPES[b.c] || ARCHETYPES.generic)[0]; return { ...base, ...o }; }
  if (b.n && NAMED[b.n]) return NAMED[b.n];
  const list = ARCHETYPES[b.c] || ARCHETYPES.generic;
  const r = hash2(b.r[0], b.r[1]);
  let s = list[Math.floor(r * list.length) % list.length];
  // small apartments in the U District are mostly old walk-ups and converted houses
  return s;
}
