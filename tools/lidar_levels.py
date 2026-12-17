#!/usr/bin/env python3
"""Split multi-level roofs (podium + tower, stepped blocks) into height levels from the USGS 3DEP lidar DSM.

Reads the 0.5 m grids cached by tools/lidar_roofs.py (data/cache/lidar/grids.npz) and the plain OSM buildings in
data/world.json(.gz). For every footprint big enough to hold two levels it finds the dominant roof heights (modes of
the height histogram at least a storey apart), segments the footprint into those levels on a grid aligned with the
building, and extracts a clean polygon per upper level: square-cornered, few vertices, inside the footprint, flush
with the facade where the tower rises from it, no slivers. Writes data/cache/lidar_levels.json:

  { "<osm id>": { "b": <lowest roof, abs m>, "u": [[<roof abs m>, [x10, z10, ...], <on>, [[hole x10, z10...]]?], ...] } }

Each upper level sits on the parent outline (on = -1) or on an earlier upper level (on = its index).
tools/build_world.mjs folds them in as generated building parts (id '<osm id>:l<k>', pid = parent).

Usage: labs/venv/bin/python tools/lidar_levels.py [--debug <id>,<id>...|all]   (numpy, scipy, shapely, scikit-image)
  --debug traces the decisions for those ids and draws labs/lv/<id>.png (roof heights, outline, level polygons).
"""
import gzip, json, math, os, sys
import numpy as np
from scipy import ndimage
from shapely.geometry import Polygon, Point
from shapely.ops import nearest_points
from shapely.validation import make_valid
from skimage import measure

CACHE = 'data/cache/lidar'
OUT = 'data/cache/lidar_levels.json'
RES = 0.5
STEP = 3.0          # minimum height between levels (about a storey)
MIN_FOOT = 250.0    # m2: smaller footprints are houses / shops, one level is fine
MIN_PART = 30.0     # m2: smallest upper level kept ...
MIN_FRAC = 0.06     # ... and at least this share of the footprint
MIN_WIDTH = 4.0     # m: thinner than this is a parapet, a mech screen or a lidar edge artefact
MAX_LEVELS = 5


def load_world():
    p = 'data/world.json'
    return json.load(open(p)) if os.path.exists(p) else json.load(gzip.open(p + '.gz'))


def pip_grid(ring, PX, PZ):
    inside = np.zeros(PX.shape, bool)
    n = len(ring)
    for a in range(n):
        xi, zi = ring[a]; xj, zj = ring[a - 1]
        c = ((zi > PZ) != (zj > PZ)) & (PX < (xj - xi) * (PZ - zi) / ((zj - zi) or 1e-12) + xi)
        inside ^= c
    return inside


def axis_angle(ring):
    """dominant wall direction (radians, mod 90 deg) from the length-weighted 4-theta mean of the edges."""
    c4 = s4 = 0.0
    for k in range(len(ring)):
        (x0, z0), (x1, z1) = ring[k - 1], ring[k]
        L = math.hypot(x1 - x0, z1 - z0); a = math.atan2(z1 - z0, x1 - x0)
        c4 += L * math.cos(4 * a); s4 += L * math.sin(4 * a)
    return math.atan2(s4, c4) / 4


def modes(h):
    """dominant roof heights: peaks of a smoothed 0.5 m histogram holding >= MIN_FRAC of the cells within
    +-1.5 m, at least STEP apart (strongest first). Returns sorted list of (height, mass)."""
    lo, hi = np.floor(h.min()) - 1, np.ceil(h.max()) + 1
    bins = np.arange(lo, hi + 0.5, 0.5)
    hist, _ = np.histogram(h, bins)
    hs = ndimage.gaussian_filter1d(hist.astype(float), 1.2)
    peaks = [i for i in range(len(hs)) if hs[i] > 0 and (i == 0 or hs[i] >= hs[i - 1]) and (i == len(hs) - 1 or hs[i] > hs[i + 1])]
    out = []
    for i in sorted(peaks, key=lambda i: -hs[i]):
        c = (bins[i] + bins[i + 1]) / 2
        mass = ((h > c - 1.5) & (h < c + 1.5)).sum() / h.size
        if mass < MIN_FRAC: continue
        if any(abs(c - o[0]) < STEP for o in out): continue
        out.append((c, mass))
    return sorted(out)


