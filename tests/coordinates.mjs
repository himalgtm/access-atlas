import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lngLat, lines } from "../src/coordinates.ts";
import data from "../src/data.json" with { type: "json" };
test("all sites map to the original coordinates within one meter", () => {
  const rows = readFileSync(
    new URL("../pipeline/sites.csv", import.meta.url),
    "utf8",
  )
    .trim()
    .split("\n")
    .slice(1);
  assert.equal(rows.length, data.sites.length);
  for (const row of rows) {
    const [id, lon, lat] = row.split(",");
    const site = data.sites.find((s) => s.id === id);
    const [x, y] = lngLat(site.x, site.y);
    assert.ok(Math.hypot(lon - x, lat - y) < 0.000009, id);
  }
});
test("map lines and populated blocks transform inside Denton County bounds", () => {
  const pts = [
    ...data.blocks.map(([x, y]) => lngLat(x, y)),
    ...["water", "roads", "border"].flatMap((key) => lines(data[key]).flat()),
  ];
  assert.ok(pts.length > 9555);
  assert.ok(
    pts.every(
      ([lon, lat]) =>
        lon > -97.42 && lon < -96.81 && lat > 32.96 && lat < 33.45,
    ),
  );
});
