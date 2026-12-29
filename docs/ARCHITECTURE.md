# How AccessAtlas calculates coverage

AccessAtlas separates expensive data preparation from the queries a visitor runs. GitHub Pages serves a static app. All scenario calculations run in the browser, so exploring the default maps and exporting results needs no API key or backend.

```mermaid
flowchart LR
  B[Census blocks] --> P[Python and GeoPandas]
  H[CMS hospital crosswalk] --> P
  A[ACS tables and TIGER tracts] --> P
  P --> D[Denton block and tract data]
  P --> R[Regional coverage summaries]
  D --> O[OSRM car routing]
  N[OpenStreetMap roads] --> O
  O --> M[Block to hospital matrix]
  D --> Q[PostGIS validation]
  D --> V[Vite production build]
  M --> V
  R --> V
  V --> G[GitHub Pages]
  G --> U[React and TypeScript]
  U --> L[MapLibre and SVG maps]
  U --> C[CSV exports]
```

## Two geographic scopes

The Denton pilot assigns 906,422 residents to 9,555 populated Census block internal points. A trip can end across a county line. The 19 selected hospital records include 11 points outside the county. The **Nearby hospitals** layer only changes marker visibility.

The regional comparison uses a separate sample of 66 geocoded hospitals across Collin, Dallas, Denton and Tarrant counties. All 69,904 populated blocks contribute to the regional totals. Selecting one county limits the residents counted while preserving options across the four counties. Results from the two samples are not interchangeable.

## Query paths

| View | Inputs and calculation | Export |
|---|---|---|
| Access | Scan 19 costs per block and keep the two cheapest options. If the nearest closes, use the second. Count residents within the chosen limit. | One row per populated Denton block |
| Equity | Match blocks to tracts by GEOID. Rank tracts by an ACS estimate, then divide total residents outside by total residents in each group. | 193 Denton tracts |
| Site finder | Test each of 193 representative points against currently uncovered blocks. Rank the single-site alternatives by additional residents reached. | All candidates with WGS84 coordinates |
| Region | Store each tract's baseline and population served solely by each hospital at four radii. Subtract the selected loss from that baseline. | Tracts in the selected geography |

For example, a block with travel times of 9 and 17 minutes loses coverage when the first site closes at a 15-minute threshold. A block with times of 9 and 15 minutes remains covered because the limit is inclusive. The two-option shortcut is valid for **one simultaneous closure**. More closures require a different lookup.

## Performance and validation

- The two-site scan uses constant working space per block. Strict comparisons keep the first hospital in source order on ties. Tests compare both selected costs and IDs against a full stable sort across all blocks, for both measures.
- The Denton map keeps geometry fixed and skips block uploads when classifications match. Tract shading depends on the indicator alone. Regional tract paths are reused when a visitor inspects a tract or toggles markers.
- The regional Python build checks 264 closure totals directly against its block distance matrix. Browser model tests check that tract totals, county totals and exported results reconcile. The optional PostGIS workflow validates 76 straight-line Denton scenarios.
- The URL fragment records the view, threshold and applicable filters. Only known values are accepted. It excludes map position, theme and transient selections. The share button appears on hosted pages and localhost.
- Vite embeds the default map data, code and font in one HTML file. Optional street and satellite layers contact their respective tile providers and expose the viewport. No user location is required.

## Reproducing the data

Use Python 3.12 and install `pipeline/requirements.txt`. Run `python pipeline/build.py` before rebuilding the [equity layer](../pipeline/EQUITY.md) or [routing matrix](../routing/README.md). Follow the [regional guide](../pipeline/REGION.md) to generate the independent four-county data. The [PostGIS guide](../db/README.md) covers local validation. Use the pinned snapshots when reproducing published counts.

## Interpretation

These estimates combine 2020 population, 2020–2024 ACS indicators and a later hospital snapshot. Neighborhood summaries cannot identify individual circumstances. A hospital record can represent a specialty facility or omit a campus. Results do not establish care quality, capacity, emergency response times or a feasible construction site. The five unmatched regional hospital records can inflate modeled gaps.