def sq(m):
    n = max(1, int(round(m / RES)))
    return np.ones((n, n), bool)


def clean_mask(mk, min_cells):
    """square-element morphology on the building-aligned grid: keeps corners square. Drops things thinner than
    MIN_WIDTH, fills notches under 2 m and small holes (skylights, light wells), drops specks."""
    mk = ndimage.binary_opening(mk, structure=sq(MIN_WIDTH))
    mk = ndimage.binary_closing(np.pad(mk, 4), structure=sq(2.0))[4:-4, 4:-4]
    lab, n = ndimage.label(mk)
    comps = []
    for k in range(1, n + 1):
        c = lab == k
        if c.sum() < min_cells: continue
        filled = ndimage.binary_fill_holes(c)
        hl, nh = ndimage.label(filled & ~c)
        for h in range(1, nh + 1):
            if (hl == h).sum() * RES * RES < 120: c |= hl == h   # keep only real courtyards as holes
        comps.append(c)
    return comps


def orthogonalize(pts):
    """pts: ring in the building-aligned frame. Edges within 20 deg of an axis become exactly axis-parallel,
    collinear runs merge, short jogs vanish; other (diagonal) edges keep their endpoints."""
    n = len(pts)
    if n < 4: return pts
    edges = []
    for k in range(n):
        (x0, z0), (x1, z1) = pts[k], pts[(k + 1) % n]
        L = math.hypot(x1 - x0, z1 - z0); a = abs(math.degrees(math.atan2(z1 - z0, x1 - x0))) % 180
        cls = 'H' if a < 20 or a > 160 else 'V' if 70 < a < 110 else 'D'
        val = (z0 + z1) / 2 if cls == 'H' else (x0 + x1) / 2 if cls == 'V' else None
        edges.append([cls, val, L, k])
    # short diagonals between axis edges are rounded / chamfered corners from the raster: drop them
    edges = [e for k, e in enumerate(edges) if not (e[0] == 'D' and e[2] < 2.5 and edges[k - 1][0] != 'D' and edges[(k + 1) % len(edges)][0] != 'D')]
    if len(edges) < 3: return pts
    # merge consecutive same-class axis edges whose offsets are within 0.8 m (length-weighted offset)
    changed = True
    while changed and len(edges) > 4:
        changed = False
        for k in range(len(edges)):
            a, b = edges[k], edges[(k + 1) % len(edges)]
            if a[0] == b[0] and a[0] != 'D' and abs(a[1] - b[1]) < 0.8:
                a[1] = (a[1] * a[2] + b[1] * b[2]) / (a[2] + b[2]); a[2] += b[2]
                edges.pop((k + 1) % len(edges)); changed = True; break
    out = []
    m = len(edges)
    for k in range(m):
        e0, e1 = edges[k - 1], edges[k]
        vx, vz = pts[e1[3]]                      # original start vertex of e1
        if e0[0] == 'H' and e1[0] == 'V': out.append((e1[1], e0[1]))
        elif e0[0] == 'V' and e1[0] == 'H': out.append((e0[1], e1[1]))
        elif e0[0] == 'H' and e1[0] == 'H': out += [(vx, e0[1]), (vx, e1[1])]       # step: vertical jog
        elif e0[0] == 'V' and e1[0] == 'V': out += [(e0[1], vz), (e1[1], vz)]
        elif e0[0] == 'H' or e1[0] == 'H': out.append((vx, (e0 if e0[0] == 'H' else e1)[1]))
        elif e0[0] == 'V' or e1[0] == 'V': out.append(((e0 if e0[0] == 'V' else e1)[1], vz))
        else: out.append((vx, vz))
    return out


def largest(Q):
    if Q.is_empty: return None
    if Q.geom_type == 'Polygon': return Q
    geoms = [g for g in getattr(Q, 'geoms', []) if g.geom_type == 'Polygon']
    return max(geoms, key=lambda g: g.area) if geoms else None


