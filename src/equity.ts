import tracts from "./tracts.json" with { type: "json" };
import type { simulate } from "./model.ts";
export const titles = {
  income: "Median household income",
  vehicle: "Households without a vehicle",
  senior: "Residents age 65+",
  disability: "Residents with a disability",
};
export type Metric = keyof typeof titles;
export const indicators = Object.keys(titles) as Metric[];
export const palette = ["#e1ecf7", "#abc8e6", "#748bcc", "#51449b"];
export function label(t: (typeof tracts)[number], m: Metric) {
  return m === "income"
    ? "$" + t.income.toLocaleString("en-US") + (t.capped ? "+" : "")
    : t[m].toFixed(1) + "%";
}
export function analyze(
  results: ReturnType<typeof simulate>["results"],
  metric: Metric,
) {
  const ordered = [...tracts].sort(
    (a, b) => a[metric] - b[metric] || a.id.localeCompare(b.id),
  );
  const rows = ordered.map((t, i) => ({
    ...t,
    group: Math.floor((i * 4) / ordered.length),
    pop: 0,
    outside: 0,
    lost: 0,
  }));
  const index = new Map(rows.map((r) => [r.id, r]));
  for (const r of results) {
    const t = index.get(String(r.id).slice(0, 11));
    if (!t) throw Error("Unmatched block " + r.id);
    t.pop += r.pop;
    if (r.state !== 0) t.outside += r.pop;
    if (r.state === 2) t.lost += r.pop;
  }
  const groups = palette.map((color, i) => {
    const members = rows.filter((t) => t.group === i);
    const pop = members.reduce((s, t) => s + t.pop, 0);
    const outside = members.reduce((s, t) => s + t.outside, 0);
    return {
      color,
      pop,
      outside,
      rate: (100 * outside) / pop,
      count: members.length,
      range:
        label(members[0], metric) +
        " – " +
        label(members[members.length - 1], metric),
    };
  });
  return { rows, index, groups, metric };
}
export type Analysis = ReturnType<typeof analyze>;
export function tractCSV(
  a: Analysis,
  unit: string,
  limit: number,
  closed: string,
) {
  return [
    "tract_geoid,pop2020,unit,limit,closed_cms,baseline_outside,scenario_outside,newly_outside,scenario_outside_pct,acs_income_usd,acs_income_capped,acs_income_moe90,acs_zero_vehicle_pct,acs_65plus_pct,acs_disability_pct,ranked_by,quartile_low_to_high",
    ...a.rows.map((t) =>
      [
        t.id,
        t.pop,
        unit,
        limit,
        closed,
        t.outside - t.lost,
        t.outside,
        t.lost,
        ((100 * t.outside) / t.pop).toFixed(3),
        t.income,
        t.capped,
        t.incomeMoe ?? "",
        t.vehicle,
        t.senior,
        t.disability,
        a.metric,
        t.group + 1,
      ].join(","),
    ),
  ].join("\n");
}
