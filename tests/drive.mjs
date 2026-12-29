import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import data from "../src/data.json" with { type: "json" };
import snapshot from "../src/drive.json" with { type: "json" };
import { timeRows, driveTimes, snap, siteSnap } from "../src/travel.ts";
import { simulate } from "../src/model.ts";
test("matrix matches exact block and hospital order, coordinates and population", () => {
  assert.equal(
    snapshot.source,
    createHash("sha256")
      .update(JSON.stringify([data.blocks, data.sites]))
      .digest("hex"),
  );
  assert.equal(driveTimes.flat().length, 181545);
  assert.equal(snap.length, 9555);
  assert.equal(siteSnap.length, 19);
  assert.ok([...snap, ...siteSnap].every((n) => Number.isFinite(n) && n >= 0));
});
for (const min of [10, 15, 30, 45])
  test("all single closures match full OSRM matrix at " + min + " min", () => {
    const baseline = simulate(timeRows, min, "");
    const limit = min * 600;
    assert.equal(
      baseline.base,
      driveTimes.reduce(
        (n, row, i) => n + (Math.min(...row) <= limit ? data.blocks[i][2] : 0),
        0,
      ),
    );
    for (const [j, site] of data.sites.entries()) {
      const scenario = simulate(timeRows, min, site.id);
      let remaining = 0;
      for (const [i, times] of driveTimes.entries()) {
        let best = Infinity;
        for (let k = 0; k < times.length; k++)
          if (j !== k && times[k] < best) best = times[k];
        const r = scenario.results[i];
        assert.equal(r.nearest.cost, best / 600);
        assert.notEqual(r.nearest.id, site.id);
        if (best <= limit) remaining += r.pop;
      }
      assert.equal(remaining, baseline.base - scenario.lost);
      assert.equal(baseline.impact[site.id] || 0, scenario.lost);
    }
  });
