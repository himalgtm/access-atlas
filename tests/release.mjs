import test from "node:test";
import assert from "node:assert/strict";
import { readScenario, writeScenario } from "../src/scenario.ts";
import { prepare } from "../src/model.ts";
import { driveTimes } from "../src/travel.ts";
import data from "../src/data.json" with { type: "json" };
for (const hash of [
  "#access?closed=670062",
  "#equity?unit=mi&limit=10&metric=income&closed=450743",
  "#sites?limit=3&rank=4",
  "#region?limit=15&county=Dallas&closed=450723",
]) {
  test("reopen " + hash, () =>
    assert.equal(writeScenario(readScenario(hash)), hash),
  );
}
test("discard unknown filters and unsafe site ranks", () => {
  assert.equal(
    writeScenario(readScenario("#region?county=Other&closed=000000&limit=90")),
    "#region",
  );
  assert.equal(
    writeScenario(readScenario("#sites?rank=99&closed=450743")),
    "#sites",
  );
  assert.equal(writeScenario(readScenario("#unknown?limit=-1")), "#access");
});
test("keep source order for tied hospital distances", () => {
  const [r] = prepare(
    [[0, 0, 42, "a"]],
    ["a", "b", "c"].map((id) => ({ id, x: 5, y: 0 })),
  );
  assert.deepEqual([r.first.id, r.second.id], ["a", "b"]);
});
for (const matrix of [undefined, driveTimes]) {
  test(
    "two nearest match stable sort for all blocks in " +
      (matrix ? "minutes" : "miles"),
    () => {
      const results = prepare(data.blocks, data.sites, matrix);
      for (const [i, r] of results.entries()) {
        const ref = data.sites
          .map((s, j) => ({
            id: s.id,
            cost: matrix
              ? matrix[i][j] / 600
              : Math.hypot(r.x - s.x, r.y - s.y) / 20,
          }))
          .sort((a, b) => a.cost - b.cost);
        assert.deepEqual([r.first, r.second], ref.slice(0, 2));
      }
    },
  );
}
