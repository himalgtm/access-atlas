import data from "../src/data.json" with { type: "json" };
import { lngLat } from "../src/coordinates.ts";
import { driveTimes, timeRows, snap, siteSnap } from "../src/travel.ts";
import { prepare, simulate } from "../src/model.ts";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
mkdirSync("raw", { recursive: true });
const direct = prepare(data.blocks, data.sites);
const different = timeRows.filter((r, i) => r.first.id !== direct[i].first.id);
console.log(
  "Different first choice",
  different.length,
  different.reduce((sum, b) => sum + b.pop, 0),
);
console.log(
  "Snap QA",
  Math.max(...siteSnap),
  Math.max(...snap),
  snap.filter((s) => s > 500).length,
  timeRows.reduce((n, r, i) => n + (snap[i] > 500 ? r.pop : 0), 0),
);
const summary = ["minutes,cms,hospital,baseline,lost,remaining"];
for (const min of [10, 15, 30, 45]) {
  const b = simulate(timeRows, min, "");
  const sorted = [...data.sites].sort(
    (a, c) => (b.impact[c.id] || 0) - (b.impact[a.id] || 0),
  );
  console.log(
    min,
    b.base,
    b.total - b.base,
    sorted[0].id,
    sorted[0].name,
    b.impact[sorted[0].id] || 0,
  );
  for (const site of sorted) {
    const lost = b.impact[site.id] || 0;
    summary.push(
      [
        min,
        site.id,
        JSON.stringify(site.name),
        b.base,
        lost,
        b.base - lost,
      ].join(","),
    );
  }
}
writeFileSync("raw/drive-closures.csv", summary.join("\n") + "\n");
const coord = (x, y) =>
  lngLat(x, y)
    .map((n) => n.toFixed(6))
    .join(",");
const samples = [
  "block,lon,lat,cms,straight_miles,road_miles,table_seconds,route_seconds,origin_snap_m,site_snap_m",
];
const indices = new Set(
  data.sites.map((s, i) =>
    Math.floor(((i + 0.5) * timeRows.length) / data.sites.length),
  ),
);
// Add points near both shores of Lewisville Lake and a high-snap outlier.
for (const [lon, lat] of [
  [-96.94, 33.15],
  [-97.025, 33.15],
  [-96.975, 33.105],
  [-96.97, 33.166],
]) {
  let best = Infinity,
    index = 0;
  timeRows.forEach((r, i) => {
    const [x, y] = lngLat(r.x, r.y);
    const d = Math.hypot(lon - x, lat - y);
    if (d < best) {
      index = i;
      best = d;
    }
  });
  indices.add(index);
}
indices.add(snap.indexOf(Math.max(...snap)));
let sample = 0,
  delta = 0;
for (const i of indices) {
  const r = timeRows[i],
    origin = coord(r.x, r.y);
  const ids = new Set([
    sample++ % data.sites.length,
    data.sites.findIndex((s) => s.id === r.first.id),
    data.sites.findIndex((s) => s.id === direct[i].first.id),
  ]);
  for (const j of ids) {
    const site = data.sites[j];
    const url =
      "http://127.0.0.1:5199/route/v1/driving/" +
      origin +
      ";" +
      coord(site.x, site.y) +
      "?overview=false";
    const res = await (await fetch(url)).json();
    assert.equal(res.code, "Ok");
    const route = res.routes[0],
      secs = driveTimes[i][j] / 10;
    delta = Math.max(delta, Math.abs(route.duration - secs));
    samples.push(
      [
        r.id,
        origin,
        site.id,
        (Math.hypot(site.x - r.x, site.y - r.y) / 20).toFixed(3),
        (route.distance / 1609.344).toFixed(3),
        secs,
        route.duration,
        snap[i],
        siteSnap[j],
      ].join(","),
    );
  }
}
console.log(
  "Route pairs checked",
  samples.length - 1,
  "largest duration difference (seconds)",
  delta,
);
writeFileSync("raw/route-checks.csv", samples.join("\n") + "\n");
assert.ok(delta < 1);
