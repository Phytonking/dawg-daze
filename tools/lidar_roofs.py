#!/usr/bin/env python3
"""Per-building roof heights and roof shapes from USGS 3DEP lidar (WA King County 2021, QL1).

Step 1 (grids): stream the LAZ tiles fetched by tools/lidar_fetch.py into 0.5 m rasters in game coordinates
  (+x east, +z south, metres from Red Square): DSM of single-return points (roofs; trees give multi returns),
  a canopy count (non-last returns) and a 1 m ground (class 2) DTM. Cached in data/cache/lidar/grids.npz.
Step 2 (roofs): for every plain OSM building in data/world.json(.gz), sample the DSM inside its footprint eroded
  by ~1 m, drop canopy cells, and measure absolute roof elevations (percentiles), coverage, and the roof form:
  flat vs pitched (gable / hip) with ridge direction and pitch, plus a multi-level flag.
  Writes data/cache/lidar_roofs.json, folded in by tools/build_world.mjs.

Usage: labs/venv/bin/python tools/lidar_roofs.py [--regrid]
"""
import gzip, json, math, os, sys, glob, time
import numpy as np

CACHE = 'data/cache/lidar'
OUT = 'data/cache/lidar_roofs.json'
LAT0, LON0 = 47.65605, -122.30965
KX = 111320 * math.cos(math.radians(LAT0)); KZ = 110574
R = 6378137.0
RES = 0.5

def load_world():
    p = 'data/world.json'
    return json.load(open(p)) if os.path.exists(p) else json.load(gzip.open(p + '.gz'))

def grid_frame(world):
    x0, z0, x1, z1 = (v / 10 for v in world['core'])
    m = 160.0
    X0, Z0 = math.floor(x0 - m), math.floor(z0 - m)
    nx, nz = int(math.ceil((x1 - x0 + 2 * m) / RES)), int(math.ceil((z1 - z0 + 2 * m) / RES))
    return X0, Z0, nx, nz

