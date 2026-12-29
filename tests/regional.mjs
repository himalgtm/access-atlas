import test from "node:test";
import assert from "node:assert/strict";
import { region, compare, regionalCsv } from "../src/regional.ts";
test("regional hospitals and tracts have unique identifiers", () => {
  assert.equal(new Set(region.sites.map((s) => s.id)).size, 66);
  assert.equal(new Set(region.tracts.map((t) => t.id)).size, 1507);
  assert.ok(region.tracts.every((t) => t.pop > 0 && t.d.startsWith("M")));
});
for (const [i, n] of region.radii.entries())
  test("all 66 regional closures reconcile at " + n + " mi", () => {
    const base = compare(i, "", "");
    assert.deepEqual(
      base.areas.map((a) => a.pop),
      [6695066, 1064465, 2613539, 906422, 2110640],
    );
    assert.equal(base.current.covered, [3724167, 5630139, 6614476, 6680841][i]);
    for (const s of base.sites) {
      const m = compare(i, s.id, "");
      assert.equal(m.current.lost, s.loss);
      assert.equal(m.current.covered + s.loss, base.current.covered);
      assert.equal(
        m.current.covered,
        m.areas.slice(1).reduce((sum, a) => sum + a.covered, 0),
      );
      assert.ok(m.visible.every((t) => t.covered >= 0 && t.covered <= t.pop));
    }
  });
test("county filters preserve cross-county service and CSV rows", () => {
  const all = compare(1, "450723", "");
  assert.equal(all.current.lost, 209771);
  for (const a of all.areas.slice(1)) {
    const m = compare(1, "450723", a.name);
    assert.deepEqual(a, m.current);
    assert.equal(
      regionalCsv(m).split("\n").length,
      1 + all.visible.filter((t) => t.county === a.name).length,
    );
  }
});
