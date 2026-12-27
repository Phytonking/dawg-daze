// Allen Library (1990): the Collegiate Gothic-revival addition on the east side of Suzzallo Library, facing the HUB
// Lawn. Brick with cast-stone trim and steep slate roofs.
// Photos used (labs/ref/allenlib/): Commons "University of Washington - Allen Library 01" / "01A" and
// "University of Washington, Seattle, United States Mar 31, 2022 01-01-37 PM" (from the HUB Lawn: the long three-storey
// south block, flat-roofed behind a brick parapet, brick piers between the bays rising to cast-stone pinnacles, double
// pinnacles at the corner; 7 bays of paired window columns on the east face and 4 wide bays of three columns on the
// south face, with zig-zag cast-stone spandrels between the floors; the recessed gable with an oculus over the
// breezeway; the square pavilion at the NE corner with cross gables, kneeler pinnacles, a balcony window under the east
// gable and a tall slot window; the big slate roof with a chimney behind), "Building I on UW campus" (same corner,
// cast-stone base course and string course), "Allen Library breezeway 01" (the Grant Lane breezeway: a two-storey
// passage under a glazed bridge, brick piers on cast-stone bases).
// Footprint: OSM w222831554. The lidar roof level (world part w222831554:l0, 17.8 m absolute) covers the north part;
// the south block is 15.6 m above its pad. Grant Lane passes through the building at u ~ 9 m of the east face.
// Inferred: the north face on Spokane Lane and the west face (no photos: same bay language), the NW pavilion over the
// Spokane Lane passage, the shape of the big north roof (a steep slate mansard up to the lidar level), the west gable.
import { Kit, capRing, brickTex, ashlarTex, slateTex } from './suzzallo.js';
import { facadeAtlas, FA, emitTracker, pip, faceFrame, oq, ot, cq } from './gerberding.js';

const BRICK = 0xbd7d5e, BRICK_D = 0xab6d51, CAST = 0xd6ccb7, CAST_D = 0xbfb5a1, SLATE = 0x66706f, LEAD = 0x4d5456;
const ID = 'w222831554';

