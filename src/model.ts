type Site = { id: string; x: number; y: number };
export function prepare(
  blocks: (number | string)[][],
  sites: Site[],
  deciseconds?: number[][],
) {
  return blocks.map(([x, y, pop, id], i) => {
    const ranked = sites
      .map((s, j) => ({
        id: s.id,
        cost: deciseconds
          ? deciseconds[i][j] / 600
          : Math.hypot(+x - s.x, +y - s.y) / 20,
      }))
      .sort((a, b) => a.cost - b.cost);
    return { x: +x, y: +y, pop: +pop, id, first: ranked[0], second: ranked[1] };
  });
}
export function simulate(
  rows: ReturnType<typeof prepare>,
  threshold: number,
  closed: string,
) {
  let total = 0,
    base = 0,
    lost = 0;
  const impact: Record<string, number> = {};
  const results = rows.map((r) => {
    total += r.pop;
    const covered = r.first.cost <= threshold;
    if (covered) base += r.pop;
    if (covered && r.second.cost > threshold)
      impact[r.first.id] = (impact[r.first.id] || 0) + r.pop;
    const nearest = r.first.id === closed ? r.second : r.first;
    const state = !covered ? 1 : nearest.cost > threshold ? 2 : 0;
    if (state === 2) lost += r.pop;
    return { ...r, nearest, state };
  });
  return { total, base, lost, impact, results };
}
