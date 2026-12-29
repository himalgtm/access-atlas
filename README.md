# AccessAtlas | Denton County pilot

Which single hospital removal would put the most residents beyond a given straight-line radius? This browser-based GIS prototype lets you compare 19 selected sites and four radii. No credentials, runtime network requests or server database are required.

## Run on Windows
Extract the folder to H:\GIS_Projects\access-atlas. Use Node.js 24 and PowerShell in that directory.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run dev
```

Open the localhost URL printed by Vite. For a portable offline copy run `npm.cmd run build` and open dist/index.html. The checked-in src/data.json is enough to run the app.

## Publish
Create an empty GitHub repository named access-atlas. Enable GitHub Pages with GitHub Actions as its source in Settings → Pages. With Git installed and your account signed in, substitute your username below.

```powershell
git init -b main
git add .
git commit -m "Build Denton County hospital proximity and closure pilot"
git remote add origin https://github.com/YOUR_USERNAME/access-atlas.git
git push -u origin main
```

Check the Actions deployment URL after the tests and build pass. If Pages settings become available only after pushing, enable them then rerun the workflow. Verify the site in a private browser before sharing.

## Data and reproducibility
- [Census TIGER/Line 2024](https://www2.census.gov/geo/tiger/TIGER2024/) supplies Texas 2020 blocks, Denton County primary and secondary roads, and water polygons. County FIPS 48121. All 9,555 populated blocks contribute their POP20 counts at internal points. Geometry simplification is for display only.
- [CMS Hospital General Information](https://data.cms.gov/provider-data/dataset/xubh-q36u), November 2026 release. Selected Texas records with Emergency Services = Yes. The build pins the source CSV and checks each ID.
- The manually curated pipeline/sites.csv stores [USGS Texas Structures](https://prd-tnm.s3.amazonaws.com/StagedProducts/Struct/GDB/STRUCT_Texas_State_GDB.zip) point identifiers matched by address and one [Census geocoder](https://geocoding.geo.census.gov/geocoder/) street estimate. Audit locations before expanding. Site 670346 lacked a verified match and is excluded. Specialty facilities are included. Distinct IDs may share nearby campuses. Points may overlap. Use the dropdown for all sites, including those beyond the frame.
- Optional rebuild with Python 3.12 and curl available on PATH. Run `python -m pip install -r pipeline/requirements.txt` then `python pipeline/build.py` from the root. The first run downloads roughly 420 MB. Remove cached raw files to refresh. The coordinate crosswalk is a fixed input.

## Calculation
Project into EPSG:32614. One mile equals 20 display units. Rank sites by Euclidean distance once per block. On removal, substitute the runner-up where the first choice was removed. Count a loss only when the first distance is at or below the radius and the second exceeds it. Tests independently recompute coverage across all 76 scenarios. CSV distances are rounded after classification. Import GEOIDs as text.

This is a sensitivity analysis for a selected sample. Omissions can inflate estimated gaps and closure impacts. Treating specialty hospitals as equivalent can overstate general access. Population is fixed at 2020 levels. There is no claim about actual emergency coverage, staffing, care quality, or present-day travel times.

## Next milestone
Audit campuses and adjacent counties, then construct a directed road travel-time matrix from block origins to hospital entrances. Validate unreachable routes, snapping distances, and samples crossing Lewisville Lake before reporting minute-based results. Keep straight-line proximity as a comparison.
