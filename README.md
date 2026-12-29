# AccessAtlas | North Texas hospital access

Open **Region** or load the app with `#region` to compare straight-line hospital coverage across Collin, Dallas, Denton and Tarrant counties. Select a county for a closer view, choose a tract to inspect, or simulate one closure. Use **Tract CSV** for the active geography. [Read the regional methods and limitations](pipeline/REGION.md).

## Denton County pilot

Which hospital closure would push the most residents beyond a 15-minute drive? AccessAtlas uses a local matrix of 181,545 OSRM travel times for 9,555 populated census blocks and 19 selected hospitals. Compare a single-site closure at 10, 15, 30 or 45 minutes with the original straight-line model. Click a block dot to inspect its estimate. The county view and the analysis work offline. Optional street and satellite imagery require an internet connection.

[Public demo](https://himalgtm.github.io/access-atlas/) · The demo follows the main branch.

## Run on Windows
Use Node.js 24 or 22.14 and PowerShell in the directory containing package.json.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run dev
```

Open the localhost URL printed by Vite. For a portable offline copy run `npm.cmd run build` and open dist/index.html. All data snapshots are checked in. No database or routing server is needed for the dashboard.

## Explore the map
Search the ten labeled places or 19 hospital records. Select a marker to see its potential impact. Choose **Simulate closure** to update the coverage percentage. **Reset** restores all hospitals. The menu also exposes overlapping sites. Use **Layers** to hide blocks or hospitals and inspect the basemap. With WebGL disabled, a simplified SVG map retains the sidebar simulation and CSV export.

MapLibre GL JS displays WGS84 coordinates converted by Proj4 from the original projected geometry. Analysis stays in the original coordinate system. Tests check site positions against the crosswalk and compare all 76 closure scenarios with direct recomputation.

- Streets use [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Observe the [tile policy](https://operations.osmfoundation.org/policies/tiles/). Use a hosted URL or localhost for this layer.
- Satellite uses [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020). This educational demo uses the [non-commercial viewing terms](https://cloudless.eox.at/documentation/license). Refer to the provider before commercial use.
- Optional tiles disclose the viewport to their provider. They are for orientation only and do not affect calculations. If unavailable, switch to County.

## Deployment
GitHub Actions installs locked dependencies, runs the tests and builds the single-file app on pushes to main. Review feature branches locally before merging. GitHub Pages must use GitHub Actions as its source.

## Data and reproducibility
- [Census TIGER/Line 2024](https://www2.census.gov/geo/tiger/TIGER2024/) supplies Texas 2020 blocks, Denton County primary and secondary roads, and water polygons. County FIPS 48121. All 9,555 populated blocks contribute their POP20 counts at internal points. Geometry simplification is for display only.
- [CMS Hospital General Information](https://data.cms.gov/provider-data/dataset/xubh-q36u), November 2026 release. Selected Texas records with Emergency Services = Yes. The build pins the source CSV and checks each ID.
- The manually curated pipeline/sites.csv stores [USGS Texas Structures](https://prd-tnm.s3.amazonaws.com/StagedProducts/Struct/GDB/STRUCT_Texas_State_GDB.zip) point identifiers matched by address and one [Census geocoder](https://geocoding.geo.census.gov/geocoder/) street estimate. Audit locations before expanding. Site 670346 lacked a verified match and is excluded. Specialty facilities are included. Distinct IDs may share nearby campuses. Points may overlap. Use the dropdown for all sites, including those beyond the frame.
- Optional rebuild with Python 3.12 and curl available on PATH. Run `python -m pip install -r pipeline/requirements.txt` then `python pipeline/build.py` from the root. The first run downloads roughly 420 MB. Remove cached raw files to refresh. The coordinate crosswalk is a fixed input.

## Drive-time model

The [routing guide](routing/README.md) explains how to rebuild the matrix, check road matching, and interpret the 53 route checks. Travel times use © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) via Geofabrik. No traffic, parking, or queue times are modeled. The map shows classified block points, not continuous isochrone polygons.

## Straight-line model
Project into EPSG:32614. One mile equals 20 display units. Rank sites by Euclidean distance once per block. On removal, substitute the runner-up where the first choice was removed. Count a loss only when the first distance is at or below the radius and the second exceeds it. Tests independently recompute coverage across all 76 scenarios. CSV distances are rounded after classification. Import GEOIDs as text.

This is a sensitivity analysis for a selected sample. Omissions can inflate estimated gaps and closure impacts. Treating specialty hospitals as equivalent can overstate general access. Population is fixed at 2020 levels. There is no claim about actual emergency coverage, staffing, care quality, or present-day travel times.

## Next milestone
Audit campus entrances, specialty facilities, adjacent counties and points with large road offsets. Compare static estimates with observed travel times before using the results for decisions.

## Optional PostGIS analysis

See [the database guide](db/README.md) for local Docker setup, spatial SQL, straight-line scenario validation and tract-level reports.

## Equity view

Compare access across 193 tracts by income, vehicle availability, age or disability. See [sources, interpretation and rebuild instructions](pipeline/EQUITY.md).

## Hospital markers and Site finder

The county boundary defines the population studied. The 19 sampled hospitals include 8 points within the displayed county polygon and 11 outside. The latter are hidden by default. Turn on Layers → Nearby hospitals to see the broader service area. Filled H markers indicate local sites, outlined H markers indicate nearby sites and a red × marks a simulated closure. Search and closure selection can reveal an individual site. Zoom in on the badge in Denton to separate three closely spaced sites. Marker visibility never changes the calculation. With the current matrix, 104,290 county residents have a modeled 15-minute option only outside the boundary.

Site finder evaluates a discrete single-facility maximal covering problem. It starts from all 19 existing sites and counts additional residents within a straight-line radius of 3, 5, 10 or 15 miles. No closure is applied while using this view. Each of the 193 candidates is the populated block point within its tract and the mapped county nearest the tract's population-weighted center. Block GEOID breaks distance ties. For each candidate, sum the 2020 population of blocks beyond the baseline radius and inside or on the proposed circle. Rank by that gain and then by tract GEOID. The top five are interactive and Site CSV contains all 193 alternatives with WGS84 coordinates. Place labels indicate the nearest named map label, which may be in a different municipality.

These points are for exploratory screening. A block point may be unsuitable or unavailable for development. Drive-time analysis would require routing to each new destination. Results exclude parcel constraints, capacity and construction costs. Do not add the gains of different alternatives as the populations may overlap.
