import test from "node:test";
import assert from "node:assert/strict";
import { analyze, indicators, tractCSV } from "../src/equity.ts";
import { timeRows } from "../src/travel.ts";
import { simulate, prepare } from "../src/model.ts";
import data from "../src/data.json" with { type: "json" };
const distance = prepare(data.blocks, data.sites);
test("ACS indicators cover all 193 tracts and keep top-coded values", () => {
  const a = analyze(simulate(timeRows, 15, "").results, "income");
  assert.equal(a.index.size, 193);
  assert.equal(a.rows.filter((t) => t.capped).length, 2);
  assert.equal(a.index.get("48121020109").income, 206484);
  assert.equal(a.index.get("48121020109").vehicle, 2.63235);
  for (const t of a.rows) {
    assert.ok(t.pop > 0 && t.geometry.coordinates.length > 0);
    for (const m of ["vehicle", "senior", "disability"])
      assert.ok(t[m] >= 0 && t[m] <= 100);
  }
});
for (const m of indicators)
  test("tract totals reconcile for " + m, () => {
    for (const [rows, threshold, closed] of [
      [timeRows, 15, ""],
      [timeRows, 15, "670062"],
      [distance, 5, "670062"],
      [timeRows, 45, ""],
    ]) {
      const sim = simulate(rows, threshold, closed);
      const a = analyze(sim.results, m);
      assert.deepEqual(
        a.groups.map((g) => g.count),
        [49, 48, 48, 48],
      );
      assert.ok(a.rows.every((t, i) => !i || t[m] >= a.rows[i - 1][m]));
      assert.equal(
        a.groups.reduce((n, g) => n + g.pop, 0),
        sim.total,
      );
      assert.equal(
        a.groups.reduce((n, g) => n + g.outside, 0),
        sim.total - sim.base + sim.lost,
      );
      assert.equal(
        a.rows.reduce((n, t) => n + t.lost, 0),
        sim.lost,
      );
      assert.equal(
        tractCSV(a, rows === distance ? "mi" : "min", threshold, closed).split(
          "\n",
        ).length,
        194,
      );
    }
  });
