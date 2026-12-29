-- Staging tables are temporary. The caller owns the transaction.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS atlas;
CREATE TABLE IF NOT EXISTS atlas.blocks (
  geoid text PRIMARY KEY CHECK (geoid ~ '^48121[0-9]{10}$'),
  population integer NOT NULL CHECK (population > 0),
  geom geometry(Point,32614) NOT NULL
);
CREATE TABLE IF NOT EXISTS atlas.hospitals (
  cms text PRIMARY KEY CHECK (cms ~ '^[0-9]{6}$'),
  name text NOT NULL,
  city text NOT NULL,
  geom geometry(Point,32614) NOT NULL
);
CREATE INDEX IF NOT EXISTS blocks_location ON atlas.blocks USING gist (geom);
CREATE INDEX IF NOT EXISTS hospital_location ON atlas.hospitals USING gist (geom);
-- Reverse the display transformation in pipeline/build.py. All distances are in meters.
CREATE OR REPLACE FUNCTION atlas.location(x float8,y float8)
RETURNS geometry LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
 SELECT ST_SetSRID(ST_MakePoint(649000+x*80.4672,3701000-y*80.4672),32614);
$$;
TRUNCATE atlas.blocks,atlas.hospitals;
INSERT INTO atlas.blocks
SELECT b->>3,(b->>2)::int,atlas.location((b->>0)::float8,(b->>1)::float8)
FROM snapshot, LATERAL jsonb_array_elements(doc->'blocks') AS a(b);
INSERT INTO atlas.hospitals
SELECT h->>'id',h->>'name',h->>'city',atlas.location((h->>'x')::float8,(h->>'y')::float8)
FROM snapshot, LATERAL jsonb_array_elements(doc->'sites') AS a(h);
ANALYZE atlas.blocks;
ANALYZE atlas.hospitals;

-- One row per populated block per radius. A single covering site means
-- closing that site moves the entire block outside the radius.
CREATE MATERIALIZED VIEW IF NOT EXISTS atlas.coverage AS
SELECT r.mi,b.geoid,b.population,count(h.cms)::int AS sites,
       CASE WHEN count(h.cms)=1 THEN min(h.cms) END AS sole_cms
FROM atlas.blocks b CROSS JOIN (VALUES(3),(5),(10),(15)) r(mi)
LEFT JOIN atlas.hospitals h ON ST_DWithin(b.geom,h.geom,r.mi*1609.344)
GROUP BY r.mi,b.geoid,b.population WITH NO DATA;
REFRESH MATERIALIZED VIEW atlas.coverage;
CREATE UNIQUE INDEX IF NOT EXISTS coverage_key ON atlas.coverage(mi,geoid);

CREATE OR REPLACE VIEW atlas.closures AS
WITH baseline AS (
 SELECT mi,sum(population) AS residents,sum(population) FILTER(WHERE sites>0) AS covered
 FROM atlas.coverage GROUP BY mi
), loss AS (
 SELECT mi,sole_cms,sum(population) AS lost FROM atlas.coverage WHERE sites=1 GROUP BY mi,sole_cms
)
SELECT b.mi,h.cms,h.name,h.city,b.residents,b.covered,coalesce(l.lost,0) AS lost,
       b.covered-coalesce(l.lost,0) AS remaining
FROM baseline b CROSS JOIN atlas.hospitals h
LEFT JOIN loss l ON l.mi=b.mi AND l.sole_cms=h.cms;

CREATE OR REPLACE VIEW atlas.tracts AS
SELECT mi,left(geoid,11) AS tract_geoid,sum(population) AS residents,
 coalesce(sum(population) FILTER(WHERE sites=0),0) AS outside,
 coalesce(sum(population) FILTER(WHERE sites=1),0) AS single_site,
 coalesce(sum(population) FILTER(WHERE sites>=2),0) AS multiple_sites
FROM atlas.coverage GROUP BY mi,left(geoid,11);

DO $checks$
BEGIN
 IF (SELECT count(*) FROM atlas.blocks) <> 9555 OR
    (SELECT sum(population) FROM atlas.blocks) <> 906422 OR
    (SELECT count(*) FROM atlas.hospitals) <> 19 OR
    (SELECT count(*) FROM atlas.coverage) <> 38220 OR
    (SELECT count(*) FROM atlas.closures) <> 76 THEN
   RAISE EXCEPTION 'Unexpected Denton snapshot totals';
 END IF;
 IF EXISTS (
    SELECT 1 FROM atlas.closures c FULL JOIN expected e USING(mi,cms)
    WHERE c.covered IS DISTINCT FROM e.baseline OR c.lost IS DISTINCT FROM e.loss
 ) THEN RAISE EXCEPTION 'PostGIS and TypeScript disagree'; END IF;
 IF EXISTS (SELECT 1 FROM atlas.tracts WHERE residents<>outside+single_site+multiple_sites)
 THEN RAISE EXCEPTION 'Tract totals disagree'; END IF;
END $checks$;
