// George Washington statue (Lorado Taft, bronze), just west of Red Square on George Washington Lane.
// Dedicated on Flag Day, June 14, 1909, during the Alaska-Yukon-Pacific Exposition; its 24 ft (7.3 m) cast-stone
// pedestal, designed by Taft in 1908, was built by the WPA and installed in 1938. The figure faces west, toward the
// Olympic Mountains. Position: OSM node 2672133045. Shape from Commons "Category:George Washington statue, University of
// Washington" ("Univ of Wash - George Washington statue 01/02"): a low two-step base, a broad lower block with a carved
// emblem, a narrower upper shaft with corner piers and a moulded cap, and a cloaked standing figure.

const LAT = 47.6560625, LON = -122.3111513;
const STONE = 0xc9c1ae, STONE2 = 0xb6ae9b, STONE3 = 0xa39b88, BRONZE = 0x403d31, BRONZE2 = 0x4c5040, PLAQUE = 0x8a7a55;

export default {
  name: 'George Washington statue',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, ground, proj, spatial, ao } = ctx;
    const [cx, cz] = proj(LAT, LON);
    const gy = ground(cx, cz);
    const pos = [], col = [];
    const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
    // local frame: +u faces west (the statue's front), +v to its left; world = centre + u*W + v*S
    const W = [-1, 0], S = [0, 1];
    const P = (u, y, v) => [cx + u * W[0] + v * S[0], gy + y, cz + u * W[1] + v * S[1]];
    const quad = (a, b, c, d, k) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); col.push(...k); } };
    // tapered block: bottom half-sizes (a0 along u, b0 along v) to top half-sizes (a1, b1), optional offset (ou, ov)
    const frustum = (a0, b0, a1, b1, y0, y1, hex, ou = 0, ov = 0, top = true) => {
      const k = C(hex), kt = C(hex).map((x) => x * 1.06);
      const B = [[-a0, -b0], [a0, -b0], [a0, b0], [-a0, b0]].map(([u, v]) => P(u + ou, y0, v + ov));
      const T = [[-a1, -b1], [a1, -b1], [a1, b1], [-a1, b1]].map(([u, v]) => P(u + ou, y1, v + ov));
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(B[i], B[j], T[j], T[i], k); }
      if (top) quad(T[0], T[3], T[2], T[1], kt);
    };
    const box = (a, b, y0, y1, hex, ou = 0, ov = 0) => frustum(a, b, a, b, y0, y1, hex, ou, ov);

    // ---------- pedestal (cast stone, 7.3 m)
    box(1.85, 1.85, -0.6, 0.22, STONE3);           // lower step (sunk into the slope)
    box(1.5, 1.5, 0.22, 0.44, STONE2);             // upper step
    frustum(1.36, 1.36, 1.26, 1.26, 0.44, 0.72, STONE2); // base moulding
    box(1.24, 1.24, 0.72, 3.45, STONE);            // lower block
    box(0.46, 0.2, 1.55, 1.95, PLAQUE, 1.25, 0);   // carved emblem on the west face
    frustum(1.28, 1.28, 1.12, 1.12, 3.45, 3.62, STONE2); // setback
    box(0.92, 0.92, 3.62, 6.85, STONE);            // upper shaft
    for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(0.2, 0.2, 3.62, 6.85, STONE2, su * 0.86, sv * 0.86); // corner piers
    frustum(1.0, 1.0, 1.12, 1.12, 6.85, 7.05, STONE2); // cap moulding
    box(1.12, 1.12, 7.05, 7.3, STONE);             // cap

    // ---------- bronze figure (~2.9 m), cloak sweeping to the plinth, facing west
    const y = 7.3;
    box(0.5, 0.45, y, y + 0.16, BRONZE);                         // bronze plinth
    frustum(0.42, 0.44, 0.3, 0.33, y + 0.16, y + 1.35, BRONZE);  // cloak skirt over the legs
    frustum(0.3, 0.33, 0.27, 0.36, y + 1.35, y + 2.15, BRONZE2); // coat and chest
    frustum(0.27, 0.4, 0.22, 0.34, y + 2.15, y + 2.32, BRONZE);  // shoulders under the cloak
    box(0.14, 0.18, y + 0.9, y + 2.05, BRONZE, -0.24, 0);        // cloak falling behind
    box(0.09, 0.09, y + 2.32, y + 2.44, BRONZE2);                // neck
    frustum(0.15, 0.13, 0.14, 0.12, y + 2.44, y + 2.8, BRONZE2, 0.02, 0); // head
    box(0.05, 0.05, y + 2.42, y + 2.6, BRONZE, -0.16, 0);        // queue (tied hair)
    box(0.11, 0.09, y + 1.55, y + 1.8, BRONZE, 0.3, 0.12);       // right hand at the chest, holding the cloak
    box(0.08, 0.08, y + 1.55, y + 2.2, BRONZE2, 0.2, 0.31);      // right arm
    box(0.08, 0.09, y + 1.05, y + 2.15, BRONZE2, 0.05, -0.36);   // left arm at the side
    box(0.025, 0.025, y + 0.2, y + 1.15, BRONZE, 0.12, -0.42);   // sword along the left leg

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, makeLit({ vcol: true })); m.name = 'washington'; group.add(m);

    spatial.addCircle(cx, cz, 1.95, gy + 7.3);
    ao?.addBox(cx, cz, 3.7, 3.7, 0.6, { w: 1.3, s: 0.9 });
    return { tris: pos.length / 9 };
  },
};
