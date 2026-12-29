type Site = { id: string; x: number; y: number };
export function prepare(blocks: (number | string)[][], sites: Site[]) {
  return blocks.map(([x, y, pop, id]) => {
    const ranked = sites
      .map((s) => ({ id: s.id, mi: Math.hypot(+x - s.x, +y - s.y) / 20 }))
      .sort((a, b) => a.mi - b.mi);
    return { x: +x, y: +y, pop: +pop, id, first: ranked[0], second: ranked[1] };
  });
}
export function simulate(
  rows: ReturnType<typeof prepare>,
  radius: number,
  closed: string,
) {
  let total = 0,
    base = 0,
    lost = 0;
  const impact: Record<string, number> = {};
  const results = rows.map((r) => {
    total += r.pop;
    const covered = r.first.mi <= radius;
    if (covered) base += r.pop;
    if (covered && r.second.mi > radius)
      impact[r.first.id] = (impact[r.first.id] || 0) + r.pop;
    const nearest = r.first.id === closed ? r.second : r.first;
    const state = !covered ? 1 : nearest.mi > radius ? 2 : 0;
    if (state === 2) lost += r.pop;
    return { ...r, nearest, state };
  });
  return { total, base, lost, impact, results };
}