def snap_to(P, F, d):
    """move vertices within d of the footprint boundary onto it (footprint corners first), so towers that rise
    flush with the facade share its wall line instead of leaving a thin ledge from lidar / OSM misregistration."""
    B = F.boundary
    corners = [c for r in [F.exterior, *F.interiors] for c in list(r.coords)[:-1]]
    def snap_ring(coords):
        pts = []
        for x, y in coords:
            dmin, cbest = min((math.hypot(cx - x, cy - y), (cx, cy)) for cx, cy in corners)
            if dmin < d * 1.25: pts.append(cbest); continue
            q = Point(x, y)
            if B.distance(q) < d: s = nearest_points(B, q)[0]; pts.append((s.x, s.y)); continue
            pts.append((x, y))
        return [p for k, p in enumerate(pts) if math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) > 0.05]
    ext = snap_ring(list(P.exterior.coords)[:-1])
    if len(ext) < 3: return None
    holes = [h for h in (snap_ring(list(i.coords)[:-1]) for i in P.interiors) if len(h) >= 3]
    return largest(make_valid(Polygon(ext, holes)).buffer(0))


def to_poly(comp, U0, V0, ca, sa):
    """component mask (building-aligned grid, origin U0,V0) -> world polygon, orthogonal in the aligned frame."""
    cs = measure.find_contours(np.pad(comp.astype(float), 1), 0.5)
    if not cs: return None
    rings = []
    for c in cs:
        pts = [(U0 + (p[1] - 1 + 0.5) * RES, V0 + (p[0] - 1 + 0.5) * RES) for p in c]
        if len(pts) < 4: continue
        P = Polygon(pts)
        if not P.is_valid: P = largest(make_valid(P).buffer(0))
        if P is None or P.area < 20: continue
        P = P.simplify(0.4, preserve_topology=True)
        o = orthogonalize(list(P.exterior.coords)[:-1])
        O = Polygon(o) if len(o) >= 3 else None
        # the square-cornered ring must still be a simple polygon close to the traced one; else keep the traced ring
        if O is None or not O.is_valid or abs(O.area - P.area) > 0.12 * P.area or O.symmetric_difference(P).area > 0.2 * P.area:
            o = list(P.exterior.coords)[:-1]
        rings.append(o)
    if not rings: return None
    rings.sort(key=lambda r: -abs(Polygon(r).area))
    toW = lambda r: [(u * ca - v * sa, u * sa + v * ca) for u, v in r]
    outer = Polygon(toW(rings[0])).buffer(0)
    holes = [Polygon(toW(r)).buffer(0) for r in rings[1:] if outer.contains(Polygon(toW(r)).representative_point())]
    P = outer
    for h in holes: P = P.difference(h)
    return largest(P)


def regularize(P, F, min_area):
    """snap to the facade, clip to what it stands on, shave slivers, cap the vertex count; every step ends with a
    clip to F so the level never overhangs the one below."""
    Q = snap_to(P, F, 1.6)
    if Q is None: return None
    Q = largest(Q.simplify(0.3, preserve_topology=True).intersection(F))
    if Q is None: return None
    # shave slivers: a negative / positive mitred buffer pair removes anything thinner than ~2 m
    Q = largest(Q.buffer(-1.0, join_style=2).buffer(1.0, join_style=2).intersection(F))
    tol = 0.3
    while Q is not None and len(Q.exterior.coords) > 25 and tol < 2.5:
        tol += 0.4; Q = largest(Q.simplify(tol, preserve_topology=True).intersection(F))
    if Q is None: return None
    Q = largest(Q.simplify(0.05, preserve_topology=True).buffer(0))
    if Q is None or Q.area < min_area: return None
    return Q


def ring_of(coords, ccw=True):
    c = list(coords)[:-1]
    a = sum(c[k][0] * c[(k + 1) % len(c)][1] - c[(k + 1) % len(c)][0] * c[k][1] for k in range(len(c)))
    if (a < 0) == ccw: c = c[::-1]
    return [v for p in c for v in (int(round(p[0] * 10)), int(round(p[1] * 10)))]


