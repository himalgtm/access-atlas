# AccessAtlas v0.6 | Driving accessibility

The dashboard reads a precomputed directional matrix in the browser. The default view shows a 15-minute limit. Select a block dot for the quickest modeled hospital among the selected sites. Removing a site substitutes the next quickest option. The straight-line tab keeps an independent threshold and the same closure.

## Results for this snapshot

| Driving limit | Residents inside | Residents outside | Largest loss under one closure |
|---|---:|---:|---:|
| 10 min | 631,269 | 275,153 | 80,962 |
| 15 min | 825,194 | 81,228 | 66,375 |
| 30 min | 902,882 | 3,540 | 5,807 |
| 45 min | 906,422 | 0 | 336 |

At 15 minutes the largest modeled loss follows removal of Baylor Scott & White Emergency Hospital (670062). The fastest modeled site and the closest straight-line site differ for 2,451 blocks representing 233,049 people. First-listed site wins exact ties. All figures use 2020 population and a selected November 2026 CMS sample. They do not indicate clinical suitability or actual emergency access.

## Data and assumptions

- Routing data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived travel matrix in src/drive.json is provided under ODbL 1.0. Texas extract from [Geofabrik](https://download.geofabrik.de/north-america/us/texas.html), replication 5016, 2026-12-28T21:21:02Z. Historical daily files may expire.
- OSRM v5.27.1, default car.lua, multi-level Dijkstra. Table durations follow car-profile route preferences and speeds. They include modeled turns and may use toll roads. They omit traffic, time from a block point to a road, walking, parking, ambulance dispatch and waiting. The endpoints approximate facilities and have not been surveyed at emergency entrances. Routes outside the regional extract are unavailable.
- Block origins are Census internal points. The 19 destinations include specialty hospitals. A block's entire population inherits that origin's value. Keep the original sample and date limitations in any published analysis.
- Times are stored as integer tenths of a second in block-major order. Each line has 19 entries ordered by CMS ID list in the file. The application compares unrounded costs to inclusive thresholds. The tests detect changes to the input snapshot. Regenerate the matrix when rebuilding data.json.
- All 181,545 pairs returned finite durations. No straight-line replacement was used. The export includes estimated distances in meters to matched road positions, rounded to the nearest meter. The largest site offset was 57 m. For 56 block points representing 3,571 residents the rounded offset exceeded 500 m, reaching 1,427 m. These remain in the denominator and are flagged in the inspector. The flag is a review heuristic.
- The 53 spot checks compare table durations with individual OSRM Route requests on the same graph. They cover all hospital columns, lake-area origins, and the largest offset. The maximum duration difference was zero seconds. This checks internal consistency, not agreement with observed driving conditions.

## Reproduction

Dashboard use only requires npm ci. Rebuilding the snapshot is optional. For a rebuild, use a Linux shell with osmium-tool 1.18, Docker and Node.js 22.14 or 24 in the repository root. Start from a fresh raw/osrm directory. Install npm dependencies first. These commands use the same OSRM tools and profile as the pilot.

```bash
set -e
mkdir -p raw/osrm
curl -fL https://download.geofabrik.de/north-america/us/texas/texas-261228.osm.pbf -o raw/osrm/texas.osm.pbf
osmium fileinfo raw/osrm/texas.osm.pbf
osmium extract -b -97.85,32.60,-96.35,33.85 -s complete_ways raw/osrm/texas.osm.pbf -o raw/osrm/dfw.osm.pbf
image=ghcr.io/project-osrm/osrm-backend:v5.27.1
docker run --rm -v "$PWD/raw/osrm:/data" "$image" osrm-extract -t 4 -p /opt/car.lua /data/dfw.osm.pbf
docker run --rm -v "$PWD/raw/osrm:/data" "$image" osrm-partition -t 4 /data/dfw.osrm
docker run --rm -v "$PWD/raw/osrm:/data" "$image" osrm-customize -t 4 /data/dfw.osrm
docker run --rm -p 127.0.0.1:5199:5000 -v "$PWD/raw/osrm:/data" "$image" osrm-routed --algorithm mld -t 4 /data/dfw.osrm
```

In another terminal at the project root, run these commands. For a newer source, use its actual snapshot date, update the published figures, and review new matches. A missing route stops generation. Investigate the extract and endpoint placement before replacing the published matrix.

```bash
node --experimental-strip-types routing/build.mjs 2026-12-28
node --experimental-strip-types routing/check.mjs
npm test
npm run build
```

The check produces raw/drive-closures.csv (one row per threshold and hospital with population counts) and raw/route-checks.csv (sample origins, destination CMS IDs, miles, seconds and offsets). Do not sum population across scenarios. Import identifiers as text. Stop the routing server after verification. PostGIS remains a separate straight-line check.
