# DAWG DAZE

**▶ Play in your browser: https://phytonking.github.io/dawg-daze/**

![DAWG DAZE title screen over Red Square](og.jpg)

A free, unofficial PS2-style 3D University of Washington (Seattle) campus you can walk around: Red Square, Suzzallo, the Quad cherry blossoms, Drumheller Fountain, Husky Stadium, the Montlake Cut, UVillage and the Ave. Works on desktop and phones.


A walkable, 1:1, PS2/PS3-styled open world of the University of Washington (Seattle) campus and the U District —
Red Square, Suzzallo, the Quad, Drumheller Fountain and Rainier Vista, Husky Stadium, Hec Ed, the ballpark, the E1
lot, UW Medical Center, the Montlake Cut, The Ave, Greek Row and University Village. Walk around, get info on any
building, talk to students whose choices come from a visible decision model, and hang out with Dubs II.

Unofficial fan project. Not affiliated with or endorsed by the University of Washington.

## Run locally

```bash
npm install          # three.js, playwright (snapshots/checks), pngjs (DEM bake)
npm start            # http://localhost:5173
```

Phones on the same Wi-Fi can open `http://<your-computer's-LAN-IP>:5173`.

## Controls

| Desktop | Phone | Action |
|---|---|---|
| WASD / arrows, mouse (click to lock) | left stick, drag right side | move / look |
| Shift | push stick past the rim, or » | sprint |
| Space | ⤒ | jump |
| E | E | talk / pet Dubs / building info |
| 1–5 | tap | dialogue choices |
| Q | 🐾 | whistle for Dubs |
| F | ● | throw the ball (Dubs fetches) |
| M / Tab | ▦ | map (search food, UW dining, shops, Greek Row; click to set a waypoint) |
| P | — | Husky Passport (landmark stamps) |
| T / R | — | time +1 h / toggle Seattle drizzle |
| Esc | ≡ | pause menu, settings (PS2/PS3 look, quality, clock, season, people) |

## What's in the world

- 4,885 buildings from OpenStreetMap, ~330 of them restyled from current photos (Wikimedia Commons, Mapillary
  2023–26): `src/styles.js` (archetypes + named), `src/styles_local.js` (The Ave, U District),
  `src/styles_campus_w.js` / `src/styles_campus_e.js` (campus, by zone). Notes say which entries are photo-based
  and which are inferred.
- Hand-built landmarks (`src/landmarks/`): Suzzallo, Red Square, Drumheller Fountain, Denny Hall, Husky Stadium,
  Hec Ed + Husky Ballpark, Sylvan Grove, Montlake Bridge, Henry Art Gallery (1927 Gould + 1997 Gwathmey Siegel +
  Turrell Skyspace), PACCAR Hall, Meany Hall, the U District towers (The Standard), Ave signs and street dressing.
- Walkable footbridges and road bridges (University Bridge, 15th Ave NE footbridge, Portage Bay viaduct).
- Parked cars in the big lots (E1 etc.), 600+ storefront signs, lamp-lit nights, drizzle, seasons.

## How it is built

- `tools/fetch_osm.mjs` → OpenStreetMap via Overpass (buildings, roads, paths, land cover, trees, 600+ POIs).
- `tools/fetch_dem.mjs` → AWS Terrain Tiles (terrarium, USGS 3DEP-derived) resampled to a 4 m grid.
- `tools/lidar_fetch.py` + `tools/lidar_roofs.py` → USGS 3DEP lidar (King County 2021, QL1, from the public
  `usgs-lidar-public` Entwine bucket): per-building roof heights and roof form (flat / gable / hip, ridge bearing,
  pitch) into `data/cache/lidar_roofs.json`. Needs python3 with `laspy[lazrs]`, numpy, scipy; raw LAZ stays in the
  gitignored `data/cache/lidar/`. Hand-built landmarks and OSM 3D building parts keep their OSM heights.
- `tools/lidar_levels.py` → splits stepped roofs (podium + tower, setbacks) from the same 0.5 m lidar grid into
  height levels with clean polygons, written to `data/cache/lidar_levels.json`; `build_world` adds each upper level
  as a generated building part on top of the level below. Also needs shapely and scikit-image.
- `tools/build_world.mjs` → projects to local metres (origin: Red Square), simplifies, classifies buildings
  (UW, dorm, apartments, The Ave mixed-use, Greek Row, houses…), attaches POIs to buildings, bakes the footpath nav
  graph and packs `data/world.json.gz` + `data/height.u16.gz`.
- `src/` — plain ES modules + three.js r170, no build step:
  `buildings.js` (one facade shader, chunked), `terrain.js` (painted land cover), `sky.js` (Seattle solar position,
  time-of-day table, Mount Rainier backdrop), `post.js` (low internal resolution, glow, PS2 dither / PS3 grade),
  `npc.js` (utility-AI decision model), `dialog.js` (dialogue decision trees), `dubs.js` (Dubs + ducks),
  `landmarks/*.js` (hand-modelled landmarks).
- `npm run rebake` re-runs the bake from cached OSM/DEM; `npm run bake` refetches everything.
- `node tools/snap.mjs --x 0 --z 0 --yaw 1.57 --hour 11 --out labs/s.png` — snapshot any viewpoint.
- `node tools/check.mjs` — headless boot + play check (fails on console errors).
- `node tools/build_stops.mjs` → `data/stops.json`: OSM bus stops in the walkable area with their King County Metro
  stop ids (press E at a stop for live arrivals; live buses replace the simulated ones while the feed answers).

## Credits and licences

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The baked
  `data/world.json.gz` is a derivative database and is also ODbL.
- Transit data: King County Metro via [OneBusAway](https://onebusaway.org) (Puget Sound REST API): live bus
  positions and stop arrivals. The key is `OBA_KEY` in `src/transit.js` (`TEST` is OneBusAway's development key;
  request a production key from oba_api_key@soundtransit.org). Players can paste their own in Settings.
- Elevation: AWS Terrain Tiles / Mapzen (USGS 3DEP, public domain).
- Building heights and roof shapes: USGS 3D Elevation Program lidar, WA King County 2021 (public domain), via the
  USGS/AWS public Entwine point tiles.
- Street-level reference imagery: [Mapillary](https://www.mapillary.com) contributors (CC BY-SA 4.0), used only to
  research facade colours and layouts; no imagery is shipped. Image ids are noted in `src/styles_local.js`.
- Font: Chakra Petch (SIL OFL) via Google Fonts.
- three.js (MIT). Techniques after the campus-simulator skill (Stanford Simulator); no code or assets copied.
- Landmark details researched from public photos and pages (UW Magazine, UW Libraries, Wikipedia, Wikimedia
  Commons); no photos or third-party models are shipped.
