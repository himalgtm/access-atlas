// A private loopback OSRM instance avoids public demo-server limits.
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { lngLat } from "../src/coordinates.ts";
import data from "../src/data.json" with { type: "json" };
const date = process.argv[2];
assert.match(
  date ?? "",
  /^\d{4}-\d\d-\d\d$/,
  "Supply the OSM snapshot date YYYY-MM-DD",
);
const point = (x, y) =>
  lngLat(x, y)
    .map((v) => v.toFixed(6))
    .join(",");
const origins = data.blocks.map(([x, y]) => point(x, y));
const destinations = data.sites.map((s) => point(s.x, s.y));
const encode = (items) => items.join(";");
const indices = (n, offset = 0) =>
  encode(Array.from({ length: n }, (_, i) => i + offset));
const rows = [],
  snap = [],
  siteSnap = [];
async function fetchOSRM(service, points, params) {
  const res = await fetch(
    "http://127.0.0.1:5199/" +
      service +
      "/v1/driving/" +
      encode(points) +
      "?" +
      params,
    { signal: AbortSignal.timeout(60000) },
  );
  const json = await res.json();
  assert.equal(json.code, "Ok", JSON.stringify(json).slice(0, 120));
  return json;
}
for (let i = 0; i < origins.length; i += 64) {
  const batch = origins.slice(i, i + 64);
  const r = await fetchOSRM(
    "table",
    [...batch, ...destinations],
    "sources=" +
      indices(batch.length) +
      "&destinations=" +
      indices(destinations.length, batch.length) +
      "&annotations=duration&generate_hints=false",
  );
  assert.equal(r.durations.length, batch.length);
  for (const row of r.durations) {
    assert.equal(row.length, destinations.length);
    assert.ok(
      row.every((v) => Number.isFinite(v) && v >= 0),
      "Unreachable pair. Inspect the network before publishing.",
    );
    rows.push(row.map((v) => Math.round(v * 10)));
  }
  snap.push(...r.sources.map((s) => Math.round(s.distance)));
  const offsets = r.destinations.map((s) => Math.round(s.distance));
  if (!i) siteSnap.push(...offsets);
  assert.deepEqual(offsets, siteSnap);
  if (i % 1280 === 0) console.log("Blocks processed", rows.length);
}
const matrix = {
  date,
  source: createHash("sha256")
    .update(JSON.stringify([data.blocks, data.sites]))
    .digest("hex"),
  cms: data.sites.map((s) => s.id),
  snap,
  siteSnap,
  deciseconds: rows.map((row) => row.join(" ")).join("\n"),
};
console.log(
  "snap max",
  Math.max(...snap),
  "over 500m",
  snap.filter((v) => v > 500).length,
  "site offsets",
  siteSnap,
);
writeFileSync(
  new URL("../src/drive.json", import.meta.url),
  JSON.stringify(matrix) + "\n",
);