def build_grids(world):
    import laspy
    X0, Z0, nx, nz = grid_frame(world)
    dsm = np.full(nx * nz, -1e4, np.float32)      # max z of single returns (roofs, ground, solid stuff)
    nsing = np.zeros(nx * nz, np.uint16)
    veg = np.zeros(nx * nz, np.uint16)            # non-last returns: canopy
    gx, gz = nx // 2, nz // 2                     # 1 m ground grid
    gsum = np.zeros(gx * gz, np.float64); gcnt = np.zeros(gx * gz, np.uint32)
    files = sorted(glob.glob(CACHE + '/laz/*.laz'))
    t0 = time.time()
    for k, f in enumerate(files):
        las = laspy.read(f)
        cls = np.asarray(las.classification)
        keep = (cls == 1) | (cls == 2) | (cls == 6) | (cls == 17)
        if not keep.any(): continue
        mxv = np.asarray(las.x)[keep]; myv = np.asarray(las.y)[keep]; z = np.asarray(las.z)[keep].astype(np.float32)
        cls = cls[keep]
        rn = np.asarray(las.return_number)[keep]; nr = np.asarray(las.number_of_returns)[keep]
        lon = np.degrees(mxv / R); lat = np.degrees(2 * np.arctan(np.exp(myv / R)) - math.pi / 2)
        x = (lon - LON0) * KX; zz = -(lat - LAT0) * KZ
        i = np.floor((x - X0) / RES).astype(np.int64); j = np.floor((zz - Z0) / RES).astype(np.int64)
        ok = (i >= 0) & (i < nx) & (j >= 0) & (j < nz)
        if not ok.any(): continue
        i, j, z, cls, rn, nr = i[ok], j[ok], z[ok], cls[ok], rn[ok], nr[ok]
        idx = j * nx + i
        single = nr <= 1
        np.maximum.at(dsm, idx[single], z[single])
        np.add.at(nsing, idx[single], 1)
        nl = (rn < nr) & (cls != 2)
        np.add.at(veg, idx[nl], 1)
        g = cls == 2
        gi = (j[g] // 2) * gx + (i[g] // 2)
        gi_ok = (i[g] // 2 < gx) & (j[g] // 2 < gz)
        np.add.at(gsum, gi[gi_ok], z[g][gi_ok]); np.add.at(gcnt, gi[gi_ok], 1)
        if k % 200 == 0: print(f'{k}/{len(files)} {time.time() - t0:.0f}s', flush=True)
    dtm = np.where(gcnt > 0, gsum / np.maximum(gcnt, 1), np.nan).astype(np.float32)
    # fill DTM holes (under buildings) from the nearest ground cell
    from scipy import ndimage
    d2 = dtm.reshape(gz, gx)
    hole = np.isnan(d2)
    _, (ii, jj) = ndimage.distance_transform_edt(hole, return_indices=True)
    d2 = d2[ii, jj]
    np.savez_compressed(CACHE + '/grids.npz', dsm=dsm.reshape(nz, nx), nsing=nsing.reshape(nz, nx), veg=veg.reshape(nz, nx), dtm=d2,
                        frame=np.array([X0, Z0, nx, nz, RES], np.float64))
    print('grids done', time.time() - t0)

def poly_mask(ring, X0, Z0, i0, j0, w, h):
    """cells (centres) inside polygon, for a w x h window at (i0, j0)."""
    xs = X0 + (np.arange(i0, i0 + w) + 0.5) * RES
    zs = Z0 + (np.arange(j0, j0 + h) + 0.5) * RES
    PX, PZ = np.meshgrid(xs, zs)
    inside = np.zeros(PX.shape, bool)
    n = len(ring)
    for a in range(n):
        xi, zi = ring[a]; xj, zj = ring[a - 1]
        c = ((zi > PZ) != (zj > PZ)) & (PX < (xj - xi) * (PZ - zi) / ((zj - zi) or 1e-12) + xi)
        inside ^= c
    return inside

def analyse(world):
    from scipy import ndimage
    G = np.load(CACHE + '/grids.npz')
    dsm, nsing, veg, dtm = G['dsm'], G['nsing'], G['veg'], G['dtm']
    X0, Z0, nx, nz, _ = G['frame']; X0, Z0, nx, nz = float(X0), float(Z0), int(nx), int(nz)
    dsm = np.where(nsing > 0, dsm, np.nan)
    # light 3x3 median to drop stray single returns (birds, wires) without blurring roof planes much
    out = {}
    blds = world['buildings']
    for b in blds:
        if b.get('pid') or b.get('hp'): continue
        r = b['r']; ring = [(r[k] / 10, r[k + 1] / 10) for k in range(0, len(r), 2)]
        xs = [p[0] for p in ring]; zs = [p[1] for p in ring]
        i0 = max(0, int((min(xs) - X0) / RES) - 2); i1 = min(nx, int((max(xs) - X0) / RES) + 3)
        j0 = max(0, int((min(zs) - Z0) / RES) - 2); j1 = min(nz, int((max(zs) - Z0) / RES) + 3)
        if i1 - i0 < 3 or j1 - j0 < 3: continue
        m = poly_mask(ring, X0, Z0, i0, j0, i1 - i0, j1 - j0)
        for hl in b.get('hl') or []:
            m &= ~poly_mask([(hl[k] / 10, hl[k + 1] / 10) for k in range(0, len(hl), 2)], X0, Z0, i0, j0, i1 - i0, j1 - j0)
        full = int(m.sum())
        if full < 8: continue
        dist = ndimage.distance_transform_edt(m) * RES
        er = 1.0 if (dist >= 1.0).sum() >= 12 else 0.5
        core = dist >= er
        if core.sum() < 6: core = m
        D = dsm[j0:j1, i0:i1]; V = veg[j0:j1, i0:i1]; S = nsing[j0:j1, i0:i1]
        valid = core & ~np.isnan(D)
        canopy = valid & (V > S)          # more canopy hits than single returns: tree over the roof
        good = valid & ~canopy
        cov = good.sum() / max(1, core.sum())
        # ground: lidar DTM sampled just outside the outline (1 m cells)
        ring_out = []
        for p in ring:
            gi = int((p[0] - X0) / 1.0); gj = int((p[1] - Z0) / 1.0)
            if 0 <= gi < dtm.shape[1] and 0 <= gj < dtm.shape[0]: ring_out.append(dtm[gj, gi])
        gmed = float(np.median(ring_out)) if ring_out else float('nan')
        rec = {'cov': round(float(cov), 2), 'n': int(good.sum()), 'g': round(gmed, 2), 'md': round(float(dist.max()), 1)}
        if good.sum() < 6:
            out[b['id']] = rec; continue
        zv = D[good]
        # eave band: the outermost ~1 m of roof inside the wall line (gable ends excepted, this is the eave height)
        band = m & (dist <= 1.25) & ~np.isnan(D) & ~(V > S)
        if band.sum() >= 8:
            eb = np.percentile(D[band], [25, 50])
            rec['e25'] = round(float(eb[0]), 2); rec['e50'] = round(float(eb[1]), 2)
        p = np.percentile(zv, [5, 10, 25, 50, 75, 90, 98])
        rec.update({k: round(float(v), 2) for k, v in zip(['p5', 'p10', 'p25', 'p50', 'p75', 'p90', 'p98'], p)})
        # ---- roof form from the gradient of a gap-filled, lightly smoothed DSM over the core cells
        Df = np.where(good, D, np.nan)
        fill = np.isnan(Df)
        if fill.all(): out[b['id']] = rec; continue
        _, (ii, jj) = ndimage.distance_transform_edt(fill, return_indices=True)
        Dfill = Df[ii, jj]
        Ds = ndimage.median_filter(Dfill, size=3)
        gzv, gxv = np.gradient(Ds, RES)
        inner = good & (ndimage.binary_erosion(good, iterations=1) if good.sum() > 40 else good)
        sl = np.hypot(gxv, gzv)[inner]
        ax = gxv[inner]; az = gzv[inner]
        if sl.size < 6: out[b['id']] = rec; continue
        flatf = float((sl < 0.12).mean())
        slopedm = (sl >= 0.18) & (sl < 2.0)
        slopedf = float(slopedm.mean())
        rec['ff'] = round(flatf, 2); rec['sf'] = round(slopedf, 2)
        # multi-level: two well separated height clusters each covering a real share of the roof
        hs = np.sort(zv)
        gaps = np.diff(hs)
        if hs.size > 40:
            k = int(np.argmax(gaps[int(hs.size * 0.15):int(hs.size * 0.85)])) + int(hs.size * 0.15)
            if gaps[k] > 2.5:
                rec['ml'] = [round(float(hs[k]), 2), round(float(hs[k + 1]), 2), round(float((k + 1) / hs.size), 2)]
        if slopedf > 0.55 and (p[6] - p[1]) > 1.0:
            ang = np.arctan2(az[slopedm], ax[slopedm])         # downhill-ish gradient direction
            w = sl[slopedm]
            c2, s2 = np.sum(np.cos(2 * ang)), np.sum(np.sin(2 * ang))
            axis = 0.5 * math.atan2(s2, c2)                    # dominant gradient axis (mod pi)
            strength = math.hypot(c2, s2) / len(ang)
            d = np.abs(((ang - axis + math.pi / 2) % math.pi) - math.pi / 2)  # 0 = along axis
            along = float((d < math.radians(30)).mean()); perp = float((d > math.radians(60)).mean())
            pitch = float(np.median(w))
            ridge = (math.degrees(axis) + 90) % 180           # ridge runs perpendicular to the slope axis
            shape = 'gable' if perp < 0.12 else 'hip'
            rec.update({'rf': shape, 'pt': round(pitch, 2), 'ra': round(ridge, 1), 'al': round(along, 2), 'pp': round(perp, 2), 'st': round(strength, 2)})
        elif flatf > 0.5:
            rec['rf'] = 'flat'
        else:
            rec['rf'] = 'mixed'
        out[b['id']] = rec
    json.dump(out, open(OUT, 'w'), separators=(',', ':'))
    print('roofs', len(out), '->', OUT)

if __name__ == '__main__':
    world = load_world()
    if '--regrid' in sys.argv or not os.path.exists(CACHE + '/grids.npz'): build_grids(world)
    analyse(world)
