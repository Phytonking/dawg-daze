#!/usr/bin/env python3
"""Download USGS 3DEP lidar (King County 2021, QL1) for the game area from the public Entwine (EPT) bucket.

Source: s3://usgs-lidar-public/WA_KingCo_1_2021 (EPT, EPSG:3857 horizontal, metres; NAVD88 heights in metres).
Only the octree nodes that intersect the core bbox are fetched, down to --depth (11 ~= 0.4 m spacing).
Raw LAZ goes to data/cache/lidar/ (gitignored). Never commit it.

Needs: python3 with laspy[lazrs] + numpy (e.g. python3 -m venv labs/venv && labs/venv/bin/pip install 'laspy[lazrs]' numpy scipy)
Usage: labs/venv/bin/python tools/lidar_fetch.py [--depth 11] [--dry]
"""
import json, math, os, sys, urllib.request, concurrent.futures as cf

BASE = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/WA_KingCo_1_2021/'
CACHE = 'data/cache/lidar'
# core bbox (tools/config.mjs CORE) + ~250 m so edge buildings are covered: S, W, N, E
S, W, N, E = 47.6400, -122.3260, 47.6715, -122.2795
R = 6378137.0
mx = lambda lon: math.radians(lon) * R
my = lambda lat: R * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
BX0, BX1, BY0, BY1 = mx(W), mx(E), my(S), my(N)

def get(url, path=None):
    if path and os.path.exists(path): return open(path, 'rb').read()
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r: data = r.read()
            break
        except Exception as e:
            if attempt == 3: raise
    if path:
        tmp = path + '.part'; open(tmp, 'wb').write(data); os.replace(tmp, path)
    return data

def main():
    depth = int(sys.argv[sys.argv.index('--depth') + 1]) if '--depth' in sys.argv else 11
    dry = '--dry' in sys.argv
    os.makedirs(CACHE + '/h', exist_ok=True); os.makedirs(CACHE + '/laz', exist_ok=True)
    ept = json.loads(get(BASE + 'ept.json', CACHE + '/ept.json'))
    b = ept['bounds']
    hier = {}
    def load_h(key):
        hier.update(json.loads(get(BASE + 'ept-hierarchy/' + key + '.json', f'{CACHE}/h/{key}.json')))
    load_h('0-0-0-0')
    def nb(d, x, y, z):
        s = (b[3] - b[0]) / 2 ** d
        return b[0] + x * s, b[1] + y * s, b[0] + (x + 1) * s, b[1] + (y + 1) * s
    want, stack = [], [(0, 0, 0, 0)]
    while stack:
        d, x, y, z = stack.pop()
        key = f'{d}-{x}-{y}-{z}'
        if key not in hier: continue
        x0, y0, x1, y1 = nb(d, x, y, z)
        if x1 < BX0 or x0 > BX1 or y1 < BY0 or y0 > BY1: continue
        if hier[key] == -1: load_h(key)
        if hier[key] > 0: want.append((key, hier[key]))
        if d < depth:
            for dx in (0, 1):
                for dy in (0, 1):
                    for dz in (0, 1): stack.append((d + 1, 2 * x + dx, 2 * y + dy, 2 * z + dz))
    tot = sum(c for _, c in want)
    print(f'{len(want)} nodes, {tot / 1e6:.1f} M points (some outside bbox) to depth {depth}')
    if dry: return
    def fetch(kc):
        get(BASE + 'ept-data/' + kc[0] + '.laz', f'{CACHE}/laz/{kc[0]}.laz'); return kc
    done = 0
    with cf.ThreadPoolExecutor(12) as ex:
        for _ in ex.map(fetch, want):
            done += 1
            if done % 50 == 0: print(done, '/', len(want), flush=True)
    json.dump([k for k, _ in want], open(f'{CACHE}/nodes.json', 'w'))
    print('done')

if __name__ == '__main__': main()
