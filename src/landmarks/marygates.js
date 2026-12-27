// Mary Gates Hall: built 1928 as Physics Hall (Collegiate Gothic, tapestry brick with cast-stone trim), renovated
// and renamed in 2000, when the old light court was roofed over as a glazed atrium. OSM: w1491155057 is the outline
// (tagged with parts) and w1491155061 its one building:part; both are named "Mary Gates Hall", address
// 1851 NE Grant Lane, and the part is the outline minus the SW tower projection, so both are this building.
// Photos used (labs/ref/marygates): Commons "Mary Gates Hall, April 2008.jpg" (the SW front from the NW: gable end
// over a three-arch arcade at the NW corner, crenellated range, a big cross gable, the tower at the right),
// "Seattle - April 13, 2024 - 17.jpg" (SW range: four storeys of stone-framed casements, a crenellated brick parapet
// with stone caps, small gabled wall dormers, tall traceried bays, steep grey slate roof, tower with rooftop pipes),
// "Seattle - April 13, 2024 - 16.jpg" (SW tower: diaper-brick gable end beside a crenellated tower with an octagonal
// corner turret, big pointed cast-stone entrance arch, oriel above it, three-light window, tracery band),
// "UDub Fountain Mary Gates Hall.jpg" and "MK03255 University of Washington.jpg" (from Drumheller Fountain: the SE
// block with flat crenellated parapets and brick pilasters, the tower above the roofs behind),
// "Mary Gates Hall at the UW in 2006.jpg" (atrium: glazed roof on arched steel trusses over the old light court).
// Inferred: the NE and NW facades (no photo; given the same window rhythm), the wall gables over the NW front's two
// shallow bays and its entrance (address on Grant Lane), the extent of each slate roof vs flat roof, the atrium roof's
// exact plan (taken as the courtyard between the ranges), pilaster spacing on the SE block, eave height (lidar h).
import { Kit, ashlarTex, slateTex } from './suzzallo.js';
import { edgeFrame, wallQ, edgeGround, bays, GlassKit, cardNW, splitRing, tapestryTex, hubAtlas, WR } from './hub.js';

const ID = 'w1491155057', PART = 'w1491155061';
const BRICK = 0x9a7462, BRICK2 = 0x8f6a58, STONE = 0xd9c9b2, SLATE = 0x6e7873, DARK = 0x2a2a2c;
// local plan frame: a runs along the long axis toward the fountain (SSE), b runs WSW; origin = NW corner
const O = [98.3, 108.3], TH = 64.6 * Math.PI / 180, CS = Math.cos(TH), SN = Math.sin(TH);
const toW = (a, b) => [O[0] + a * CS - b * SN, O[1] + a * SN + b * CS];
const toL = (x, z) => { const dx = x - O[0], dz = z - O[1]; return [dx * CS + dz * SN, -dx * SN + dz * CS]; };
const EAVE = 15.0, TOWER = 21.5;

