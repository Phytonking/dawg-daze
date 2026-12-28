// Landmark registry. Each module default-exports:
//   { name: 'Suzzallo Library', replaces: ['r2955450', ...],   // OSM ids (world.buildings[].id) whose extrusion it replaces
//     build(ctx) { ...add meshes to ctx.group...; return { tris?, calls? } } }
//     prep(world) { ... }                                    // optional: runs before buildings are built (fix the outline, add parts)
// Replaced buildings keep their footprint collision walls unless the module sets `dropCollision: true`.
// ctx = { THREE, group, makeLit, U, GLSL_COMMON, ground, proj, world, spatial, building(name|id), tex, mergeGeos, rng, hash2 }
//   ctx.ao: contact AO (src/contactao.js): addPlaza(poly, lift) for raised paving, addRing / addBox / addBlob for occluders
//   ctx.lightPool(x, z, r, a): add a warm pool to the night light map (lamps the OSM data lacks, floodlit areas)
// Files are loaded independently: one failing module only logs a warning (check the console!).
export const FILES = [
  // Agent A: central campus
  'redsquare.js', 'suzzallo.js', 'drumheller.js', 'denny.js', 'quad.js',
  // Agent B: athletics, east campus, the Ave, Montlake
  'stadium.js', 'hec_ballpark.js', 'sylvan.js', 'ave.js', 'montlake.js',
  // Agent C: street-level dressing for The Ave and north campus
  'avestreet.js', 'northcampus.js',
  // Agent D: U District towers
  'udtowers.js',
  // Main session: Foster School of Business
  'foster.js', 'henry.js', 'meany.js', 'upc.js', 'washington.js',
  // Real facades, batch 1 (photo-matched replacements for the generic shader boxes)
  'kane.js', 'odegaard.js', 'gerberding.js', 'allenlib.js', 'quadhalls.js', 'hub.js', 'marygates.js',
  // batch 2
  'padelford.js', 'artbuilding.js', 'archhall.js', 'bagley.js', 'paccar.js', 'cse.js', 'aveblocks.js',
];
export async function loadLandmarks() {
  const out = [];
  const res = await Promise.allSettled(FILES.map((f) => import('./' + f)));
  res.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.default) out.push({ file: FILES[i], ...r.value.default });
    else if (r.status === 'rejected' && !/Failed to fetch|404|Importing a module script failed/.test(String(r.reason))) console.warn('landmark', FILES[i], r.reason);
  });
  return out;
}
