import data from "./data.json" with { type: "json" };
import tracts from "./tracts.json" with { type: "json" };
import { lngLat } from "./coordinates.ts";
import type { simulate } from "./model.ts";
const rings = data.border
  .split("M")
  .filter(Boolean)
  .map((p) =>
    p
      .trim()
      .split(/\s+/)
      .map((s) => s.split(",").map(Number)),
  );
export function local({ x, y }: { x: number; y: number }) {
  let inside = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = ring[i],
        [c, d] = ring[j];
      if (b > y !== d > y && x < a + ((y - b) * (c - a)) / (d - b))
        inside = !inside;
    }
  return inside;
}
export const localCount = data.sites.filter(local).length;
const blocks = data.blocks.map(([x, y, p, id]) => ({
  x: +x,
  y: +y,
  p: +p,
  id: String(id),
}));
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const candidates = tracts.map((t) => {
  const members = blocks.filter((b) => b.id.startsWith(t.id));
  const n = members.reduce((s, b) => s + b.p, 0);
  const center = {
    x: members.reduce((s, b) => s + b.p * b.x, 0) / n,
    y: members.reduce((s, b) => s + b.p * b.y, 0) / n,
  };
  const point = members
    .filter(local)
    .sort(
      (a, b) => dist(a, center) - dist(b, center) || a.id.localeCompare(b.id),
    )[0];
  const [city] = data.labels
    .map(([name, x, y]) => ({ name, x: +x, y: +y }))
    .sort((a, b) => dist(a, point) - dist(b, point));
  return {
    ...point,
    city: city.name,
    tract: t.name,
    geoid: t.id,
    coord: lngLat(point.x, point.y),
  };
});
export type Candidate = (typeof candidates)[number] & { gain: number };
export function rank(
  results: ReturnType<typeof simulate>["results"],
  radius: number,
) {
  const gaps = results.filter((b) => b.state !== 0);
  return candidates
    .map((c) => ({
      ...c,
      gain: gaps.reduce(
        (s, b) => s + (dist(c, b) <= (20 * radius) ** 2 ? b.pop : 0),
        0,
      ),
    }))
    .sort((a, b) => b.gain - a.gain || a.geoid.localeCompare(b.geoid));
}
export function siteCSV(list: Candidate[], radius: number, baseline: number) {
  return [
    "rank,tract_geoid,block_geoid,nearest_map_label,longitude,latitude,radius_mi,baseline_covered,newly_covered,total_covered",
    ...list.map((c, i) =>
      [
        i + 1,
        c.geoid,
        c.id,
        c.city,
        ...c.coord,
        radius,
        baseline,
        c.gain,
        baseline + c.gain,
      ].join(","),
    ),
  ].join("\n");
}
