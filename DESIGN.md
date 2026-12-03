# DAWG DAZE — a University of Washington (Seattle) campus game

Unofficial fan project. Not affiliated with or endorsed by the University of Washington.

## Answers (Step 0)

1. **Campus:** University of Washington, Seattle — plus University Way NE ("The Ave") and the U District
   apartment blocks west and north of campus (user follow-up: "make sure to capture the ave of UW, University Way
   Northeast, colloquially The Ave, and the major apartment buildings and etc of it as well").
2. **Most important buildings / places (user's words + research):** "all of the important buildings from UW, the
   quad, the drumheller fountain, red square, etc." Resolved list, most important first:
   Red Square (Central Plaza) · Suzzallo Library · Drumheller Fountain + Rainier Vista (with Mount Rainier) ·
   The Quad (Yoshino cherry trees, Savery/Raitt/Miller/Smith/Gowen) · Denny Hall · Husky Stadium ·
   Odegaard Library · Kane Hall · Meany Hall · Gerberding Hall · Broken Obelisk · Sylvan Grove columns ·
   Husky Union Building · Bill & Melinda Gates Center / Paul G. Allen Center · Burke Museum · Henry Art Gallery ·
   Mary Gates Hall · Hec Edmundson Pavilion · The Ave (University Way NE) and its apartments.
   Later additions from the user (verbatim): "make sure to consider uvilllage and trailside apartments and the other
   north and eastern parts of campus, including the massive computer parking lot, the football stadium, basketball
   stadium and ballpark asw! don't forget montlake hospital and the cut going out into lake washington!" ·
   "ensure to capture all dining halls, restaruants and etc through the town" · "make sure to capture greek row and
   the famous greeks asw north of 45th". → University Village, Trailside, E1 lot, Husky Stadium, Hec Ed / Alaska
   Airlines Arena, Husky Ballpark, UW Medical Center–Montlake, Montlake Cut + Bridge, all OSM food POIs (238) incl.
   Local Point, Center Table, By George, Cultivate, Husky Grind, Orin's Place, District Market, and 35 named Greek
   Row chapter houses.
3. **Look and feel (verbatim):** "make it look and feel like a ps2/ps3 version of a game."
4. **What the player does (verbatim):** "player should be able to roam around, go to buildings, get info about it
   and interact with NPCs powered on decision models."
5. **Only UW has (verbatim):** "UW has the huskies, dubs the dog, and more!"
6. **Phones:** yes ("support mobile").
7. **Host:** run locally for now; publishing later.

## Reading of the art direction

PS2/PS3-era open-world look, not modern PBR:
- Low internal resolution, upscaled: **PS2 mode** = 448-480 lines, nearest upscale, 4x4 ordered dither, ~5-6 bits
  per channel; **PS3 mode** = 720 lines, linear upscale, soft bloom, slightly warm filmic grade, light vignette.
- Gouraud (per-vertex) two-tone lighting, hue-keeping shade, blob shadows under characters, no shadow maps.
- Small chunky procedural textures (64-128 px brick, stone, concrete, siding, leaf cards) with bilinear filtering.
- Crossed alpha-cutout "card" trees, low-poly characters (~300-600 tris), heavy linear distance fog to the
  horizon colour, a painted backdrop: Mount Rainier at its real bearing down Rainier Vista.
- Menu UI in the style of a 2000s console game: bold italic sans, chrome/glass panels, big button prompts.

### Palette (hex)

| Use | Hex |
|---|---|
| UW purple (accent, UI, banners, clothes) | `#4b2e83` |
| UW gold / metallic (accent) | `#b7a57a` |
| Red Square brick paving | `#9a4b3c` / dark `#6e3328` |
| Collegiate Gothic brick (Quad, Savery, Raitt) | `#a0583f` / trim cast stone `#d9cdb2` |
| Suzzallo / Gerberding cast stone | `#cdbf9f` .. `#e0d6bd` |
| Brutalist concrete (Kane, Odegaard) | `#a9a59c` .. `#c4c0b6` |
| Slate roofs | `#4f565e` |
| Copper roofs (verdigris) | `#5f9c88` |
| PNW lawn | `#5f8f3e` |
| Douglas fir / conifer | `#2f4f35` |
| Yoshino cherry blossom | `#f4c9d6` |
| Lake / Drumheller water | `#3f6c80` |
| Ave roadway (concrete, per photos) | `#9c9a94` |
| Sky noon top / horizon | `#5d8fc9` / `#c9d7e2` (Seattle haze) |

Light: soft Seattle sun, cool blue-grey shade, hazy horizon; golden hour amber; night deep blue with warm windows
and street lamps. Optional drizzle.

## World

- Origin: Red Square, lat 47.65605, lon -122.30965. +x east, +z south. 1 unit = 1 m.
- Core bbox (S, W, N, E): 47.6425, -122.3225, 47.6690, -122.2830 (campus + The Ave + U District to ~NE 52nd,
  UVillage, E1, Union Bay, Montlake Cut).
- Terrain bbox: 47.6280, -122.3450, 47.6820, -122.2550. DEM: AWS Terrain Tiles (USGS 3DEP-derived), 4 m grid.
- Mount Rainier: 46.8529, -121.7604 — drawn as a scaled backdrop at its true bearing.

## Mechanics

- Walk / sprint / jump, third-person camera. Phones: left stick, drag to look, buttons.
- **Building info:** walk up to any building → prompt → info card (name, type, year, floors, research notes for
  landmarks). Full map with waypoints.
- **NPCs with decision models:** students, staff and visitors run a utility AI (needs: energy, hunger, social,
  study, fun; daily schedule; personality) choosing goals on campus and pathing on the real footpath graph.
  Talking uses a dialogue decision tree driven by their state, mood and rapport with you; you can see *why* they
  chose what they're doing.
- **Signature: Dubs.** Dubs II, the Alaskan Malamute mascot, roams campus with his own decision model (follow,
  sniff, nap, greet, chase ducks at Drumheller, fetch). Whistle to call him, pet him, throw a ball.
- **Husky Passport:** stamps for visiting landmarks. Traditions: the four columns of Sylvan Grove (LIFE),
  Purple Friday (NPCs wear purple on real Fridays), Drumheller ducks, cherry blossoms on the Quad.

## Devices / host

Desktop + phone. Local only for now (`npm start`), publishing later.
