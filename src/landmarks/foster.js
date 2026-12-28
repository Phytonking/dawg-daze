// Foster School of Business: PACCAR Hall's south entrance (glass pavilion in the notch between the two brick wings,
// wood-soffit canopy with a glass skylight edge, cantilevered glass box, wide steps, "PACCAR HALL" lettering).
// The brick wings themselves are the standard extrusion with the corrected NAMED style (orange-red brick, dark frames).
// Sources (viewed): Wikimedia Commons "Univ of Wash Paccar Hall 03" (south entrance, steps, canopy, glass box),
// "Univ of Wash Denny Hall & PACCAR Hall 01" (glass box + brick seen past Denny's turret), "Dempsey Hall" (brick,
// punched windows with sunshades); Mapillary image 1243083054008023 (2025-03, looking north into the notch: glass
// pavilion, dark steel frame, wood soffit, skylight). Inferred: pavilion height (3 floors), canopy depth, box size.
export default {
  name: 'Foster School of Business',
  replaces: [],
  build(ctx) {
    const { THREE, group, makeLit, building, mergeGeos, tex } = ctx;
    const paccar = building('w135677815');
    if (!paccar) return {};
    const pad = paccar.y, top = paccar.y + paccar.h;

    // --- glass texture: mullion grid over a teal-grey reflective gradient
    const gc = document.createElement('canvas'); gc.width = 128; gc.height = 128; const g = gc.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#9fb8c4'); gr.addColorStop(0.5, '#5f7f8e'); gr.addColorStop(1, '#3d5560');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(10 + i * 21, 0, 6, 128);
    g.fillStyle = '#2b2e33'; for (let k = 0; k <= 4; k++) { g.fillRect(k * 32 - 2, 0, 4, 128); g.fillRect(0, k * 32 - 2, 128, 4); }
    const glassTex = new THREE.CanvasTexture(gc); glassTex.colorSpace = THREE.NoColorSpace; glassTex.wrapS = glassTex.wrapT = THREE.RepeatWrapping;

    const geo = { glass: [], steel: [], wood: [], concrete: [] };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    // quad p0..p3 (CCW seen from outside); uv in metres / 4 for glass
    function quad(list, a, b, c, d) {
      const pos = [a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]);
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
      const w = a.distanceTo(b), h = a.distanceTo(d);
      const uv = [0, 0, w / 4, 0, w / 4, h / 4, 0, 0, w / 4, h / 4, 0, h / 4];
      const gq = new THREE.BufferGeometry();
      gq.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      gq.setAttribute('normal', new THREE.Float32BufferAttribute([n, n, n, n, n, n].flatMap((v) => [v.x, v.y, v.z]), 3));
      gq.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      list.push(gq);
    }
    // box from footprint corners (4 points in xz, CCW from above) between y0..y1
    function prism(list, pts, y0, y1, topList = list, botList = null) {
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        quad(list, V(q[0], y0, q[1]), V(p[0], y0, p[1]), V(p[0], y1, p[1]), V(q[0], y1, q[1]));
      }
      if (topList) { const t = pts.map((p) => V(p[0], y1, p[1])); for (let i = 1; i + 1 < t.length; i++) quad(topList, t[0], t[i + 1], t[i + 1], t[i]); }
      if (botList) { const b = pts.map((p) => V(p[0], y0, p[1])); for (let i = 1; i + 1 < b.length; i++) quad(botList, b[0], b[i], b[i + 1], b[i + 1]); }
    }
    const box = (list, cx, cz, ux, uz, hw, hd, y0, y1, topList, botList) => {
      // oriented box: centre, unit axis u (along width), half sizes
      const vx = -uz, vz = ux;
      const P = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [cx + ux * a + vx * b, cz + uz * a + vz * b]);
      // ensure CCW (positive area)
      let ar = 0; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; }
      if (ar < 0) P.reverse();
      prism(list, P, y0, y1, topList, botList);
    };

    // Notch geometry from the OSM footprint (entrance between the wings).
    const A = [76.2, -306], B = [87.9, -317.3], C = [104.2, -300.7];
    const ac = [C[0] - A[0], C[1] - A[1]], L = Math.hypot(ac[0], ac[1]); const ux = ac[0] / L, uz = ac[1] / L;
    const out = [uz, -ux]; // outward from the building (south-ish)
    const sgn = (out[1] > 0) ? 1 : -1; const ox = out[0] * sgn, oz = out[1] * sgn; // make it point south (+z)
    // 1. Glass pavilion filling the notch, three floors high, front pushed 1.5 m proud of the wing line.
    const F = (p, k) => [p[0] + ox * k, p[1] + oz * k];
    const pav = [A, F(A, 1.5), F(C, 1.5), C, B];
    { let ar = 0; for (let i = 0; i < pav.length; i++) { const p = pav[i], q = pav[(i + 1) % pav.length]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) pav.reverse(); }
    prism(geo.glass, pav, pad, pad + 13.2, geo.steel);
    // steel floor bands across the pavilion front
    for (const y of [pad + 4.4, pad + 8.8, pad + 13.2]) {
      const a = F(A, 1.55), c = F(C, 1.55);
      quad(geo.steel, V(a[0], y - 0.45, a[1]), V(c[0], y - 0.45, c[1]), V(c[0], y, c[1]), V(a[0], y, a[1]));
    }
    // steel columns at the front
    for (let k = 0; k <= 5; k++) { const t = k / 5; const p = [A[0] + ac[0] * t + ox * 1.7, A[1] + ac[1] * t + oz * 1.7]; box(geo.steel, p[0], p[1], ux, uz, 0.2, 0.2, pad, pad + 13.2); }
    // 2. Canopy: thin slab above the notch, wood soffit underneath, steel fascia, glass skylight strip at the front edge.
    const cy = top - 1.2, cDepth = 6.5;
    const c0 = F(A, -2), c1 = F(C, -2), c2 = F(C, cDepth), c3 = F(A, cDepth);
    { const pts = [c0, c1, c2, c3]; let ar = 0; for (let i = 0; i < 4; i++) { const p = pts[i], q = pts[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) pts.reverse(); prism(geo.steel, pts, cy, cy + 0.6, geo.steel, geo.wood); }
    const s0 = F(A, cDepth), s1 = F(C, cDepth), s2 = F(C, cDepth + 3), s3 = F(A, cDepth + 3);
    { const pts = [s0, s1, s2, s3]; let ar = 0; for (let i = 0; i < 4; i++) { const p = pts[i], q = pts[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) pts.reverse(); prism(geo.steel, pts, cy + 0.2, cy + 0.45, geo.glass, geo.glass); }
    // 3. Cantilevered glass box on the SE wing's south end (two upper floors), projecting 5 m.
    {
      const W1 = [104.2, -300.7], W2 = [120.5, -316.5];
      const ex = W2[0] - W1[0], ez = W2[1] - W1[1], EL = Math.hypot(ex, ez), eux = ex / EL, euz = ez / EL;
      let nx = euz, nz = -eux; if (nz < 0) { nx = -nx; nz = -nz; } // outward (south-east)
      const cxm = W1[0] + ex * 0.42 + nx * 2.4, czm = W1[1] + ez * 0.42 + nz * 2.4;
      box(geo.glass, cxm, czm, eux, euz, EL * 0.3, 3.0, pad + 9.0, pad + 17.0, geo.steel, geo.steel);
      // dark steel underside band
      box(geo.steel, cxm, czm, eux, euz, EL * 0.3 + 0.1, 3.1, pad + 8.4, pad + 9.0);
    }
    // 4. Wide concrete steps descending south from the entrance, all the way down to the walk (the pad is ~3.5 m above
    //    the path at the notch mouth: riser count from the ground found a few metres out, each step reaching below grade)
    {
      const probe = (d) => { const a = F(A, d), c = F(C, d); return Math.min(ctx.ground(a[0], a[1]), ctx.ground(c[0], c[1]), ctx.ground((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)); };
      let gEnd = probe(1.5 + 6 * 0.9);
      const n = Math.max(6, Math.min(24, Math.ceil((pad - gEnd) / 0.17))), rise = Math.max(0.12, (pad - gEnd) / n), run = 0.42;
      for (let k = 0; k < n; k++) {
        const d0 = 1.5 + k * run, y = pad - rise * (k + 1);
        const a = F(A, d0), c = F(C, d0), c2 = F(C, d0 + run), a2 = F(A, d0 + run);
        const pts = [a, c, c2, a2]; let ar = 0; for (let i = 0; i < 4; i++) { const p = pts[i], q = pts[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; } if (ar < 0) pts.reverse();
        prism(geo.concrete, pts, Math.min(y - 1.5, probe(d0 + run / 2) - 0.5), y + rise, geo.concrete);
      }
    }

    const mats = {
      glass: makeLit({ map: glassTex, color: 0xffffff }),
      steel: makeLit({ color: 0x33373c }),
      wood: makeLit({ color: 0xa8714a }),
      concrete: makeLit({ color: 0xc4c0b6 }),
    };
    // steel + concrete share a material colour budget: merge concrete into steel draw via vertex colours would add
    // complexity; keep 3 meshes by merging wood+steel into one coloured mesh.
    const tint = (list, hex) => { const c = new THREE.Color(hex); return list.map((gq) => { const n = gq.attributes.position.count; gq.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill(0).flatMap(() => [c.r, c.g, c.b]), 3)); return gq; }); };
    const solid = mergeGeosColor([...tint(geo.steel, 0x33373c), ...tint(geo.wood, 0xa8714a), ...tint(geo.concrete, 0xc4c0b6)], THREE);
    const solidMesh = new THREE.Mesh(solid, makeLit({ vcol: true, side: THREE.DoubleSide }));
    const glassMesh = new THREE.Mesh(mergeGeos(geo.glass), mats.glass); glassMesh.material.side = THREE.DoubleSide;
    group.add(solidMesh, glassMesh);
    // 5. "PACCAR HALL" lettering on the steel band over the entrance.
    const sign = tex.signTexture('PACCAR HALL', { bg: '#33373c', fg: '#e8e6e0', border: '#33373c', w: 512, h: 64, font: 'bold 34px "Chakra Petch", sans-serif' });
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), new THREE.MeshBasicMaterial({ map: sign }));
    const mid = [A[0] + ac[0] * 0.5 + ox * 1.62, A[1] + ac[1] * 0.5 + oz * 1.62];
    sm.position.set(mid[0], pad + 4.15, mid[1]); sm.rotation.y = Math.atan2(ox, oz); group.add(sm);
    // collision for the pavilion front and the step block edge
    ctx.spatial.addSegments([F(A, 1.5)[0], F(A, 1.5)[1], F(C, 1.5)[0], F(C, 1.5)[1]], pad + 13);
    return {};
  },
};

function mergeGeosColor(list, THREE) {
  const pos = [], nrm = [], col = [], uv = [];
  for (const g of list) { pos.push(...g.attributes.position.array); nrm.push(...g.attributes.normal.array); col.push(...g.attributes.color.array); uv.push(...g.attributes.uv.array); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}
