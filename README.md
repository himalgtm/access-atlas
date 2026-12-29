# AccessAtlas

**How many people would lose access to a nearby hospital if one facility closed?** AccessAtlas lets you test that question across North Texas, inspect the affected neighborhoods and compare potential locations for an additional hospital.

[Open AccessAtlas](https://himalgtm.github.io/access-atlas/) · [Compare four counties](https://himalgtm.github.io/access-atlas/#region) · [Architecture and methods](docs/ARCHITECTURE.md)

![Regional map showing the share of each census tract within five miles of a sampled hospital](docs/region.png)

## A scenario to try

[Simulate a closure in Aubrey](https://himalgtm.github.io/access-atlas/#access?closed=670062). With all 19 sampled hospitals available, 825,194 Denton County residents are within a modeled 15-minute drive. Removing Baylor Scott & White Emergency Hospital reduces that estimate to 758,819. The pink dots identify blocks accounting for the **66,375 residents** who lose coverage under this scenario.

![Denton County drive-time analysis under a simulated hospital closure](docs/access.png)

Choose **Reset** to restore the baseline. Try 30 minutes to see how sensitive the estimate is to the threshold. Use the chain icon to copy the scenario link, or export a CSV to inspect the underlying counts.

## Four ways to explore access

| View | Question | Scope |
|---|---|---|
| [Access](https://himalgtm.github.io/access-atlas/#access) | Which blocks depend on one hospital? | Denton County, 9,555 populated blocks and 181,545 modeled trips |
| [Equity](https://himalgtm.github.io/access-atlas/#equity?metric=income) | How do coverage gaps differ across neighborhoods? | 193 tracts grouped by ACS income, age, disability or vehicle availability |
| [Site finder](https://himalgtm.github.io/access-atlas/#sites) | Where would one more site reach the most additional residents? | 193 representative points evaluated at four radii |
| [Region](https://himalgtm.github.io/access-atlas/#region) | How does proximity compare across four counties? | Collin, Dallas, Denton and Tarrant, covering 69,904 populated blocks and 1,507 tracts |

| Neighborhood comparison | Single-site screening |
|---|---|
| ![Tract income and access gaps](docs/equity.png) | ![Five-mile candidate near Justin](docs/siting.png) |

**Regional coverage** uses straight-line distances to 66 located hospitals. At five miles, 5,630,139 of 6,695,066 residents fall inside the radius. Five eligible records lacked reliable coordinates. Sites beyond the four counties are excluded. The Denton pilot uses a separate 19-site sample that includes neighboring hospitals. Only the pilot has modeled drive times.

## Engineering

React and TypeScript render the dashboard using MapLibre GL JS and SVG. Python and GeoPandas prepare the geographies. OSRM supplies the directional travel matrix. A local PostGIS workflow checks the straight-line model. Vite packages the app and data for GitHub Pages.

[Architecture](docs/ARCHITECTURE.md) · [Routing](routing/README.md) · [Regional pipeline](pipeline/REGION.md) · [Equity calculations](pipeline/EQUITY.md) · [Spatial SQL](db/README.md) · [Mobile preview](docs/mobile.png)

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
Project into EPSG:32614. One mile equals 20 display units. Keep the two nearest sites by Euclidean distance for each block. On removal, substitute the runner-up where the first choice was removed. Count a loss only when the first distance is at or below the radius and the second exceeds it. Tests independently recompute coverage across all 76 scenarios. CSV distances are rounded after classification. Import GEOIDs as text.

This is a sensitivity analysis for a selected sample. Omissions can inflate estimated gaps and closure impacts. Treating specialty hospitals as equivalent can overstate general access. Population is fixed at 2020 levels. There is no claim about actual emergency coverage, staffing, care quality, or present-day travel times.

## Optional PostGIS analysis

See [the database guide](db/README.md) for local Docker setup, spatial SQL, straight-line scenario validation and tract-level reports.

## Equity view

Compare access across 193 tracts by income, vehicle availability, age or disability. See [sources, interpretation and rebuild instructions](pipeline/EQUITY.md).

## Hospital markers and Site finder

The county boundary defines the population studied. The 19 sampled hospitals include 8 points within the displayed county polygon and 11 outside. The latter are hidden by default. Turn on Layers → Nearby hospitals to see the broader service area. Filled H markers indicate local sites, outlined H markers indicate nearby sites and a red × marks a simulated closure. Search and closure selection can reveal an individual site. Zoom in on the badge in Denton to separate three closely spaced sites. Marker visibility never changes the calculation. With the current matrix, 104,290 county residents have a modeled 15-minute option only outside the boundary.

Site finder evaluates a discrete single-facility maximal covering problem. It starts from all 19 existing sites and counts additional residents within a straight-line radius of 3, 5, 10 or 15 miles. No closure is applied while using this view. Each of the 193 candidates is the populated block point within its tract and the mapped county nearest the tract's population-weighted center. Block GEOID breaks distance ties. For each candidate, sum the 2020 population of blocks beyond the baseline radius and inside or on the proposed circle. Rank by that gain and then by tract GEOID. The top five are interactive and Site CSV contains all 193 alternatives with WGS84 coordinates. Place labels indicate the nearest named map label, which may be in a different municipality.

These points are for exploratory screening. A block point may be unsuitable or unavailable for development. Drive-time analysis would require routing to each new destination. Results exclude parcel constraints, capacity and construction costs. Do not add the gains of different alternatives as the populations may overlap.
