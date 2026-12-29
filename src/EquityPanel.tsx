import { type Analysis, type Metric, indicators, titles } from "./equity.ts";
export function EquityPanel({
  analysis,
  choose,
  limit,
}: {
  analysis: Analysis;
  choose: (m: Metric) => void;
  limit: string;
}) {
  const { metric, groups } = analysis;
  return (
    <div className="comparison">
      <label className="select">
        {titles[metric]}
        <select
          aria-label="Tract indicator"
          value={metric}
          onChange={(e) => choose(e.target.value as Metric)}
        >
          {indicators.map((m) => (
            <option key={m} value={m}>
              {titles[m]}
            </option>
          ))}
        </select>
      </label>
      <h3>Residents outside {limit}</h3>
      <p>
        Grouped by tract{" "}
        {metric === "income"
          ? "income"
          : metric === "vehicle"
            ? "share of households without a vehicle"
            : metric === "senior"
              ? "share age 65+"
              : "disability rate"}
        , low to high.
      </p>
      {groups.map((g, i) => (
        <div
          key={i}
          className="groupstat"
          title={
            g.count +
            " tracts · " +
            g.outside.toLocaleString("en-US") +
            " of " +
            g.pop.toLocaleString("en-US") +
            " residents outside"
          }
        >
          <div>
            <em style={{ background: g.color }} />
            {g.range}
            <b>{g.rate.toFixed(1)}%</b>
          </div>
          <div className="track">
            <div style={{ width: g.rate + "%" }} />
          </div>
        </div>
      ))}
      <p>
        ACS 2020–24 · 193 tracts. Rates describe all residents of each group of
        tracts.
      </p>
    </div>
  );
}
