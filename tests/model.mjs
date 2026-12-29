import test from "node:test";
import assert from "node:assert/strict";
import data from "../src/data.json" with { type: "json" };
import { prepare, simulate } from "../src/model.ts";
const rows = prepare(data.blocks, data.sites);
test("population and site keys", () => {
  assert.equal(new Set(data.sites.map((s) => s.id)).size, 19);
  assert.equal(rows.length, 9555);
  assert.equal(simulate(rows, 5, "").total, 906422);
});
for (const radius of [3, 5, 10, 15])
  test("direct recomputation at " + radius + " miles", () => {
    const base = simulate(rows, radius, "");
    console.log(radius, base.base, Math.max(...Object.values(base.impact)));
    for (const s of data.sites) {
      const direct = rows.reduce(
        (sum, r) =>
          sum +
          (data.sites.some(
            (t) =>
              t.id !== s.id &&
              (r.x - t.x) ** 2 + (r.y - t.y) ** 2 <= (20 * radius) ** 2,
          )
            ? r.pop
            : 0),
        0,
      );
      const result = simulate(rows, radius, s.id);
      assert.equal(result.base - result.lost, direct);
      assert.equal(result.lost, base.impact[s.id] || 0);
    }
  });
import "./drive.mjs";
import "./equity.mjs";
import "./siting.mjs";
import "./regional.mjs";
import "./release.mjs";
