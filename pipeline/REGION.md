# Four-county hospital proximity model

This is a separate straight-line comparison. The Access, Equity and Site finder tabs retain the Denton pilot and its original hospital sample. OSRM drive times are available only for the Denton pilot.

## Sources and scope

- [2020 Census block population and internal points](https://www2.census.gov/geo/tiger/TIGER2024/TABBLOCK20/tl_2024_48_tabblock20.zip) cover 69,904 populated blocks and 6,695,066 residents. County totals are Collin 1,064,465, Dallas 2,613,539, Denton 906,422 and Tarrant 2,110,640.
- [TIGER/Line 2024 tracts](https://www2.census.gov/geo/tiger/TIGER2024/TRACT/tl_2024_48_tract.zip) are matched to the first 11 digits of each block GEOID. All 1,507 tracts have residents. Simplification at 65 meters affects the display only.
- [CMS Hospital General Information](https://data.cms.gov/provider-data/dataset/xubh-q36u), November 2026 snapshot. The filter uses the CMS county field, state TX, Acute Care Hospitals and Emergency Services equal to Yes. This includes specialty hospitals. A CMS record represents one point, which can miss satellite campuses.
- The pinned region-sites.csv crosswalk uses [USGS Structures](https://prd-tnm.s3.amazonaws.com/StagedProducts/Struct/GDB/STRUCT_Texas_State_GDB.zip) point identifiers matched by hospital address and [Census geocoder](https://geocoding.geo.census.gov/geocoder/) results. Geocoded addresses are approximate. Five records had no reliable match and are omitted, CMS IDs 670090, 670309, 670321, 670340 and 670346. Facilities beyond the four counties are excluded. Gaps can therefore be overstated, especially near the outer boundary. Adding omitted sites could also reduce the apparent impact of closures.

## Calculation

Project block and facility coordinates into UTM 14N. For each radius (3, 5, 10 or 15 miles) count an entire block if its internal point is within the radius of at least one of the 66 sites. The tract total is population weighted. A closure subtracts only blocks with that facility as their sole option. The county filter restricts residents and keeps all cross-county options. Color bins are 20 percentage points wide with the uppermost bin including 100%. A selected hospital may fall outside the zoomed map. The menu lists all sites in descending order of affected population.

These are screening scenarios based on historical population and a later facility snapshot. They cannot measure individual access, clinical suitability, travel times or current capacity.

## Reproduce

With Python 3.12, curl and the pipeline requirements installed, run `python pipeline/region.py` from the repository root. This downloads the pinned source files to raw/ and rebuilds src/region.json. The script checks the population totals, tract matches and all 264 closure losses against the block distance matrix. Run `npm test` and `npm run build`. The checked-in output supports offline analysis without Python.
