import test from "node:test";
import assert from "node:assert/strict";
import data from "../src/data.json" with { type: "json" };
import { local, rank, siteCSV } from "../src/siting.ts";
import { driveTimes } from "../src/travel.ts";
import { prepare, simulate } from "../src/model.ts";
const rows = prepare(data.blocks, data.sites);
test("cross-county coverage remains part of access", () => {
  const inside = data.sites.map(local);
  assert.equal(inside.filter(Boolean).length, 8);
  assert.equal(
    driveTimes.reduce(
      (n, r, i) =>
        n +
        (Math.min(...r) <= 9000 && r.every((t, j) => !inside[j] || t > 9000)
          ? rows[i].pop
          : 0),
      0,
    ),
    104290,
  );
});
for (const [radius, expected] of [
  [3, 62741],
  [5, 30415],
  [10, 11882],
  [15, 248],
])
  test("recompute all proposed gains at " + radius + " mi", () => {
    const { results, base, total } = simulate(rows, radius, "");
    const list = rank(results, radius);
    assert.equal(new Set(list.map((c) => c.geoid)).size, 193);
    assert.equal(list[0].gain, expected);
    assert.equal(siteCSV(list, radius, base).split("\n").length, 194);
    for (const [i, c] of list.entries()) {
      assert.ok(local(c) && c.id.startsWith(c.geoid));
      assert.ok(!i || list[i - 1].gain >= c.gain);
      const covered = rows.reduce(
        (n, b) =>
          n +
          (Math.min(b.first.cost, Math.hypot(b.x - c.x, b.y - c.y) / 20) <=
          radius
            ? b.pop
            : 0),
        0,
      );
      assert.equal(covered, base + c.gain);
      assert.ok(covered <= total);
    }
  });
