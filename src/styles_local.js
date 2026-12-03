// Per-building overrides keyed by OSM id (world.buildings[].id, e.g. 'w26447622'), researched from street-level
// photos. Any field is optional:
//   wall, trim, roofC (hex), tile (0 brick,1 cast stone,2 concrete,3 siding,4 stucco,5 curtain wall,6 rough brick,7 metal panel),
//   win (0 punched,1 ribbon,2 tall gothic,3 curtain glass,4 slits), floor (m), roof ('flat'|'hip'|'gable'), ground (0 none,1 storefront,2 glass lobby),
//   h (total height m), cat (archetype), note (source / what the photo showed),
//   awning (hex, storefront awning colour), frame (hex, window-frame colour if different from trim), win: 5 = blank wall,
//   lowerWall (hex) + lowerH (m): different material on the lower storeys; fins (hex) + finSpacing (m): vertical fins/louvres;
//   base (hex): base-course colour if different from trim; surround (hex): stone window surrounds + sills
//
// Sources (reference only, nothing shipped): Wikimedia Commons (C:) file names, Mapillary (M:) image ids, CC BY-SA 4.0.
// "inferred" = not seen in any photo; colour picked from the block's photographed palette so the street reads right.

// Ave palette sampled from the photos (painted stucco / brick seen on University Way NE).
const CREAM = 0xdcd2ba, WHITE = 0xe3dfd4, OCHRE = 0xd0a95e, TAN = 0xc9b089, GREYP = 0xaeb0ae, REDBR = 0x8e4e3c, BRNBR = 0x7f5a46, GREENP = 0x6a8a5c;

