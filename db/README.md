# AccessAtlas spatial analysis

This optional local database reproduces the static dashboard's 2020 Denton County population estimates against the same 19 selected hospital records. It does not change GitHub Pages or require a hosted database.

## Run

Start Docker Desktop with Linux containers and use a current Docker Compose v2. Use Node 22.14 or 24 in the repository root. No Python packages or local PostgreSQL installation are required.

```powershell
node --experimental-strip-types db/run.mjs
```

The script creates a password in the ignored .atlas-db directory on first use, starts PostgreSQL 17 with PostGIS 3.5, loads src/data.json, and compares all 76 closures against src/model.ts. The first run pulls the image. The container publishes no host port. Do not share the password file or commit that directory. Keep it with the persistent Docker volume.

Each run replaces the two atlas input tables transactionally and refreshes the coverage materialized view. Keep manual edits in other tables. The script aborts on a mismatch. Run the same command to refresh.

## Explore

```powershell
docker compose exec db psql -U atlas -d accessatlas
```

Inside psql, run the following queries. Type \q to leave.

```sql
SELECT name,covered,lost,remaining
FROM atlas.closures WHERE mi=5 ORDER BY lost DESC LIMIT 5;

SELECT tract_geoid,residents,outside,single_site,multiple_sites
FROM atlas.tracts WHERE mi=5 ORDER BY outside DESC LIMIT 10;

SELECT cms,name,ST_AsText(ST_Transform(geom,4326)) AS wgs84
FROM atlas.hospitals ORDER BY name;
```

Stop the database with `docker compose stop db`. The named volume persists. For a separate, dedicated local PostgreSQL 17 test instance with PostGIS installed, psql on PATH, an atlas role with extension privileges and an accessatlas database, append `--native` to the node command. This bypasses Docker and honors PGHOST and PGPORT.

## Reports

The script writes two CSV files to .atlas-db. Import the identifiers as text. Each radius is a separate scenario. Do not sum population across radii.

- closures.csv contains 19 single-site closures at each of four radii. Covered is baseline coverage. Lost counts residents whose sole site at that radius was removed. Remaining is covered minus lost.
- tracts.csv groups populated blocks by the first 11 GEOID digits. The three mutually exclusive counts are outside (zero sites), single_site (one), and multiple_sites (two or more). These sum to the tract population.

All points are reconstructed in EPSG:32614 using the inverse of pipeline/build.py's display transform. ST_DWithin counts sites at or inside the threshold in meters (one mile equals 1609.344 m). Both geometry columns have GiST indexes. Each block's Census internal point represents all its residents. Results reflect the selected facility sample, including specialty hospitals and potentially overlapping campuses. This is a straight-line model. It does not measure road travel time or actual emergency service availability.
