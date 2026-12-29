import source from "./region.json" with { type: "json" };
type Tract = {
  id: string;
  name: string;
  d: string;
  county: string;
  pop: number;
  stats: [number, Record<string, number>][];
};
export const region = source as unknown as {
  tracts: Tract[];
  areas: { name: string; d: string; bounds: number[] }[];
  sites: { id: string; city: string; name: string; pt: number[] }[];
  radii: number[];
  bounds: number[];
};
export function compare(index: number, closed: string, county: string) {
  const rows = region.tracts.map((t) => {
    const [baseline, loss] = t.stats[index];
    const lost = loss[closed] || 0;
    return { ...t, baseline, lost, covered: baseline - lost };
  });
  function sum(name: string) {
    let pop = 0,
      covered = 0,
      lost = 0;
    for (const t of rows)
      if (!name || name === t.county) {
        pop += t.pop;
        covered += t.covered;
        lost += t.lost;
      }
    return { name, pop, covered, lost };
  }
  const areas = ["", ...region.areas.map((a) => a.name)].map(sum);
  const current = areas.find((a) => a.name === county)!;
  const visible = rows.filter((t) => !county || t.county === county);
  const sites = region.sites
    .map((s) => ({
      ...s,
      loss: visible.reduce((n, t) => n + (t.stats[index][1][s.id] || 0), 0),
    }))
    .sort((a, b) => b.loss - a.loss || a.name.localeCompare(b.name));
  return { areas, current, visible, sites, index, closed };
}
export function regionalCsv(model: ReturnType<typeof compare>) {
  return [
    "county,tract_geoid,pop2020,radius_mi,closed_cms,baseline_covered,scenario_covered,newly_outside,scenario_outside",
    ...model.visible.map((t) =>
      [
        t.county,
        t.id,
        t.pop,
        region.radii[model.index],
        model.closed,
        t.baseline,
        t.covered,
        t.lost,
        t.pop - t.covered,
      ].join(","),
    ),
  ].join("\n");
}