def analyse(world, debug=()):
    G = np.load(CACHE + '/grids.npz')
    dsm, nsing, veg = G['dsm'], G['nsing'], G['veg']
    X0, Z0, nx, nz, _ = G['frame']; X0, Z0, nx, nz = float(X0), float(Z0), int(nx), int(nz)
    dsm = np.where(nsing > 0, dsm, np.nan)
    out = {}
    stats = {'cand': 0, 'split': 0, 'parts': 0}
    seen = {}
    for b in world['buildings']: seen[b['id']] = seen.get(b['id'], 0) + 1
    for b in world['buildings']:
        if seen[b['id']] > 1: continue   # multipolygon with several outers sharing one id
        tr = (lambda *a: print(b['id'], *a)) if b['id'] in debug else (lambda *a: None)
        if b.get('pid') or b.get('hp'): continue
        r = b['r']; ring = [(r[k] / 10, r[k + 1] / 10) for k in range(0, len(r), 2)]
        holes = [[(h[k] / 10, h[k + 1] / 10) for k in range(0, len(h), 2)] for h in b.get('hl') or []]
        F = largest(make_valid(Polygon(ring, holes)).buffer(0))
        if F is None or F.area < MIN_FOOT: continue
        # building-aligned grid: u along the dominant wall direction, v across it
        th = axis_angle(ring); ca, sa = math.cos(th), math.sin(th)
        U = [x * ca + z * sa for x, z in ring]; Vv = [-x * sa + z * ca for x, z in ring]
        U0, V0 = min(U) - 1.5, min(Vv) - 1.5
        nu, nv = int((max(U) - U0 + 1.5) / RES) + 1, int((max(Vv) - V0 + 1.5) / RES) + 1
        uu = U0 + (np.arange(nu) + 0.5) * RES; vv = V0 + (np.arange(nv) + 0.5) * RES
        PU, PV = np.meshgrid(uu, vv)
        PX, PZ = PU * ca - PV * sa, PU * sa + PV * ca
        m = pip_grid(ring, PX, PZ)
        for h in holes: m &= ~pip_grid(h, PX, PZ)
        gi = np.clip(np.floor((PX - X0) / RES).astype(int), 0, nx - 1); gj = np.clip(np.floor((PZ - Z0) / RES).astype(int), 0, nz - 1)
        D = dsm[gj, gi]; Vg = veg[gj, gi]; S = nsing[gj, gi]
        good = m & ~np.isnan(D) & ~(Vg > S)
        dist = ndimage.distance_transform_edt(m) * RES
        core = good & (dist >= 0.75)
        if core.sum() < 0.5 * m.sum() or core.sum() < 100: continue
        stats['cand'] += 1
        # gap-fill + 3x3 median: drop single stray returns, keep roof plane edges sharp
        _, (ii, jj) = ndimage.distance_transform_edt(~good, return_indices=True)
        Ds = ndimage.median_filter(D[ii, jj], size=3)
        gzv, gxv = np.gradient(Ds, RES)
        gm = np.hypot(gxv, gzv)
        # pitched-roof planes: steady 0.2..1.3 gradient; cells next to a step between levels (> 1 m jump within
        # 1.5 m) and noisy clutter (HVAC, skylights) are judged neither flat nor sloped
        rough = (ndimage.maximum_filter(Ds, 3) - ndimage.minimum_filter(Ds, 3)) > 1.0
        slope = (gm > 0.2) & (gm < 1.3) & ~rough
        er = lambda a: a & ~rough
        lv = modes(Ds[core])
        tr('modes', [(round(float(a), 1), round(float(c), 2)) for a, c in lv])
        if len(lv) < 2: continue
        if len(lv) > MAX_LEVELS: lv = sorted(sorted(lv, key=lambda t: -t[1])[:MAX_LEVELS])
        thr = [(lv[k][0] + lv[k + 1][0]) / 2 for k in range(len(lv) - 1)] + [1e9]
        min_area = max(MIN_PART, MIN_FRAC * F.area)
        uppers = []                 # [abs top, polygon, on]
        for k in range(len(lv) - 1):
            t, tn = thr[k], thr[k + 1]
            comps = clean_mask(m & (Ds > t), min_area / (RES * RES))
            cur = []
            for comp in comps:
                inner = comp & good & (ndimage.distance_transform_edt(comp) * RES >= 1.0)
                own = inner & (Ds > t) & (Ds <= tn)                    # this level's own roof surface
                hv = D[own]
                q25, q75 = np.percentile(hv, [25, 75]) if hv.size else (0, 0)
                tr('level', k, 'comp', int(comp.sum() * RES * RES), 'own', hv.size, 'slope', round(float(slope[er(own)].mean()), 2) if er(own).any() else 0, 'iqr', round(float(q75 - q25), 1))
                if hv.size < 40: continue
                if q75 - q25 > 2.5 or (q75 - q25 > 0.8 and er(own).any() and slope[er(own)].mean() > 0.35): continue   # pitched / broken roof
                P = to_poly(comp, U0, V0, ca, sa)
                if P is None: tr('  no poly'); continue
                # sits on the highest level already found that holds most of it (else on the outline)
                hosts = [(u[0], a) for a, u in enumerate(uppers) if u[1].intersection(P).area >= 0.6 * P.area]
                on = max(hosts)[1] if hosts else -1
                H = uppers[on][1] if on >= 0 else F
                Q = regularize(P, H, min_area)
                tr('  poly', round(P.area), Q and round(Q.area), round(H.area), 'on', on)
                if Q is None or Q.area > 0.9 * H.area: continue    # (nearly) all of what it sits on: no step
                cur.append([float(np.percentile(hv, 60)), Q, on])
            uppers += cur
        if not uppers: continue
        # base level roof: the outline's cells that no upper level covers
        cover = np.zeros_like(m)
        for top, Q, on in uppers:
            if on < 0: cover |= pip_grid(list(Q.exterior.coords)[:-1], PX, PZ)
        low = core & ~ndimage.binary_dilation(cover, iterations=2)
        hb = D[low]
        if hb.size * RES * RES < 30: continue
        lowi = low & (ndimage.distance_transform_edt(low) * RES >= 1.5)
        tr('base', hb.size, lowi.sum(), lowi.sum() and round(float(slope[lowi].mean()), 2))
        bq = np.percentile(hb, [25, 75])
        if lowi.sum() < 20 or (bq[1] - bq[0] > 0.8 and slope[lowi].mean() > 0.35): continue    # pitched / broken lower roof: keep whole
        base = float(np.percentile(hb, 60))
        if any(u[0] - (base if u[2] < 0 else uppers[u[2]][0]) < STEP - 0.5 for u in uppers): continue
        stats['split'] += 1; stats['parts'] += len(uppers)
        rec = {'b': round(base, 2), 'u': []}
        for top, Q, on in uppers:
            e = [round(top, 2), ring_of(Q.exterior.coords), on]
            if Q.interiors: e.append([ring_of(i.coords, False) for i in Q.interiors])
            rec['u'].append(e)
        out[b['id']] = rec
        if b['id'] in debug or 'all' in debug: dump(b, F, D, m, uppers, base, U0, V0, ca, sa)
    json.dump(out, open(OUT, 'w'), separators=(',', ':'))
    print('levels', stats, '->', OUT)


