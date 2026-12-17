// Rebuild vendor/3d-tiles/3d-tiles.module.js: in an empty folder run
//   npm i 3d-tiles-renderer@0.4.28 three@0.170.0 esbuild@0.24 && cp <this dir>/entry.js <this dir>/build.mjs . && node build.mjs
// then copy out/3d-tiles.module.js here, plus three/examples/jsm/libs/draco/gltf/draco_{decoder.wasm,wasm_wrapper.js} into draco/.
import { build } from 'esbuild';
await build({ entryPoints: ['entry.js'], bundle: true, format: 'esm', minify: true, legalComments: 'inline', outfile: 'out/3d-tiles.module.js',
  banner: { js: '// 3d-tiles-renderer 0.4.28 (NASA-AMMOS, Apache-2.0) + three r170 DRACOLoader/GLTFLoader (MIT), bundled ESM; `three` is external (import map).' },
  plugins: [{ name: 'ext', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', external: true })); } }] });