export default {
  name: 'Allen Library',
  replaces: [ID],
  build(ctx) {
    const { THREE, group, makeLit, ground, building } = ctx;
    const b = building(ID); if (!b) throw new Error('Allen Library footprint missing');
    const ring = b.ring;
    const near = (x, z) => { let best = null, d = 1e9; for (const p of ring) { const e = Math.hypot(p[0] - x, p[1] - z); if (e < d) { d = e; best = p; } } if (d > 1.5) throw new Error(`allenlib: outline vertex near ${x},${z} not found`); return best; };
    // key outline vertices (OSM): re-entrant corner of the east face, south block corners, pavilions
    const O = near(208.2, 37.6), Bse = near(230.8, 86.3), Csw = near(194.8, 103.8), Wb = near(172, 55);
    const TPne = near(223.6, 28.6), TPse = near(221.8, 38), TPsw = near(211.2, 36.2);
    const NWa = near(170.4, 17.7), NWb = near(172.4, 8.2), NWc = near(180.3, 9.5), NWd = near(178.3, 20.6), Wx = near(163.7, 58.8), Wy = near(162.9, 57.9);
    // south-block frame: u along the east face (SSE), v across it (WSW)
    const eL = Math.hypot(Bse[0] - O[0], Bse[1] - O[1]), U = [(Bse[0] - O[0]) / eL, (Bse[1] - O[1]) / eL], V = [-U[1], U[0]];
    const S = (u, v) => [O[0] + U[0] * u + V[0] * v, O[1] + U[1] * u + V[1] * v];
    const SPLIT = 14.0, WIDTH = (Csw[0] - Bse[0]) * V[0] + (Csw[1] - Bse[1]) * V[1];
    const E1 = S(SPLIT, 0), W1 = S(SPLIT, WIDTH);
    // the north face line at the pavilion's west wall
    const nAt = (x) => [x, NWd[1] + (TPne[1] - NWd[1]) * (x - NWd[0]) / (TPne[0] - NWd[0])];
    const TPnw = nAt(TPsw[0]);
    const PIECES = {
      SB: [E1, Bse, Csw, W1],                                         // south block (3 storeys, parapet, pinnacles)
      BZ: [O, E1, W1, Wb],                                            // breezeway range with the oculus gables
      TP: [TPnw, TPne, TPse, TPsw],                                   // NE pavilion
      NM: [NWa, NWd, TPnw, TPsw, O, Wb, Wx, Wy],                      // north mass under the big slate roof
      NW: [NWa, NWb, NWc, NWd],                                       // NW pavilion over the Spokane Lane passage
    };
    const suzz = building('r2955450');
    const inOutline = (x, z) => pip(x, z, ring), inSuzz = (x, z) => !!suzz && pip(x, z, suzz.ring);
    const FLs = -1.9;                                   // HUB Lawn / breezeway floor level (absolute)
    const H = { SB: 13.7, BZ: 12.6, TP: 13.7, NM: 12.6, NW: 13.0 }; // wall heads (absolute; SB = parapet top)
    let yB = 1e9; for (const p of ring) yB = Math.min(yB, ground(p[0], p[1])); yB -= 0.6;

    const brick = Kit(THREE), stone = Kit(THREE), roof = Kit(THREE), det = Kit(THREE);
    brick.uvs = 1 / 1.2; stone.uvs = 1 / 2.4; roof.uvs = 1 / 1.3;
    const em = emitTracker(THREE, det), rnd = (() => { let s = 911; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; })();
    const win = (fn) => em.win(rnd() < 0.5 ? 0.13 + rnd() * 0.15 : 0.0, fn);
    const kits = [brick, stone, roof, det];
    const pin = (k, cu, cw, s, v0, v1, top) => { k.box(cu - s, cu + s, v0, v1, cw - s, cw + s); k.frustum(cu, cw, s * 0.85, s * 0.85, 0, 0, v1, top); };

    // ---------------------------------------------------------------- facades, piece by piece
    // every edge of a piece that is on the outside of the outline (and not against Suzzallo) gets a wall
    const faces = [];
    for (const [name, poly] of Object.entries(PIECES)) {
      const inside = (x, z) => pip(x, z, poly);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], c = poly[(i + 1) % poly.length];
        const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.5) continue;
        const fr = faceFrame(brick, a, c, inside);
        const n = [-(fr.q[1] - fr.p[1]) / L, (fr.q[0] - fr.p[0]) / L], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
        const ox = m[0] + n[0] * 0.6, oz = m[1] + n[1] * 0.6;
        if (inOutline(ox, oz) || inSuzz(ox, oz)) continue; // internal wall / against Suzzallo
        faces.push({ name, a, c, inside, L, p: fr.p, q: fr.q, n });
      }
    }
    const setFace = (f) => { for (const k of kits) faceFrame(k, f.a, f.c, f.inside); };
    const gAt = (f, u, d = 1.2) => ground(f.p[0] + (f.q[0] - f.p[0]) * u / f.L + f.n[0] * d, f.p[1] + (f.q[1] - f.p[1]) * u / f.L + f.n[1] * d);
    // one column of windows: ground floor, two upper storeys with zig-zag spandrels; basement lights where the lawn drops
    const column = (cu, w2, top3, gl) => {
      win(() => det.card(cu - w2, cu + w2, FLs + 1.0, FLs + 4.3, 0.03, FA.abase));
      win(() => det.card(cu - w2, cu + w2, FLs + 4.3, FLs + 8.3, 0.03, FA.abay));
      win(() => det.card(cu - w2, cu + w2, FLs + 8.3, top3, 0.03, FA.abay));
      if (gl < FLs - 1.4) win(() => det.card(cu - w2, cu + w2, gl + 0.5, FLs + 0.4, 0.03, FA.awin));
    };

    for (const f of faces) {
      setFace(f);
      const L = f.L, top = H[f.name];
      const gmin = Math.min(gAt(f, 0, 0.2), gAt(f, L, 0.2), gAt(f, L / 2, 0.2)) - 0.5, y0 = Math.max(yB, gmin);
      // passages through the building: Grant Lane (breezeway range) and Spokane Lane (NW pavilion, east and west faces)
      let hole = null;
      if (f.name === 'BZ') { const g0 = Math.min(gAt(f, 9), FLs) - 0.1; hole = { u0: 5.8, u1: 12.2, g0, y1: FLs + 6.2, dep: -2.4 }; }
      if (f.name === 'NW' && Math.abs(f.n[0]) > 0.7) {
        const lane = f.n[0] < 0 ? [171.4, 13.7] : [179.3, 15.2];
        const cu = Math.max(2.6, Math.min(L - 2.6, (lane[0] - f.p[0]) * (f.q[0] - f.p[0]) / L + (lane[1] - f.p[1]) * (f.q[1] - f.p[1]) / L)), g0 = gAt(f, cu, 0.5) - 0.1;
        hole = { u0: cu - 1.9, u1: cu + 1.9, g0, y1: g0 + 4.6, dep: -2.0 };
      }
      // a box along the wall, split around the passage opening
      const wb = (k, u0, u1, v0, v1, w0, w1, opt) => {
        if (!hole || v0 >= hole.y1 || u1 <= hole.u0 || u0 >= hole.u1) return k.box(u0, u1, v0, v1, w0, w1, opt);
        if (u0 < hole.u0) k.box(u0, hole.u0, v0, v1, w0, w1, opt);
        if (u1 > hole.u1) k.box(hole.u1, u1, v0, v1, w0, w1, opt);
        if (v1 > hole.y1) k.box(Math.max(u0, hole.u0), Math.min(u1, hole.u1), hole.y1, v1, w0, w1, opt);
      };
      if (hole) {
        const { u0, u1, g0, y1, dep } = hole;
        det.card(u0, u1, g0, y1, dep, FA.adark);
        brick.color(BRICK_D); brick.box(u0 - 0.02, u0, g0, y1, dep, 0.0, { skip: 'lkft' }); brick.box(u1, u1 + 0.02, g0, y1, dep, 0.0, { skip: 'rkft' });
        oq(brick, [u0, y1, dep], [u1, y1, dep], [u1, y1, 0], [u0, y1, 0], [0, -1, 0]);
        stone.color(0x8e8a82); oq(stone, [u0, g0 + 0.02, dep], [u1, g0 + 0.02, dep], [u1, g0 + 0.02, 0], [u0, g0 + 0.02, 0], [0, 1, 0]);
        stone.color(CAST); stone.box(u0 - 0.4, u1 + 0.4, y1, y1 + 0.55, 0, 0.2);
      }
      // brick wall, cast-stone base course (water table) and string / coping courses
      brick.color(BRICK); wb(brick, 0, L, y0, top, -0.4, 0, { skip: 'k' });
      // stepped cast-stone base course following the ground (~0.9 m above it), in ~5 m runs
      { const n = Math.max(1, Math.round(L / 5)); for (let i = 0; i < n; i++) { const a0 = L * i / n, a1 = L * (i + 1) / n, gt = Math.max(gAt(f, a0, 0.3), gAt(f, a1, 0.3), gAt(f, (a0 + a1) / 2, 0.3)) + 0.85;
        stone.color(CAST_D); wb(stone, a0 - 0.02, a1 + 0.02, y0, gt, -0.4, 0.1, { skip: 'k' }); stone.color(CAST); wb(stone, a0 - 0.05, a1 + 0.05, gt, gt + 0.18, -0.4, 0.16, { skip: 'k' }); } }
      if (f.name === 'SB') {
        // ---- south block: bays between pinnacled piers, parapet with cast-stone coping
        const nb = L > 35 && Math.abs(f.n[0] * U[0] + f.n[1] * U[1]) > 0.7 ? 4 : Math.max(1, Math.round(L / 5.6)); // south face: 4 wide bays
        const cols = nb === 4 ? 3 : 2, bw = L / nb, PW = 1.0;
        stone.color(CAST); stone.box(-0.1, L + 0.1, top - 0.25, top + 0.05, -0.55, 0.14);
        brick.color(BRICK_D); brick.box(0, L, FLs + 12.3, FLs + 12.55, 0, 0.08, { skip: 'k' }); // brick band under the parapet
        for (let i = 0; i <= nb; i++) {
          const pu = Math.min(L - PW / 2, Math.max(PW / 2, i * bw)), corner = i === 0 || i === nb;
          brick.color(BRICK); brick.box(pu - PW / 2, pu + PW / 2, y0, top + 0.5, 0, 0.45, { skip: 'k' });
          stone.color(CAST);
          stone.box(pu - PW / 2 - 0.05, pu + PW / 2 + 0.05, y0, Math.max(gAt(f, pu - PW / 2, 0.3), gAt(f, pu + PW / 2, 0.3)) + 1.0, 0, 0.55, { skip: 'k' });
          stone.box(pu - PW / 2 - 0.06, pu + PW / 2 + 0.06, top + 0.5, top + 0.72, -0.05, 0.55);
          if (corner) { for (const s of [-0.28, 0.28]) pin(stone, pu + s, 0.25, 0.17, top + 0.72, top + 1.15, top + 2.4); }
          else pin(stone, pu, 0.22, 0.22, top + 0.72, top + 1.2, top + 2.6);
        }
        for (let i = 0; i < nb; i++) {
          const u0 = i * bw + PW / 2 + 0.35, u1 = (i + 1) * bw - PW / 2 - 0.35, cw = (u1 - u0) / cols;
          for (let j = 0; j < cols; j++) { const cu = u0 + cw * (j + 0.5); column(cu, cw / 2 - 0.08, FLs + 12.2, gAt(f, cu)); }
          stone.color(CAST); stone.box(u0 - 0.05, u1 + 0.05, FLs + 0.82, FLs + 1.0, 0, 0.16); // sill course of the window wall
        }
      } else if (f.name === 'BZ') {
        // ---- breezeway range: gable with an oculus; the Grant Lane passage below
        const wm = L / 2, ridge = 18.8;
        brick.color(BRICK); ot(brick, [0, top, 0], [L, top, 0], [wm, ridge, 0], [0, 0, 1]);
        stone.color(CAST);
        for (const [x0, sx] of [[0, 1], [L, -1]]) {
          cq(stone, [x0 - sx * 0.25, top - 0.1, 0.14], [wm, ridge + 0.35, 0.14], [wm, ridge + 0.35, -0.6], [x0 - sx * 0.25, top - 0.1, -0.6], [-sx * 0.9, 0.5, 0]);
          oq(stone, [x0 - sx * 0.25, top - 0.4, 0.14], [wm, ridge + 0.05, 0.14], [wm, ridge + 0.35, 0.14], [x0 - sx * 0.25, top - 0.1, 0.14], [0, 0, 1]);
          pin(stone, x0 + sx * 0.3, 0.0, 0.28, top - 0.2, top + 0.9, top + 2.3);
        }
        pin(stone, wm, -0.1, 0.22, ridge + 0.2, ridge + 0.6, ridge + 1.6);
        win(() => det.card(wm - 1.6, wm + 1.6, 13.4, 16.6, 0.04, FA.aocul));
        // brick piers on cast-stone bases either side of the passage (breezeway photo)
        const pu0 = hole.u0, pu1 = hole.u1, g0 = hole.g0;
        for (const s of [pu0 - 0.6, pu1 + 0.6]) { brick.color(BRICK); brick.box(s - 0.6, s + 0.6, g0, FLs + 9.5, 0, 0.5, { skip: 'k' }); stone.color(CAST); stone.box(s - 0.66, s + 0.66, g0, FLs + 1.6, 0, 0.58, { skip: 'k' }); stone.frustum(s, 0.25, 0.6, 0.25, 0.6, 0.05, FLs + 9.5, FLs + 10.1); }
        // glazed bridge over the passage (two storeys of windows) and narrow windows either side
        for (const [v0, v1] of [[FLs + 7.0, FLs + 10.4], [FLs + 10.4, FLs + 13.2]]) for (let j = 0; j < 4; j++) { const cu = pu0 + 0.2 + (pu1 - pu0 - 0.4) * (j + 0.5) / 4; win(() => det.card(cu - 0.72, cu + 0.72, v0, Math.min(v1, top - 0.5), 0.03, FA.abay)); }
      } else if (f.name === 'TP') {
        // ---- NE pavilion: cross gables, kneeler pinnacles, slot window, balcony window under the gable
        const wm = L / 2, ridge = 19.6;
        brick.color(BRICK); ot(brick, [0, top, 0], [L, top, 0], [wm, ridge, 0], [0, 0, 1]);
        stone.color(CAST);
        for (const [x0, sx] of [[0, 1], [L, -1]]) {
          cq(stone, [x0 - sx * 0.2, top - 0.1, 0.14], [wm, ridge + 0.35, 0.14], [wm, ridge + 0.35, -0.6], [x0 - sx * 0.2, top - 0.1, -0.6], [-sx * 0.9, 0.5, 0]);
          oq(stone, [x0 - sx * 0.2, top - 0.4, 0.14], [wm, ridge + 0.05, 0.14], [wm, ridge + 0.35, 0.14], [x0 - sx * 0.2, top - 0.1, 0.14], [0, 0, 1]);
          pin(stone, x0 + sx * 0.3, 0.0, 0.3, top - 0.3, top + 0.9, top + 2.4);
        }
        stone.box(-0.1, L + 0.1, FLs + 11.2, FLs + 11.45, 0, 0.14);  // string course at the balcony level
        const east = f.n[0] > 0.7;
        if (east) {
          win(() => det.card(wm - 1.3, wm + 1.3, FLs + 12.4, FLs + 15.0, 0.06, FA.abalc));
          stone.box(wm - 1.5, wm + 1.5, FLs + 12.0, FLs + 12.4, 0, 0.6);
        }
        if (east || f.n[1] < -0.7) win(() => det.card(wm - 0.32, wm + 0.32, FLs + 1.4, FLs + 10.8, 0.04, FA.aslot));
      } else if (f.name === 'NM' || f.name === 'NW') {
        // ---- north mass / NW pavilion (inferred): bays of paired windows between piers; the pavilion has the
        //      Spokane Lane passage on its east and west faces
        stone.color(CAST); stone.box(-0.1, L + 0.1, top - 0.3, top, 0, 0.3);
        if (hole) {
          const cu = (hole.u0 + hole.u1) / 2;
          win(() => det.card(cu - 0.32, cu + 0.32, hole.y1 + 1.2, top - 1.0, 0.04, FA.aslot));
        } else if (L > 6) {
          const nb = Math.max(1, Math.round(L / 6.6)), bw = L / nb, PW = 0.9;
          for (let i = 0; i <= nb; i++) {
            const pu = Math.min(L - PW / 2, Math.max(PW / 2, i * bw));
            brick.color(BRICK); brick.box(pu - PW / 2, pu + PW / 2, y0, top - 0.3, 0, 0.4, { skip: 'k' });
            stone.color(CAST); pin(stone, pu, 0.2, 0.2, top - 0.3, top + 0.3, top + 1.6);
          }
          for (let i = 0; i < nb; i++) {
            const u0 = i * bw + PW / 2 + 0.35, u1 = (i + 1) * bw - PW / 2 - 0.35, cw = (u1 - u0) / 2;
            for (let j = 0; j < 2; j++) { const cu = u0 + cw * (j + 0.5); column(cu, cw / 2 - 0.08, top - 0.6, gAt(f, cu)); }
          }
        }
      }
    }

    // ---------------------------------------------------------------- roofs
    // flat roof over the whole outline at the low eave (under everything; seen only from above), south block deck
    roof.frame(0, 0, 0, 1, 0);
    roof.uvs = 1 / 3; roof.color(0x6e6c67); capRing(THREE, roof, ring, 12.4);
    roof.color(0x75736d); capRing(THREE, roof, PIECES.SB, H.SB - 0.45); roof.uvs = 1 / 1.3;
    // big north roof: steep slate mansard from the eaves up to the lidar level (17.8) over a simplified outline
    const mansard = (poly, y0, y1, d) => {
      roof.frame(0, 0, 0, 1, 0);
      let A = 0; for (let i = 0; i < poly.length; i++) { const [x0, z0] = poly[i], [x1, z1] = poly[(i + 1) % poly.length]; A += x0 * z1 - x1 * z0; }
      const sg = A > 0 ? 1 : -1, n = poly.length, nrm = [];
      for (let i = 0; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]); nrm.push([sg * -(q[1] - p[1]) / L, sg * (q[0] - p[0]) / L]); } // inward normals
      const ins = poly.map((p, i) => { const a = nrm[(i - 1 + n) % n], c = nrm[i], k = d / (1 + a[0] * c[0] + a[1] * c[1]); return [p[0] + (a[0] + c[0]) * k, p[1] + (a[1] + c[1]) * k]; });
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, o0 = poly[i], o1 = poly[j], i0 = ins[i], i1 = ins[j], up = [-nrm[i][0], 1, -nrm[i][1]];
        roof.color(SLATE); oq(roof, [o0[0], y0, o0[1]], [o1[0], y0, o1[1]], [i1[0], y1, i1[1]], [i0[0], y1, i0[1]], up);
        roof.color(LEAD); oq(roof, [i0[0], y1 + 0.12, i0[1]], [i1[0], y1 + 0.12, i1[1]], [i1[0], y1 - 0.08, i1[1]], [i0[0], y1 - 0.08, i0[1]], [-nrm[i][0], 0, -nrm[i][1]]);
      }
      roof.color(0x5c615f); capRing(THREE, roof, ins, y1 + 0.02);
      return ins;
    };
    const NMroof = [NWa, NWd, TPnw, [TPsw[0] - 1.2, TPsw[1] + 0.8], Wb];
    const ins = mansard(NMroof, H.NM - 0.05, 17.8, 4.6);
    // chimney on the big roof (photo: brick stack with a cast-stone cap rising behind the oculus gable)
    { const c = [ins[3][0] * 0.55 + ins[4][0] * 0.45, ins[3][1] * 0.55 + ins[4][1] * 0.45]; brick.frame(c[0], 0, c[1], U[0], U[1]); brick.color(BRICK); brick.box(-0.7, 0.7, 16.5, 19.6, -0.5, 0.5); stone.frame(c[0], 0, c[1], U[0], U[1]); stone.color(CAST); stone.box(-0.8, 0.8, 19.6, 19.85, -0.6, 0.6); }
    // breezeway range: gable roof running across the building (east and west oculus gables)
    for (const k of [roof, brick]) k.frame(O[0], 0, O[1], V[0], V[1]); // u along v (east -> west), w = -U (toward the north)
    roof.color(SLATE); roof.gable(0.3, WIDTH - 0.3, -SPLIT + 0.2, -0.2, H.BZ - 0.05, 18.8 - H.BZ + 0.05, 0.25);
    roof.color(LEAD); roof.box(0.3, WIDTH - 0.3, 18.75, 18.95, -SPLIT / 2 - 0.12, -SPLIT / 2 + 0.12);
    // NE pavilion: two crossing gables (ridges 19.6)
    {
      const ax = [TPne[0] - TPnw[0], TPne[1] - TPnw[1]], aL = Math.hypot(...ax), dep = Math.hypot(TPsw[0] - TPnw[0], TPsw[1] - TPnw[1]);
      roof.frame(TPnw[0], 0, TPnw[1], ax[0], ax[1]); // u east along the north face, w toward the south (into the pavilion)
      const ridge = 19.6, top = H.TP;
      roof.color(SLATE); roof.gable(-0.2, aL + 0.25, -0.25, dep + 0.25, top - 0.05, ridge - top + 0.05, 0);
      // cross gable: ridge across the pavilion (north-south): u south from the middle of the north face, w west
      roof.frame(TPnw[0] + ax[0] / 2, 0, TPnw[1] + ax[1] / 2, -ax[1], ax[0]);
      roof.gable(-0.25, dep + 0.25, -aL / 2 - 0.25, aL / 2 + 0.25, top - 0.05, ridge - top + 0.05, 0);
      roof.color(LEAD); roof.box(-0.25, dep + 0.25, ridge - 0.05, ridge + 0.15, -0.12, 0.12);
    }
    // NW pavilion: slate hip
    {
      const ax = [NWc[0] - NWb[0], NWc[1] - NWb[1]], aL = Math.hypot(...ax), dep = Math.hypot(NWa[0] - NWb[0], NWa[1] - NWb[1]);
      roof.frame(NWb[0], 0, NWb[1], ax[0], ax[1]);
      roof.color(SLATE); roof.hip(-0.3, aL + 0.3, -0.3, dep + 0.3, H.NW - 0.05, 4.4);
    }

    // contact AO along the base
    if (ctx.ao) ctx.ao.addRing(ring, { w: 1.2, s: 0.75 });

    // ---------------------------------------------------------------- meshes (4 draw calls)
    const brickMat = makeLit({ map: brickTex(THREE), vcol: true, gradient: { bottom: 0xe0d8d0, top: 0xffffff, y: [yB, yB + 14] } });
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true });
    const detMat = makeLit({ map: facadeAtlas(THREE), vcol: true, alphaTest: 0.5, side: THREE.DoubleSide, emit: true });
    const meshes = [new THREE.Mesh(brick.geo(), brickMat), new THREE.Mesh(stone.geo(), stoneMat), new THREE.Mesh(roof.geo(), roofMat), new THREE.Mesh(em.geo(), detMat)];
    meshes.forEach((m) => { m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); });
    const tris = brick.count() + stone.count() + roof.count() + det.count();
    if (location.search.includes('debug')) console.log('allen library tris', tris);
    return { tris, calls: 4 };
  },
};