export const BY_ID = {
  w701970651: { wall: 0x8aa6c0, trim: 0xd8dde2, frame: 0x6a7a88, tile: 5, win: 3, roof: 'flat', note: 'The M (Marriott): curved blue curtain-wall tower. M: Mapillary street photo' },
  w216872737: { wall: 0xd2c6aa, trim: 0xe8e2d2, tile: 2, win: 1, roof: 'flat', note: 'The University Plaza: cream concrete tower, balcony bands. M: Mapillary street photo' },
  w223484894: { wall: 0xd8d8d4, trim: 0x2e3236, frame: 0x2a2d30, tile: 4, win: 0, roof: 'flat', note: 'white/grey modern apartments with dark panel bays. M: Mapillary street photo' },
  w223479998: { wall: 0xb07a52, trim: 0xd8ccb4, tile: 0, win: 0, roof: 'flat', note: 'tan-orange brick mid-century tower. M: Mapillary street photo' },
  w223357549: { wall: 0x4a4c50, trim: 0xeceae4, frame: 0xeceae4, tile: 7, win: 0, roof: 'flat', note: 'College Place Apartments: charcoal panel facade, white window frames. M: Mapillary street photo' },
  w223485133: { wall: 0x5a6878, trim: 0x2e3236, frame: 0x2a2d30, tile: 7, win: 0, ground: 1, roof: 'flat', note: 'The Stax: slate-blue panels, glass corner. M: Mapillary street photo' },
  w370063486: { wall: 0xb8b6b0, trim: 0x8a8884, tile: 2, win: 5, roof: 'flat', note: 'UW Link station service/vent/elevator structure: bare concrete (OSM building=service)' },
  w393899771: { wall: 0xcccccc, trim: 0x8a8884, tile: 2, win: 5, roof: 'flat', note: 'UW Link station service/vent/elevator structure: bare concrete (OSM building=service)' },
  w570797458: { wall: 0xb8b6b0, trim: 0x8a8884, tile: 2, win: 5, roof: 'flat', note: 'UW Link station service/vent/elevator structure: bare concrete (OSM building=service)' },
  w712181252: { wall: 0xb8b6b0, trim: 0x8a8884, tile: 2, win: 5, roof: 'flat', note: 'UW Link station service/vent/elevator structure: bare concrete (OSM building=service)' },
  w325150399: { wall: 0xd8d8d4, trim: 0x5a6a78, frame: 0x3a4048, tile: 5, win: 3, roof: 'flat', note: 'University of Washington Link station: white concrete + glass canopy' },
  w222834345: { wall: 0xb08a66, trim: 0x8a8680, lowerWall: 0x8e8c88, lowerH: 3.6, tile: 0, win: 2, note: 'Industrious (Roosevelt): buff-tan brick over grey concrete base. M: Mapillary' },
  w610060508: { wall: 0x9a5a46, trim: 0xd6ccb8, surround: 0xd6ccb8, tile: 0, win: 1, note: 'Foster Business Library: red-brown brick, arched entries. M: Mapillary' },
  w222831274: { wall: 0x9e5c44, trim: 0x3a3d42, frame: 0x2a2d30, tile: 0, win: 0, note: 'Dempsey Hall: red-brown brick, dark-framed glass. M: Mapillary campus photo' },
  r12579655: { wall: 0xdcd8ce, trim: 0x8a9aa8, tile: 2, win: 1, note: 'Magnuson Health Sciences: pale precast + blue-grey glass bands. M: Mapillary' },
  w465316083: { wall: 0x9a9ea2, trim: 0x3a3e44, lowerWall: 0x4a3e3a, lowerH: 4.5, tile: 3, win: 0, ground: 1, note: '50th & Roosevelt: grey panels over dark brick base. M: Mapillary' },
  w39904824: { wall: 0xd8d2c4, trim: 0x8a8478, frame: 0x2a2c2e, tile: 1, win: 0, ground: 1, note: 'UVillage: pale stone-tile cladding, deep white soffit, glass shopfronts. M: Mapillary 2023+' },
  w616381315: { wall: 0xe0deda, trim: 0x2a2c2e, frame: 0x1e2022, tile: 4, win: 0, ground: 1, note: 'UVillage: white box, black frames, glass canopy. M: Mapillary 2023+' },
  w160544288: { wall: 0x6a6a68, trim: 0xd8d4cc, frame: 0x2a2a2c, tile: 4, win: 0, ground: 1, note: 'UVillage: grey with pale fascia. M: Mapillary 2023+' },
  w160066432: { wall: 0x7e7466, trim: 0xd8d0c0, tile: 4, win: 0, note: 'Restoration Hardware: taupe-grey neoclassical, cream trim. M: Mapillary 2023+' },
  w160544291: { wall: 0xd8ccb4, trim: 0x3a3c3e, frame: 0x2a2c2e, tile: 4, win: 0, ground: 1, awning: 0x2a3a4a, note: 'UVillage: cream stucco 2-3 storey, dark frames, string lights. M: Mapillary 2023+' },
  w160544283: { wall: 0xd0c4aa, trim: 0x22305a, frame: 0x22305a, tile: 4, win: 0, ground: 1, note: 'UVillage: beige stucco, navy storefront frames (Gap), wood pergola. M: Mapillary 2023+' },
  w39904844: { wall: 0x8a7a68, trim: 0x2e2e30, frame: 0x2a2a2c, tile: 4, win: 0, ground: 1, note: 'UVillage: taupe stucco, dark metal canopies. M: Mapillary 2023+' },
  w160544289: { wall: 0x8a4e3c, trim: 0x2a2c2e, frame: 0x1e2022, tile: 0, win: 0, ground: 1, note: 'UVillage: red brick with black glass storefront. M: Mapillary 2023+' },
  w262230341: { wall: 0x8e4c3a, trim: 0x2a2a2c, frame: 0x1e1e20, tile: 0, win: 0, ground: 1, note: 'UVillage Chipotle: red brick, black trim band. M: Mapillary 2023+' },
  w30896763: { wall: 0xa45c40, trim: 0xd6ccb4, surround: 0xe0d6c0, tile: 0, win: 0, roof: 'gable', note: 'Communications: orange-red brick, cream cast-stone Gothic surrounds. M: Mapillary campus photo' },
  // ---------------------------------------------------------------- The Ave: NE 40th - Campus Parkway - NE 41st
  w222830382: { wall: 0xdcc58a, trim: 0x3a3f3a, roofC: 0x4a4c50, tile: 4, win: 0, floor: 3.3, roof: 'gable', ground: 1, h: 13.5, note: 'College Inn: yellow-cream stucco, Tudor half-timber gables, dark shingle roof, red-brick ground floor with dark green fascia. C:"Seattle - College Inn 01.jpg"' },
  w436174112: { wall: 0x3e4349, trim: 0x8d8f90, tile: 7, win: 1, floor: 4.2, ground: 2, note: 'Jones Playhouse: dark corrugated-metal box seen down the block. M:296495691949001 (2018, background, partial)' },
  w82699415: { wall: 0xa8694c, trim: 0x5b3f8f, tile: 0, win: 3, floor: 4.4, ground: 2, h: 7.5, note: 'University Professional Bldg (4115): brick piers, full-height glass, purple fascia band. M:296495691949001' },
  // ---------------------------------------------------------------- NE 41st - NE 42nd (inferred: no clear photo of this block)
  w223361834: { wall: 0xa27358, trim: 0x8a6650, tile: 0, win: 5, ground: 1, note: 'tan-brown brick, mostly blank walls. M: Mapillary 2025 pano near NE 41st' },
  w443482655: { awning: 0x2f2a26, frame: 0x7a2a22, wall: 0xd9b53a, trim: 0x3a2a22, tile: 6, win: 0, ground: 1, note: 'Shultzys: yellow-painted brick, red window frames, dark trim. Mapillary 1677096733270764 (2025-11)' },
  w443482656: { awning: 0x5f8a8a, frame: 0x8a5a32, wall: 0x2e2a28, trim: 0x1e1c1b, tile: 7, win: 0, ground: 1, note: 'Cafe Solstice: near-black facade, wood-framed glass doors, curved glass canopy over a sidewalk patio. Mapillary 1677096733270764 (2025-11)' },
  w443482653: { wall: 0xa83a30, trim: 0xf0ece4, tile: 3, win: 0, ground: 1, note: 'red horizontal siding, white trim, storefront glass. M: Mapillary 2025 pano' },
  w82699416: { wall: 0x3a3c40, trim: 0xe8c040, tile: 0, win: 0, ground: 1, note: 'charcoal-painted brick, yellow sign band. M: Mapillary 2025 pano' },
  w223361830: { wall: TAN, trim: 0x6a4a30, tile: 4, win: 0, ground: 1, note: 'inferred, photo unclear (Mapillary 2025 checked)' },
  w82699417: { wall: 0xd4ae48, trim: 0x5a4a30, tile: 4, win: 0, ground: 1, note: 'low mustard-yellow stucco. M: Mapillary 2025' },
  w223361832: { wall: BRNBR, trim: 0xd6ccb6, tile: 0, win: 0, ground: 1, note: 'Chapel on the Ave, inferred brick' },
  w443482652: { wall: 0x8a5a44, trim: 0xd8ccb4, tile: 0, win: 0, ground: 1, note: 'Big Time Brewery, inferred brick' },
  w443482651: { wall: WHITE, trim: 0x8a2a24, tile: 4, win: 0, ground: 1, note: 'inferred, photo unclear (Mapillary 2025 checked)' },
  w443482650: { wall: 0x9a5a44, trim: 0xd8ccb4, tile: 0, win: 0, ground: 1, note: 'Bucklin Building, inferred 1920s brick block' },
  w443482657: { wall: 0x6e4636, trim: 0x2a5aa8, frame: 0x2a5aa8, tile: 0, win: 0, ground: 1, note: 'brown brick corner, blue storefront frames. M: Mapillary 2025' },
  w443482654: { wall: 0x8a5440, trim: 0x2a4a8a, lowerWall: 0x2a4a9a, lowerH: 3.6, tile: 0, win: 0, ground: 1, note: 'curved red-brown brick corner, blue shopfront (Professional Copy). M: Mapillary 2025 (wall-aimed retry)' },
  w223357801: { wall: 0x6a4636, trim: 0x3a3a3c, lowerWall: 0xe8701e, lowerH: 3.6, tile: 0, win: 0, ground: 1, note: 'brown brick, bright orange shopfront. M: Mapillary 2025' },
  // ---------------------------------------------------------------- NE 42nd - NE 43rd
  w223362696: { wall: 0x8a4e3c, trim: 0xd8ccb8, tile: 0, win: 0, note: 'red-brown brick 3-storey walk-up. M: Mapillary 2025' },
  w223362697: { wall: 0xb78a64, trim: 0x2b3a30, tile: 0, win: 0, ground: 1, note: 'Bulldog News block, inferred tan brick' },
  w442484298: { wall: REDBR, trim: 0xd8ccb4, tile: 0, win: 0, ground: 1, note: 'Nichols Block, inferred brick' },
  w442484299: { wall: 0x7a4a36, trim: 0x2a2a2c, frame: 0x1e2a22, tile: 0, win: 0, ground: 1, note: 'brick corner (Starbucks), dark storefront. M: Mapillary 2025' },
  w223362701: { wall: BRNBR, trim: 0xd4c8b0, tile: 0, win: 0, ground: 1, note: 'Cafe Allegro / Jai Thai block, inferred brick' },
  w442484296: { wall: 0xc29a5c, trim: 0x3a6a40, lowerWall: 0x6a4030, lowerH: 3.4, tile: 0, win: 0, ground: 1, note: 'curved tan-brick corner, green top band, brown tile shopfront (Thanh Vi). M: Mapillary 2025' },
  w494786740: { wall: GREYP, trim: 0x2a2a30, tile: 4, win: 1, ground: 1, note: 'H Mart, inferred' },
  w442484297: { wall: 0x9a6a4c, trim: 0xd6ccb6, tile: 0, win: 0, ground: 1, note: 'Finn MacCool\'s block, inferred brick' },
  w566213410: { wall: 0xc09858, trim: 0xe0d4b0, tile: 0, win: 0, ground: 1, note: 'tan brick, cream upper band, same curved corner block. M: Mapillary 2025' },
  w223362693: { wall: GREENP, trim: 0xd8d2c0, tile: 4, win: 1, floor: 3.8, ground: 1, h: 8.5, note: 'green-painted 2-storey with ribbon windows above shops. M:157398616346841 (2020, looking N)' },
  w442484295: { wall: OCHRE, trim: 0xb07a3a, tile: 4, win: 0, ground: 1, note: 'Kennedy Apts: ochre/yellow 3-storey stucco. M:157398616346841' },
  w223362702: { wall: 0xb3b5b3, trim: 0x8a2a24, tile: 4, win: 4, floor: 5.0, ground: 1, h: 7.5, note: 'grey-painted single tall storey, red awning (Chipotle). M:157398616346841' },
  w223362699: { wall: 0x4a4440, trim: 0x8a6a48, frame: 0x1e1e20, tile: 3, win: 0, ground: 1, note: 'single-storey charcoal corner, wood fascia (Teriyaki Grill). M: Mapillary 2025' },
  w223362694: { wall: 0x9a5a44, trim: 0xd8ccb4, tile: 0, win: 0, ground: 2, note: 'University Post Office, inferred brick' },
  w223362695: { wall: 0xe8c020, trim: 0xf4f0e6, tile: 4, win: 0, ground: 1, note: 'bright yellow restaurant front. M: Mapillary 2025 (wall-aimed retry)' },
  // ---------------------------------------------------------------- NE 43rd - NE 45th
  w98531462: { wall: 0xd8d4c8, trim: 0x3a3a40, tile: 4, win: 0, ground: 1, note: 'Crossroads: low white block south of the Book Store. C:"Seattle - University Book Store 01.jpg" (distant)' },
  w98531403: { wall: 0x7a5a48, trim: 0x4a2e80, tile: 0, win: 0, ground: 1, note: 'brown brick under arcade with purple soffit. M: Mapillary 2025' },
  w98531493: { wall: WHITE, trim: 0x2f4f6a, tile: 4, win: 0, ground: 1, note: 'Shiga\'s, inferred' },
  w98531465: { wall: OCHRE, trim: 0x5a3020, tile: 4, win: 0, ground: 1, note: 'inferred, photo unclear (Mapillary 2025 checked)' },
  w98531486: { wall: 0xe2dccc, trim: 0x2a2a2c, frame: 0x161618, tile: 4, win: 0, ground: 1, note: 'cream stucco, black storefront (Chifa). M: Mapillary 2025' },
  w98531519: { wall: 0xb59a78, trim: 0x2c3442, tile: 2, win: 1, floor: 4.3, ground: 2, h: 10, note: 'University Book Store: tan precast vertical fins, dark navy fascia over glass shopfronts. C:"Seattle - University Book Store 01.jpg"' },
  w98531442: { wall: CREAM, trim: 0x2f4f6a, tile: 4, win: 0, ground: 1, note: 'Davis Eye Clinic, inferred' },
  w98531408: { wall: GREYP, trim: 0x2a2a30, tile: 4, win: 0, ground: 1, note: 'Davis Optical, inferred' },
  w98531433: { wall: 0xe0dccf, trim: 0xc8c2b4, tile: 4, win: 0, ground: 1, note: 'white painted upper floors. M:2524569771184230 (2020, west side, oblique)' },
  w98531526: { awning: 0x2fa6a0, wall: 0xe6e2d6, trim: 0x3fa9b0, tile: 0, win: 0, floor: 4.0, ground: 1, h: 9, note: '4336: white-painted brick 2-storey, bracketed cornice, turquoise arched awnings. C:"4336 University Way, University District, Seattle.jpg"' },
  w98531416: { wall: TAN, trim: 0x8a2a24, tile: 4, win: 0, ground: 1, note: 'Earl\'s, inferred' },
  w98531546: { wall: 0x8e5440, trim: 0xc8b8a0, tile: 0, win: 0, floor: 4.0, ground: 1, h: 14, note: 'University Masonic Temple: ornate red-brown brick, taller than its neighbours. C:"4336 University Way..." (left edge)' },
  w98531508: { wall: 0xd6c49c, trim: 0xe8e0cc, tile: 4, win: 0, ground: 1, h: 9.5, note: 'tan 2-storey, big upper windows. M:2524569771184230' },
  w98531509: { wall: 0xe0d6c0, trim: 0xb0a080, lowerWall: 0x3a64b0, lowerH: 3.8, tile: 4, win: 0, ground: 1, note: 'cream upper, blue panel shopfront (Davis Optical). M: Mapillary 2025' },
  w98531436: { wall: 0xcdb48a, trim: 0xe6dcc6, tile: 4, win: 0, ground: 1, h: 9.5, note: 'tan stucco 2-storey with bay windows (Royal Gaming / Pink Gorilla). M:2524569771184230' },
  w98531503: { wall: 0xa8a294, trim: 0x6e6a62, tile: 0, win: 0, floor: 3.6, ground: 1, note: 'Bartell building: grey-beige painted brick, 4 storeys, fire escape. C:"University Way (The Ave) southbound from NE 45th Street.jpg"' },
  w98531490: { wall: 0xe2ded2, trim: 0xc8c2b4, tile: 4, win: 0, ground: 1, h: 9.5, note: 'white painted 2-storey with cornice. M:2524569771184230' },
  // ---------------------------------------------------------------- NE 45th - NE 47th
  w98565040: { wall: 0xc9c9c4, trim: 0x5e6062, tile: 4, win: 1, floor: 4.2, ground: 1, note: 'NE corner: grey/white modernist 2-storey with big upper glazing. C:"Seattle - University Way NE seen from University National Bank building 01.jpg"' },
  w98567929: { awning: 0x2a4a8a, wall: 0xd9cfb0, trim: 0xe4dcc4, tile: 1, win: 0, floor: 4.2, ground: 1, note: '4501 (NW corner, ex University National Bank): cream terra-cotta 2-storey, blue awnings. C:"Seattle - 4501 Univ Way 02.jpg"' },
  w98567933: { wall: 0x8a4a38, trim: 0xd0c4b0, tile: 0, win: 0, ground: 1, note: 'Saint Moritz: red brick 3-storey with bays. C:"Seattle - 4501 Univ Way 02.jpg" (right edge)' },
  w98567963: { wall: CREAM, trim: 0x4a3a2a, tile: 4, win: 0, ground: 1, note: 'cream concrete arcade, checked (Mapillary 2025)' },
  w98567932: { wall: 0xdcd8cc, trim: 0xc9c2b2, tile: 4, win: 0, ground: 1, h: 8.5, note: 'Taste of Xi\'an: white stucco 2-storey, stepped parapet. M:1547840155419780 (2020)' },
  w98567964: { wall: 0xe0dcd2, trim: 0x9a2a24, tile: 4, win: 0, ground: 1, h: 8, note: 'white 2-storey, red awning. M:1547840155419780' },
  w98567957: { wall: GREYP, trim: 0x2a2a30, tile: 4, win: 0, ground: 1, h: 8, note: 'inferred continuation of the low white/grey 4500 west block (M:1547840155419780)' },
  w98567926: { wall: OCHRE, trim: 0x5a3020, tile: 4, win: 0, ground: 1, note: 'Thai Tom block, inferred' },
  w98567954: { awning: 0x1c1c1e, frame: 0x1c1c1e, wall: 0xb0231e, trim: 0x1c1c1e, tile: 4, win: 0, ground: 1, note: 'Chuanzong Red Pepper (red painted front) and Als Music and Games (black front). Mapillary 1453556042976698 (2026-03)' },
  w98567938: { wall: 0x1e6a78, trim: 0xf0ece4, tile: 4, win: 0, ground: 1, note: 'teal-painted 3-storey, white window trim (pasta/coffee). M: Mapillary 2025' },
  w98567971: { wall: 0xc8c4bc, trim: 0xe0a020, frame: 0x3a3c3e, tile: 4, win: 0, ground: 1, note: 'pale grey stucco, curved orange-sign fascia. M: Mapillary 2025 (wall-aimed retry)' },
  w98567959: { wall: 0xd8d2c6, trim: 0xc23030, lowerWall: 0xc23030, lowerH: 4.2, tile: 4, win: 0, ground: 1, note: 'red fascia + shopfront (Chinese restaurant). M: Mapillary 2025' },
  w98565039: { wall: WHITE, trim: 0x8a2a24, tile: 4, win: 0, ground: 1, note: 'Just Burgers, inferred' },
  w98565046: { wall: 0xd4d0c6, trim: 0x3a8f9a, tile: 4, win: 1, floor: 4.0, ground: 1, note: 'Arcade Building: light concrete/white, teal sign band, ribbon glass upstairs. M:1547840155419780' },
  w98565043: { wall: 0xc8b088, trim: 0xe4dac4, lowerWall: 0x6a2a2a, lowerH: 3.6, tile: 0, win: 0, ground: 1, note: 'tan upper, maroon sign band (Chuan House). M: Mapillary 2025' },
  w98565055: { wall: 0x8a6448, trim: 0xd8ccb4, lowerWall: 0x9a7090, lowerH: 3.6, tile: 0, win: 0, ground: 1, note: 'ornate brown brick, mauve shopfront (Rainier Copy). M: Mapillary 2025' },
  w98565052: { wall: 0xc8a060, trim: 0x2a2a2a, lowerWall: 0x2a9a3a, lowerH: 3.6, tile: 0, win: 0, ground: 1, note: 'gold-tan brick, green panel shopfront (Gargoyles). M: Mapillary 2025' },
  w98565053: { frame: 0x3a3530, wall: 0xcfc0a0, trim: 0xb3a07a, tile: 1, win: 5, ground: 1, note: 'Cream terra-cotta storefronts continuing the arched-cornice strip. Mapillary 1453556042976698 (2026-03)' },
  w52136490: { h: 6.5, awning: 0x3a5a9a, frame: 0x3a3530, wall: 0xd8c8a2, trim: 0xb9a37a, tile: 1, win: 5, ground: 1, note: 'Cream terra-cotta 1920s storefront strip with arched cornice (Gargoyles, Inner Visions, HiFi LoFi). Mapillary 1453556042976698 (2026-03)' },
  w52136489: { wall: 0xa8a8a4, trim: 0x3a3a3c, tile: 4, win: 0, ground: 1, note: 'single-storey grey stucco with awning. M: Mapillary 2025' },
  // ---------------------------------------------------------------- NE 47th - NE 50th
  w49533039: { wall: 0xb9b4a8, trim: 0x55585c, tile: 2, win: 1, floor: 3.8, ground: 2, note: 'Bank of America, inferred 1960s concrete' },
  w223484924: { wall: 0x8a5e48, trim: 0xc9b89c, tile: 0, win: 0, floor: 3.2, ground: 0, h: 23.5, note: 'Wilsonian: brown-red brick U-plan, 7 storeys, cast-stone base and cornice. C:"Seattle - Wilsonian 01.jpg", "Seattle - Lothlorien Apartments 01.jpg" (right side)' },
  w223484917: { wall: 0x8a4e3e, trim: 0xd8cbb0, tile: 0, win: 0, floor: 3.2, ground: 1, note: 'Lothlorien: red-brown brick 7 storeys, black balconies, beige ground-floor shops. C:"Seattle - Lothlorien Apartments 01.jpg"' },
  w223484910: { wall: 0xb8a688, trim: 0x3a3a40, tile: 4, win: 1, floor: 3.6, ground: 1, note: 'tan stucco with ribbon glass upstairs. M:777948414100268 (2023)' },
  w1259509540: { wall: 0x8e9094, trim: 0x9a2a24, tile: 4, win: 4, ground: 1, h: 6, note: 'Tweedy & Popp: grey-painted single storey, red arched frame. M:777948414100268' },
  w1259509539: { wall: 0xb89a78, trim: 0x3a8a8a, frame: 0x3a8a8a, tile: 4, win: 1, ground: 1, note: 'tan stucco mixed-use complex, teal glass bands, stepped terraces. M: Mapillary 2025' },
  w1259509538: { wall: 0x1a8a8a, trim: 0xf0ece4, tile: 3, win: 0, ground: 1, note: 'teal-painted single storey (Scorpio Cafe). M: Mapillary 2025' },
  w1259509537: { wall: 0xb89a78, trim: 0x3a8a8a, frame: 0x3a8a8a, tile: 4, win: 1, ground: 1, note: 'tan stucco mixed-use complex, teal glass bands, stepped terraces. M: Mapillary 2025' },
  w1259509536: { wall: WHITE, trim: 0x2a5a3a, tile: 4, win: 0, ground: 1, note: 'Joy Mini Mart, inferred' },
  w223484923: { wall: 0xb89a78, trim: 0x3a8a8a, frame: 0x3a8a8a, tile: 4, win: 1, ground: 1, note: 'tan stucco mixed-use complex, teal glass bands, stepped terraces. M: Mapillary 2025' },
  w223484903: { wall: GREENP, trim: 0xe6decc, tile: 4, win: 0, ground: 1, note: 'Lucky Vintage, inferred' },
  w223484904: { wall: CREAM, trim: 0x4a3a2a, tile: 4, win: 0, ground: 1, note: 'Teen Feed, inferred' },
  w936978945: { wall: 0x5a5e62, trim: 0x2a7a6a, lowerWall: 0x1e1e20, lowerH: 3.8, tile: 6, win: 0, ground: 1, note: 'grey stone, teal curved canopy, black shopfront (University Way Apts). M: Mapillary 2025' },
  w223484908: { wall: BRNBR, trim: 0xd6ccb6, tile: 0, win: 0, ground: 1, note: 'University Way Apartments, inferred brick' },
  w223484911: { wall: 0xe8e4da, trim: 0x3a3c3e, tile: 4, win: 0, ground: 1, note: 'white-painted brick, curved corner, menu-board windows. M: Mapillary 2025 (wall-aimed retry)' },
  w223484912: { wall: 0xe6e0d0, trim: 0xe0b020, frame: 0xc02a20, tile: 0, win: 0, ground: 1, note: 'cream-painted brick, yellow door, red/yellow trim. M: Mapillary 2025' },
  w99773629: { wall: 0xe4dcc8, trim: 0xa8302a, roofC: 0x3a3a40, tile: 4, win: 3, floor: 3.6, roof: 'hip', ground: 0, h: 4.2, note: 'Jack in the Box (4749): cream walls, dark-shingle mansard, red fascia. M:653580106861924 (2023)' },
  w1033631513: { wall: 0xa9aaa8, trim: 0x3c3c42, tile: 7, win: 0, floor: 3.0, ground: 0, h: 24, note: '4732 Brooklyn (Safeway + apts): 7 storeys, light & charcoal grey panels, blank mural-painted base. M:653580106861924' },
  // ---------------------------------------------------------------- north of NE 50th
  w414541684: { wall: 0xb4b6b4, trim: 0x3e3e44, tile: 7, win: 0, floor: 3.1, ground: 1, note: 'Hub U District: light-grey panel upper floors over dark-grey brick base. M:492667115485101 (2020, oblique)' },
  w54356423: { wall: 0xe6e6e0, trim: 0x58606a, roofC: 0x4a4e54, tile: 3, win: 0, floor: 4.0, roof: 'hip', h: 12, note: 'University Heights Center: white clapboard 1902 school, hip roof. M:492667115485101' },
  // ---------------------------------------------------------------- Brooklyn Ave / U District Station
  w746277336: { wall: 0x6a6c6e, trim: 0x48b0a8, tile: 1, win: 4, floor: 5.0, ground: 2, h: 11, note: 'U District Station south entrance: charcoal stone-panel box, teal canopy band, light metal penthouse. C:"U District Station south entrance and UW Tower from NE 43rd Street.jpg"' },
  w222834350: { wall: 0xc8b28a, trim: 0xb09c78, tile: 2, win: 1, floor: 4.2, note: 'UW Tower: tan precast with dark ribbon windows. C:"Seattle - Hotel Deca & UW Tower.jpg", station photo' },
  w223479986: { wall: 0xc8bfae, trim: 0xe8e6e0, tile: 2, win: 0, floor: 3.6, ground: 1, note: 'Graduate (ex Hotel Deca, 1931): beige-grey cast concrete, white crown band. C:"Seattle - Hotel Deca & UW Tower.jpg", "Seattle - 4501 Univ Way 02.jpg"' },
  w223362692: { wall: 0x8a4a3a, trim: 0xd0c4ae, tile: 0, win: 0, floor: 3.2, note: 'University Manor Apts: OSM building:colour=red rendered as pure red; inferred red-brown brick, not photographed' },
  w98531485: { wall: 0xe2dac4, trim: 0xcfc4a8, tile: 0, win: 0, floor: 3.6, ground: 1, note: 'Neptune Theatre building: cream glazed brick 4 storeys over the marquee. C:"Neptune Theater (Seattle, Washington).jpg"' },

  // ---------------------------------------------------------------- U District towers (agent D). Massing = OSM building:parts;
  // these keys are PART ids so they override the parts' glass tag (drawn near-black otherwise). The Standard's two towers
  // are hand-built in landmarks/udtowers.js.
  // The Accolade (4126 12th Ave NE, Weber Thompson 2022): 21 storeys / 240 ft (DJC); "black, white and gold" art-deco facade
  // (Weber Thompson / DJC text). M:1235569305068359 (2025-11) shows blue-tinted glass bays between white vertical fins over a
  // dark base. OSM parts put the roof at 75.6 m and crown steps to 87 m (higher than the 240 ft code height; kept as mapped).
  w1033332944: { wall: 0x4a5a70, trim: 0xe6e4dc, frame: 0xe6e4dc, tile: 5, win: 3, floor: 3.5, note: 'The Accolade shaft: blue-grey glass, white fins. M:1235569305068359' },
  w1033332943: { wall: 0xe2e0d8, trim: 0xb89a5a, tile: 7, win: 1, floor: 3.5, note: 'The Accolade crown step: white panels, gold trim (described, not photographed close)' },
  w1033332942: { wall: 0xe2e0d8, trim: 0xb89a5a, tile: 7, win: 1, floor: 3.5, note: 'The Accolade crown step' },
  w1033332941: { wall: 0xe2e0d8, trim: 0xb89a5a, tile: 7, win: 1, floor: 3.5, note: 'The Accolade crown step' },
  w1033332940: { wall: 0x2e3034, trim: 0xb89a5a, tile: 7, win: 4, floor: 3.5, note: 'The Accolade top: dark with gold trim (inferred from "black, white and gold")' },
  w1033332945: { wall: 0x2c2e33, trim: 0xb89a5a, tile: 7, win: 1, floor: 3.6, note: 'The Accolade podium: black panels, gold trim. M:1235569305068359' },
  w1033332939: { wall: 0x2c2e33, trim: 0xb89a5a, tile: 7, win: 3, floor: 4.5, ground: 2, note: 'The Accolade glazed base. M:1235569305068359' },
  // ōLiv Seattle (4515 Brooklyn Ave NE, Hartshorne Plunkard, Core Spaces, 2023): 25 storeys (DJC Apr 2025); height in ft
  // unconfirmed (OSM parts: 80.8 m roof). M:1473667017624637 (2026-03): faceted blue-grey glass curtain wall with dark
  // mullions over a black 2-storey base with a mural.
  w1033351000: { wall: 0x6a8094, trim: 0x343a42, frame: 0x343a42, tile: 5, win: 3, floor: 3.1, note: 'ōLiv shaft: blue-grey glass curtain wall. M:1473667017624637' },
  w1033351001: { wall: 0x6a8094, trim: 0x343a42, frame: 0x343a42, tile: 5, win: 3, floor: 3.1, note: 'ōLiv lower shaft. M:1473667017624637' },
  w1033350999: { wall: 0x6a8094, trim: 0x343a42, frame: 0x343a42, tile: 5, win: 3, floor: 3.1, note: 'ōLiv upper step' },
  w1033350998: { wall: 0x5d7286, trim: 0x343a42, tile: 5, win: 3, floor: 3.1, note: 'ōLiv crown' },
  w1033350997: { wall: 0x3a3e44, trim: 0x343a42, tile: 7, win: 5, floor: 3.1, note: 'ōLiv rooftop penthouse' },
  w1033351003: { wall: 0x2c2e32, trim: 0x55585c, tile: 7, win: 1, floor: 3.2, note: 'ōLiv black podium. M:1473667017624637' },
  w1033351004: { wall: 0x2c2e32, trim: 0x55585c, tile: 7, win: 3, floor: 4.9, ground: 2, note: 'ōLiv glazed ground floor (mural not modelled). M:1473667017624637' },
  // The Standard's 7-storey CLT mid-rise on Brooklyn (Ankrom Moisan: 7 storeys, 24 units; DJC: "mid-rise on Brooklyn").
  // OSM outline still carries the old 3-level height. M:1332876858139532, 2301775683568500 (2025-11): warm brown panels in a
  // charcoal frame, black top storey.
  w1259509547: { wall: 0x8a6a52, trim: 0x2e2e30, frame: 0x2e2e30, tile: 7, win: 0, floor: 3.1, ground: 2, h: 23, note: 'The Standard mid-rise (CLT): 7 storeys, brown panels + charcoal frame. M:1332876858139532, 2301775683568500' },

  // ---------------------------------------------------------------- north campus
  w222830383: {  wall: 0x9a5a42, trim: 0xc8bca4, tile: 0, win: 5, floor: 6.5, note: 'Henry Art Gallery: brown-red brick box, cast-stone cornice and pointed-arch niches, nearly windowless. C:"Henry Art Gallery 01.jpg"' },
  w50191495: { wall: 0xb3ab9a, trim: 0x5a4a40, tile: 2, win: 1, floor: 4.0, note: 'Gould Hall: board-formed concrete, deep dark window bands, brown metal roof pieces. C:"Seattle - Gould Hall from Interstate 5.jpg"' },
  w30922346: { wall: 0xb0704a, trim: 0xd8ccb0, roofC: 0x6e7277, tile: 0, win: 0, floor: 3.4, roof: 'gable', pitch: 1.35, gables: { every: 13, w: 5, h: 3.6, d: 3.4 }, note: 'Hansee Hall: Tudor-Gothic, orange-tan diaper brick, cast-stone trim, steep grey slate gables. C:"Hansee Hall U Washington.jpg", "Seattle - September 2, 2023 - 29.jpg", "Denny Field 2021.jpg"' },
  w30922162: { wall: 0xb9ae9c, trim: 0x8a8274, tile: 2, win: 0, floor: 3.0, h: 34, note: 'McMahon Hall: 11-storey board-formed concrete tower with cantilevered balconies. C:"University of Washington - McMahon Hall 01.jpg", "UW dorms 01.jpg"' },
  w30861347: { frame: 0x2a2c30, wall: 0x8a6a52, trim: 0x9a6a3a, tile: 0, win: 0, floor: 3.1, ground: 2, note: 'M: Mapillary campus pano checked; Oak Hall (north campus 2020s): charcoal vertical metal panels, bronze accents, glass ground floor. M:1352112183143811 (2025)' },
  w1103349410: { frame: 0x2a2c30, wall: 0x5a4436, trim: 0x2e3034, tile: 7, win: 0, floor: 3.1, ground: 2, note: 'Oliver Hall: charcoal + warm wood-tone vertical panels. M:1352112183143811 (2025)' },
  w524538799: { frame: 0x2a2c30, wall: 0x3a3c40, trim: 0x6a4e3a, tile: 7, win: 0, floor: 3.1, ground: 2, note: 'Spratlen Hall: charcoal metal panel, concrete canopy columns. M:1352112183143811' },
  w524538798: { frame: 0x2a2c30, wall: 0x413f3e, trim: 0x6a4e3a, tile: 7, win: 0, floor: 3.1, ground: 2, note: 'McCarty Hall (rebuilt): dark panel + dark brick base, big windows. M:2214191592415710 (2025, edge)' },
  // 4536 Brooklyn Ave NE: OSM has a proposed 10-level office; Mapillary 1473667017624637 (2026-03) shows a fenced vacant lot.
  'w1319107949': { hide: true, note: 'not built (vacant lot per Mapillary 1473667017624637, 2026-03)' },
};
