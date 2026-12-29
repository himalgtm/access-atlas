type Site = { id: string; x: number; y: number };
export function prepare(
  blocks: (number | string)[][],
  sites: Site[],
  deciseconds?: number[][],
) {
  if (sites.length < 2)
    throw Error("The closure model needs at least two sites");
  return blocks.map(([x, y, pop, id], i) => {
    // Strict comparisons preserve source order for ties, including co-located sites.
    let best = Infinity,
      next = Infinity,
      firstIndex = -1,
      secondIndex = -1;
    for (let j = 0; j < sites.length; j++) {
      const s = sites[j];
      const cost = deciseconds
        ? deciseconds[i][j] / 600
        : Math.hypot(+x - s.x, +y - s.y) / 20;
      if (cost < best) {
        next = best;
        secondIndex = firstIndex;
        best = cost;
        firstIndex = j;
      } else if (cost < next) {
        next = cost;
        secondIndex = j;
      }
    }
    return {
      x: +x,
      y: +y,
      pop: +pop,
      id,
      first: { id: sites[firstIndex].id, cost: best },
      second: { id: sites[secondIndex].id, cost: next },
    };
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