export default {
  name: 'Mary Gates Hall',
  replaces: [ID, PART],
  build(ctx) {
    const { THREE, group, makeLit, building, ground } = ctx;
    const b = building(ID); if (!b) throw new Error('Mary Gates footprint missing');
    const P = b.y, E = P + EAVE;
    const ring = b.ring.map((p) => [p[0], p[1]]);
    // split the long SW edge where the big cross gable starts, and the NE edge where the SE block begins
    splitRing(ring, toW(47, -1.6)); splitRing(ring, toW(66.7, -52.2));
    const brick = Kit(THREE), diaper = Kit(THREE), stone = Kit(THREE), roof = Kit(THREE), plain = Kit(THREE), det = Kit(THREE), glass = GlassKit(THREE);
    brick.uvs = diaper.uvs = 1 / 2.4; stone.uvs = 1 / 2.0; roof.uvs = 1 / 1.6;
    const rnd = (() => { let s = 7654321; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; })();
    const lit = () => (rnd() < 0.6 ? 0.14 + rnd() * 0.26 : 0.02);
    const L = (k) => k.frame(O[0], 0, O[1], CS, SN); // set a kit to the plan frame (u = a, w = b)
    const zoneOf = (x, z) => {
      const [a, bb] = toL(x, z);
      if (bb > -1.7 && a > 59.5 && a < 69.5 && !(a > 66 && bb < -2.9)) return 'tower';
      if (bb > -2 && a < 19.8) return 'gableNW';
      if (bb > -2 && a > 46.9 && a < 60) return 'gableX';
      if (a > 66) return 'se';
      return 'range';
    };
    const rows = [[3.0, 5.0], [6.3, 8.6], [9.7, 12.0], [13.0, 14.4]];
    // one window: stone surround card + leaded glass (2 or 3 lights)
    const win = (k3, u, s0, s1, w3) => {
      const hw = w3 ? 1.15 : 0.8;
      det.card(u - hw - 0.18, u + hw + 0.18, s0 - 0.25, s1 + 0.22, 0.05, WR.stone);
      glass.lit(lit(), () => glass.card(u - hw, u + hw, s0, s1, 0.07, w3 ? WR.lead3 : WR.lead));
    };
    const band = (k, Lx, v0, v1, d, e = d) => k.box(-e, Lx + e, v0, v1, -0.02, d, { skip: 'k' });
    // crenellated parapet on the current frame along 0..Lx, wall top y
    const crenel = (Lx, y) => {
      brick.color(BRICK); brick.box(0, Lx, y - 0.05, y + 0.55, -0.3, 0.02, { skip: 'k' });
      stone.color(STONE); stone.box(-0.06, Lx + 0.06, y + 0.55, y + 0.68, -0.34, 0.08);
      const n = Math.max(1, Math.round(Lx / 1.3)), sp = Lx / n;
      for (let i = 0; i < n; i++) { const c = sp * (i + 0.5); brick.color(BRICK2); brick.box(c - sp * 0.27, c + sp * 0.27, y + 0.68, y + 1.25, -0.3, 0.02); stone.color(STONE); stone.box(c - sp * 0.3, c + sp * 0.3, y + 1.25, y + 1.38, -0.34, 0.08); }
    };
    // gable triangle on the current frame over 0..Lx (wall plane w = 0), with stone coping
    const gableTri = (k, u0, u1, y, rise) => {
      const s = k.uvs, um = (u0 + u1) / 2;
      k.tri([u0, y, 0], [u1, y, 0], [um, y + rise, 0], [u0 * s, y * s], [u1 * s, y * s], [um * s, (y + rise) * s]);
      stone.color(STONE);
      stone.quad([u0 - 0.2, y - 0.1, 0.1], [um, y + rise, 0.1], [um, y + rise + 0.45, 0.1], [u0 - 0.2, y + 0.35, 0.1]);
      stone.quad([um, y + rise, 0.1], [u1 + 0.2, y - 0.1, 0.1], [u1 + 0.2, y + 0.35, 0.1], [um, y + rise + 0.45, 0.1]);
      stone.box(um - 0.25, um + 0.25, y + rise + 0.2, y + rise + 1.3, -0.1, 0.3); // finial
    };

    // ---------------- outline walls with their dressing
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.25) continue;
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], zone = zoneOf(...m);
      const top = zone === 'tower' ? P + TOWER : E;
      const gmin = edgeGround(ground, p, q), y0 = gmin - 0.6;
      const isGable = zone === 'gableNW' || zone === 'gableX';
      const k = isGable ? diaper : brick;
      const ef = edgeFrame(k, ring, p, q, 0);
      for (const kk of [det, glass, stone, brick, plain]) edgeFrame(kk, ring, p, q, 0);
      k.color(i % 3 ? BRICK : BRICK2); wallQ(k, 0, ef.L, y0, top, 0, i * 6.1);
      const g = (u) => { const w = ef.at(u); return ground(w[0], w[1]); };
      // base course, belt course over the ground floor, sill course under the top floor
      stone.color(STONE);
      band(stone, ef.L, gmin - 0.3, gmin + 0.7, 0.1);
      band(stone, ef.L, P + 5.6, P + 5.85, 0.1);
      band(stone, ef.L, P + 12.5, P + 12.7, 0.08);
      // parapet / gable
      const [a0] = toL(...ef.at(0)), [a1] = toL(...ef.at(ef.L));
      if (isGable) {
        if (ef.L > 6) { k.color(BRICK); gableTri(k, 0, ef.L, top, zone === 'gableX' ? 5.6 : 6.6); }
        else crenel(ef.L, top);
      } else crenel(ef.L, top);
      if (ef.L < 2.4) continue;
      // windows
      if (zone === 'tower') {
        if (ef.L > 7) { // the front: entrance arch, oriel, three-light window, tracery band
          const um = ef.L / 2, gd = g(um);
          stone.color(STONE); stone.box(um - 2.6, um + 2.6, gd - 0.5, gd + 6.6, -0.02, 0.25);
          det.card(um - 2.3, um + 2.3, gd, gd + 6.2, 0.28, WR.gdoor);
          stone.box(um - 1.9, um + 1.9, gd + 7.4, gd + 10.4, 0, 0.8); stone.quad([um - 1.5, gd + 6.7, 0], [um + 1.5, gd + 6.7, 0], [um + 1.9, gd + 7.4, 0.8], [um - 1.9, gd + 7.4, 0.8]);
          stone.box(um - 2.0, um + 2.0, gd + 10.4, gd + 10.9, -0.02, 0.9);
          glass.lit(lit(), () => { glass.card(um - 1.6, um + 1.6, gd + 7.8, gd + 10.0, 0.83, WR.lead3); });
          win(true, um, gd + 11.6, gd + 14.4, true); win(true, um, gd + 15.6, gd + 18.4, true);
          det.card(um - 2.4, um + 2.4, P + TOWER - 1.6, P + TOWER - 0.6, 0.06, WR.trace);
        } else for (const u of bays(ef.L, 3.4, 0.6)) for (const [s0, s1] of [[P + 9.7, P + 12.0], [P + 14.6, P + 16.6], [P + 17.6, P + 19.6]]) win(false, u, s0, s1, false);
        continue;
      }
      if (zone === 'gableNW' && ef.L > 15) {
        // three-arch arcade (Tudor arches, dark) at the foot of the NW gable end; two big windows per floor above
        const gA = Math.min(g(3), g(ef.L - 3));
        for (const u of [ef.L / 2 - 4.4, ef.L / 2, ef.L / 2 + 4.4]) det.card(u - 1.9, u + 1.9, gA - 0.2, gA + 4.6, 0.06, WR.rarch);
        for (const u of [ef.L / 2 - 4.4, ef.L / 2 + 4.4]) for (const [s0, s1] of rows.slice(1)) win(true, u, P + s0, P + s1, true);
        win(false, ef.L / 2, E + 1.8, E + 3.6, false);
        continue;
      }
      if (zone === 'gableX') {
        for (const u of [ef.L * 0.3, ef.L * 0.7]) for (const [s0, s1] of rows) { if (s0 + P < g(u) + 0.5) continue; win(true, u, P + s0, P + s1, true); }
        if (ef.L > 6) win(true, ef.L / 2, E + 1.4, E + 3.4, true);
        continue;
      }
      const se = zone === 'se';
      const bs = bays(ef.L, 3.5, 0.9);
      bs.forEach((u, j) => {
        const tall = zone === 'range' && j % 4 === 2 && ef.L > 20; // traceried two-storey bays (photo 17)
        for (const [s0, s1] of rows) {
          if (P + s0 < g(u) + 0.5) continue;
          if (tall && s0 > 6 && s0 < 10) { win(true, u, P + 6.3, P + 12.0, true); det.card(u - 1.15, u + 1.15, P + 8.6, P + 9.6, 0.09, WR.trace); continue; }
          win(se || j % 2 === 0, u, P + s0, P + s1, se || j % 2 === 0);
        }
        // lower level where the ground falls away (south and east)
        if (g(u) < P + 0.4) win(true, u, Math.max(g(u) + 0.5, P - 1.8), P + 1.9, true);
        // SE block: brick pilasters between bays rising to pinnacles above the parapet (fountain photos)
        if (se && j < bs.length - 1) {
          const up = (u + bs[j + 1]) / 2; brick.color(BRICK2); brick.box(up - 0.35, up + 0.35, g(up) - 0.4, E + 1.4, -0.02, 0.4);
          stone.color(STONE); stone.frustum(up, 0.2, 0.42, 0.32, 0.0, 0.0, E + 1.4, E + 2.6); stone.box(up - 0.42, up + 0.42, E + 1.25, E + 1.45, -0.12, 0.52);
        }
      });
    }

    // ---------------- flat roof under everything (visible on the SE block), atrium floor level for the glass
    {
      plain.frame(0, 0, 0, 1, 0); plain.color(0x8a8b88);
      const tris = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [i0, i1, i2] of tris) {
        const A = [ring[i0][0], E - 0.05, ring[i0][1]], B = [ring[i1][0], E - 0.05, ring[i1][1]], C = [ring[i2][0], E - 0.05, ring[i2][1]];
        if ((B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]) < 0) plain.tri(A, B, C); else plain.tri(A, C, B);
      }
    }
    // ---------------- slate roofs: ranges around the atrium (ridges along each range), cross gables, wall dormers
    L(roof); L(brick); L(diaper); L(stone); L(det); L(glass); L(plain);
    roof.color(SLATE);
    const RS = 6.0, ye = E + 0.05;
    // NW range (a 0..19.6), ridge along b: gable ends on the SW front (arcade gable) and the NE front
    const gableB = (a0, a1, b0, b1, rise) => { // ridge along b (w), slopes face -u / +u
      const am = (a0 + a1) / 2, t = ye + rise;
      roof.quad([a0, ye, b0], [a0, ye, b1], [am, t, b1], [am, t, b0]);
      roof.quad([a1, ye, b0], [a1, ye, b1], [am, t, b1], [am, t, b0]);
    };
    gableB(-0.6, 20.2, -52.3, 0.3, 6.6);
    // its NE gable end (diaper brick), standing behind the NE front's parapet
    { const s = diaper.uvs, w = -52.3; diaper.color(BRICK); diaper.tri([20.2, ye - 0.1, w], [-0.6, ye - 0.1, w], [9.8, ye + 6.6, w], [20.2 * s, ye * s], [-0.6 * s, ye * s], [9.8 * s, (ye + 6.6) * s]); }
    // SW range: ridge along a, a 19.6 -> 66.7, b -14 -> -1.6
    roof.gable(19.6, 60, -14.5, -1.0, ye, RS, 0);
    roof.gable(60, 66.7, -14.5, -3.0, ye, RS * (11.5 / 13.5), 0);
    // NE range: ridge along a, b -52.2 -> -38.2
    roof.gable(19.6, 66.7, -52.8, -38.2, ye, RS, 0);
    // end walls of those ranges where they stop at the SE block's flat roof (a 66.7)
    brick.color(BRICK);
    for (const [w0, w1, r] of [[-14.5, -3.0, RS * (11.5 / 13.5)], [-52.8, -38.2, RS]]) { const s = brick.uvs, wm = (w0 + w1) / 2; brick.tri([66.7, ye, w1], [66.7, ye, w0], [66.7, ye + r, wm], [w1 * s, ye * s], [w0 * s, ye * s], [wm * s, (ye + r) * s]); }
    // big cross gable on the SW front (a 47 -> 60), ridge along b back to the SW ridge
    gableB(46.7, 60.3, -8, -1.2, 5.6);
    // two wall gables over the NW front's shallow bays (inferred), and their short roofs
    for (const [bc, hw] of [[-12.2, 1.95], [-46.25, 2.1]]) {
      const a0 = -2.95;
      diaper.color(BRICK);
      { const s = diaper.uvs; diaper.tri([a0, E - 0.2, bc - hw], [a0, E - 0.2, bc + hw], [a0, E + 4.2, bc], [(bc - hw) * s, (E - 0.2) * s], [(bc + hw) * s, (E - 0.2) * s], [bc * s, (E + 4.2) * s]); }
      roof.color(SLATE); roof.quad([a0 - 0.2, E - 0.2, bc + hw + 0.2], [6, E - 0.2, bc + hw + 0.2], [6, E + 4.2, bc], [a0 - 0.2, E + 4.2, bc]);
      roof.quad([6, E - 0.2, bc - hw - 0.2], [a0 - 0.2, E - 0.2, bc - hw - 0.2], [a0 - 0.2, E + 4.2, bc], [6, E + 4.2, bc]);
      det.cardNU(a0 - 0.05, bc - 1.1, bc + 1.1, E + 0.4, E + 2.6, WR.stone);
      glass.lit(lit(), () => glass.cardNU(a0 - 0.07, bc - 0.9, bc + 0.9, E + 0.55, E + 2.45, WR.lead));
    }
    // gabled wall dormers breaking the SW range's parapet (photo 17)
    for (const ac of [26.5, 33.5, 40.5]) {
      const w = 1.5, bf = -1.6;
      diaper.color(BRICK); diaper.box(ac - w, ac + w, E - 0.2, E + 2.4, bf - 3.2, bf - 0.02, { skip: 'k' });
      diaper.tri([ac - w, E + 2.4, bf], [ac + w, E + 2.4, bf], [ac, E + 3.8, bf], [0, 0], [1.2, 0], [0.6, 0.6]);
      roof.color(SLATE); roof.quad([ac - w - 0.2, E + 2.35, bf + 0.1], [ac, E + 3.85, bf + 0.1], [ac, E + 3.85, bf - 4.5], [ac - w - 0.2, E + 2.35, bf - 4.5]);
      roof.quad([ac, E + 3.85, bf + 0.1], [ac + w + 0.2, E + 2.35, bf + 0.1], [ac + w + 0.2, E + 2.35, bf - 4.5], [ac, E + 3.85, bf - 4.5]);
      det.card(ac - 1.0, ac + 1.0, E + 0.2, E + 2.3, bf + 0.03, WR.stone);
      glass.lit(lit(), () => glass.card(ac - 0.85, ac + 0.85, E + 0.35, E + 2.15, bf + 0.05, WR.lead));
    }
    // ---------------- the tower: back part above the roofs, battlements, octagonal corner turret, rooftop pipes
    {
      const t0 = 59.9, t1 = 66.7, tb = -3.3, top = P + TOWER;
      brick.color(BRICK); brick.box(t0, t1, E - 0.5, top, tb, -1.6, { skip: 'f' });
      // battlements on the tower's back (the front edges got them from the outline loop)
      // frame on the back face running a t1 -> t0, so +w points out (NE)
      { const [x, z] = toW(t1, tb); brick.frame(x, 0, z, -CS, -SN); stone.frame(x, 0, z, -CS, -SN); crenel(t1 - t0, top); L(brick); L(stone); }
      // turret at the tower's rear corner by the cross gable (photo 16)
      const tc = [60.9, -2.3];
      stone.color(STONE); brick.color(BRICK);
      brick.cyl(tc[0], tc[1], 1.45, 1.45, top - 2, top + 3.0, 8, false);
      stone.cyl(tc[0], tc[1], 1.6, 1.6, top + 3.0, top + 3.35, 8, false);
      for (let k = 0; k < 8; k++) { const an = (k + 0.5) * Math.PI / 4; const cu = tc[0] + Math.sin(an) * 1.35, cw = tc[1] + Math.cos(an) * 1.35; if (k % 2 === 0) stone.box(cu - 0.3, cu + 0.3, top + 3.35, top + 4.0, cw - 0.3, cw + 0.3); }
      for (let k = 0; k < 8; k += 2) { const an = k * Math.PI / 4; const ox = tc[0] + Math.sin(an) * 1.47, ow = tc[1] + Math.cos(an) * 1.47, tx = Math.cos(an), tw = -Math.sin(an);
        const Pp = (du, v) => [ox + tx * du, v, ow + tw * du]; det.quad(Pp(-0.35, top + 0.6), Pp(0.35, top + 0.6), Pp(0.35, top + 2.6), Pp(-0.35, top + 2.6), [[WR.louvre[0], WR.louvre[1]], [WR.louvre[2], WR.louvre[1]], [WR.louvre[2], WR.louvre[3]], [WR.louvre[0], WR.louvre[3]]]); }
      // rooftop vent pipes (visible in every photo of the tower)
      plain.color(0x6a6c6e);
      for (let k = 0; k < 6; k++) plain.cyl(62.2 + (k % 3) * 1.4, 2 + Math.floor(k / 3) * 2.6, 0.16, 0.16, top - 0.2, top + 1.6 + (k % 2) * 0.6, 6, true);
      // roof of the tower
      plain.color(0x7a7a78); plain.box(t0 + 0.3, 68, top - 0.3, top - 0.1, tb + 0.3, 8.6);
    }
    // ---------------- glazed atrium roof over the old light court (barrel on arched trusses)
    {
      const a0 = 19.9, a1 = 66.4, w0 = -38.2, w1 = -14.3, rise = 3.4, base = ye - 0.3, n = 6, seg = 7;
      const pt = (t) => [w0 + (w1 - w0) * t, base + rise * Math.sin(Math.PI * t)];
      for (let j = 0; j < seg; j++) {
        const ua = a0 + (a1 - a0) * j / seg, ub = a0 + (a1 - a0) * (j + 1) / seg;
        for (let i = 0; i < n; i++) {
          const [wa, ya] = pt(i / n), [wb, yb] = pt((i + 1) / n);
          glass.lit(0.2, () => glass.quad([ub, ya, wa], [ua, ya, wa], [ua, yb, wb], [ub, yb, wb], [[WR.clere[0], WR.clere[1]], [WR.clere[2], WR.clere[1]], [WR.clere[2], WR.clere[3]], [WR.clere[0], WR.clere[3]]]));
        }
        // dark steel arch rib at each bay line
        plain.color(DARK);
        for (let i = 0; i < n; i++) { const [wa, ya] = pt(i / n), [wb, yb] = pt((i + 1) / n); plain.quad([ua - 0.12, ya + 0.08, wa], [ua + 0.12, ya + 0.08, wa], [ua + 0.12, yb + 0.08, wb], [ua - 0.12, yb + 0.08, wb]); }
      }
    }
    // ---------------- NW (Grant Lane) entrance in the north bay (inferred): stone door surround at ground level
    {
      const a0 = -2.9, bc = -12.2, [x, z] = toW(a0 - 1.5, bc), gd = ground(x, z);
      stone.color(STONE); stone.box(a0 - 0.25, a0, gd - 0.4, gd + 4.0, bc - 1.9, bc + 1.9);
      det.cardNU(a0 - 0.28, bc - 1.6, bc + 1.6, gd, gd + 3.7, WR.gdoor);
    }

    const brickMat = makeLit({ map: tapestryTex(THREE), vcol: true, gradient: { bottom: 0xddd5cc, top: 0xffffff, y: [P - 4, P + 10] } });
    const diaperMat = makeLit({ map: tapestryTex(THREE, true), vcol: true, gradient: { bottom: 0xddd5cc, top: 0xffffff, y: [P - 4, P + 10] } });
    const stoneMat = makeLit({ map: ashlarTex(THREE), vcol: true });
    const roofMat = makeLit({ map: slateTex(THREE), vcol: true });
    const plainMat = makeLit({ vcol: true, side: THREE.DoubleSide });
    const atlas = hubAtlas(THREE);
    const detMat = makeLit({ map: atlas, vcol: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const glassMat = makeLit({ map: atlas, vcol: true, emit: true, side: THREE.DoubleSide });
    const parts = [[brick, brickMat], [diaper, diaperMat], [stone, stoneMat], [roof, roofMat], [plain, plainMat], [det, detMat], [glass, glassMat]];
    let tris = 0, calls = 0;
    for (const [k, mat] of parts) {
      if (!k.count()) continue;
      const m = new THREE.Mesh(k.geo(), mat); m.matrixAutoUpdate = false; m.updateMatrix();
      if (k === det || k === glass) m.userData.noCollide = true;
      group.add(m); tris += k.count(); calls++;
    }
    return { tris, calls };
  },
};