def dump(b, F, D, m, uppers, base, U0, V0, ca, sa):
    from PIL import Image, ImageDraw
    h = np.where(m, D, np.nan)
    lo, hi = np.nanmin(h), np.nanmax(h)
    g = np.where(np.isnan(h), 0, 40 + 215 * (h - lo) / max(1e-3, hi - lo)).astype(np.uint8)
    S = max(2, min(6, int(700 / max(g.shape))))
    im = Image.fromarray(g).convert('RGB').resize((g.shape[1] * S, g.shape[0] * S), Image.NEAREST)
    dr = ImageDraw.Draw(im)
    px = lambda c: [(((x * ca + z * sa) - U0) / RES * S, ((-x * sa + z * ca) - V0) / RES * S) for x, z in c]
    dr.line(px(F.exterior.coords), fill=(0, 200, 255), width=2)
    for top, Q, on in uppers: dr.line(px(Q.exterior.coords), fill=(255, 60, 60), width=2)
    os.makedirs('labs/lv', exist_ok=True)
    im.save(f'labs/lv/{b["id"]}.png')
    print(b['id'], b.get('n'), 'A', round(F.area), 'base', round(base, 1), 'uppers', [(round(u[0], 1), round(u[1].area), len(u[1].exterior.coords) - 1, u[2]) for u in uppers])


if __name__ == '__main__':
    dbg = set()
    if '--debug' in sys.argv: dbg = set(sys.argv[sys.argv.index('--debug') + 1].split(','))
    analyse(load_world(), dbg)
