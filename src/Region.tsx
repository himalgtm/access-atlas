import { useMemo, useState } from "react";
import { region, type compare } from "./regional.ts";
import "./region.css";
const fmt = (n: number) => n.toLocaleString("en-US");
function pct(t: { covered: number; pop: number }) {
  const rate = (t.covered * 100) / t.pop;
  return (rate < 100 && rate > 99.95 ? ">99.9" : rate.toFixed(1)) + "%";
}
const colors = ["#e49a4a", "#f7d49b", "#bce5d8", "#58b5a7", "#08786f"];
export default function Region({
  model,
  radius,
  focus,
  close,
}: {
  model: ReturnType<typeof compare>;
  radius: (i: number) => void;
  focus: (s: string) => void;
  close: (s: string) => void;
}) {
  const { areas, current, visible, index, closed, sites } = model;
  const [markers, toggle] = useState(false);
  const [id, inspect] = useState("");
  const tract = visible.find((t) => t.id === id);
  const county = current.name;
  const sel = sites.find((s) => s.id === closed);
  const [x, y, r, b] =
    region.areas.find((a) => a.name === county)?.bounds || region.bounds;
  const scale = county ? 0.56 : 1;
  const shapes = useMemo(
    () =>
      visible.map((t) => (
        <path
          key={t.id}
          d={t.d}
          fillRule="evenodd"
          fill={colors[Math.min(4, Math.floor((t.covered * 5) / t.pop))]}
          stroke="#fff"
          strokeWidth={0.68 * scale}
          className="areaShape"
          onClick={(e) => {
            e.stopPropagation();
            inspect(t.id);
          }}
        >
          <title>
            {t.county} · {t.name} · {pct(t)} covered
          </title>
        </path>
      )),
    [visible, scale],
  );
  return (
    <main className="dfw">
      <aside>
        <small>North Texas · 2020 Census</small>
        <h1>{county ? county + " County" : "DFW region"}</h1>
        <section aria-live="polite">
          <div className="heading">
            Residents within {region.radii[index]} miles
          </div>
          <strong>{pct(current)}</strong>
          <p>
            {fmt(current.covered)} of {fmt(current.pop)} residents
          </p>
        </section>
        <h3>Straight-line radius</h3>
        <div className="tabs">
          <div style={{ transform: "translateX(" + index * 100 + "%)" }} />
          {region.radii.map((n, i) => (
            <button
              key={n}
              aria-pressed={i === index}
              onClick={() => radius(i)}
            >
              {n} mi
            </button>
          ))}
        </div>
        <div className="line">
          <h3>Compare counties</h3>
          <span>Coverage</span>
        </div>
        <div className="areaList">
          {areas.map((a) => (
            <button
              key={a.name}
              aria-pressed={county === a.name}
              onClick={() => {
                focus(a.name);
                inspect("");
              }}
            >
              <span>{a.name || "All four counties"}</span>
              <i>
                <em style={{ width: (a.covered * 100) / a.pop + "%" }} />
              </i>
              <b>{pct(a)}</b>
            </button>
          ))}
        </div>
        <div className="line">
          <h3>Simulate a closure</h3>
          {closed && <button onClick={() => close("")}>Reset</button>}
        </div>
        <label className="select">
          {sel?.name || "Choose a hospital"}
          <select
            aria-label="Regional hospital to exclude"
            value={closed}
            onChange={(e) => close(e.target.value)}
          >
            <option value="">All 66 sites open</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.city} · {fmt(s.loss)} affected
              </option>
            ))}
          </select>
        </label>
        {closed ? (
          <div className="notice" role="status">
            <b>{fmt(current.lost)}</b> residents would lose coverage in{" "}
            {county || "the region"}.
          </div>
        ) : (
          <>
            <h3>Largest potential losses</h3>
            {sites.slice(0, 3).map((s) => (
              <button key={s.id} className="row" onClick={() => close(s.id)}>
                <span>{s.name}</span>
                <b>{fmt(s.loss)}</b>
              </button>
            ))}
          </>
        )}
        <p className="sourceNote">
          66 of 71 CMS acute care hospitals reporting emergency services were
          located. Five unmatched records and sites beyond the four counties are
          excluded. Coverage may be understated near the edges.
        </p>
      </aside>
      <article aria-label="Regional coverage by census tract">
        <div className="dfwHead">
          <div>
            <b>
              {tract
                ? tract.county + " · Tract " + tract.name
                : "Hospital coverage"}
            </b>
            <p>
              {tract
                ? pct(tract) +
                  " covered · " +
                  fmt(tract.pop - tract.covered) +
                  " outside" +
                  (closed ? " · " + fmt(tract.lost) + " newly outside" : "")
                : "Select a tract to inspect"}
            </p>
          </div>
          <button
            className="glass"
            aria-pressed={markers}
            onClick={() => toggle(!markers)}
          >
            {markers ? "Hide" : "Show"} hospitals
          </button>
        </div>
        <svg
          className="regionalMap"
          viewBox={[x - 15, y - 15, r - x + 30, b - y + 30].join(" ")}
          onClick={() => inspect("")}
        >
          {shapes}
          {region.areas
            .filter((a) => !county || county === a.name)
            .map((a) => (
              <g key={a.name} pointerEvents="none">
                <path
                  d={a.d}
                  stroke="#244e58"
                  strokeWidth={2.3 * scale}
                  fill="none"
                />
                {!county && (
                  <text
                    x={(a.bounds[0] + a.bounds[2]) / 2}
                    y={a.bounds[1] + 82}
                    textAnchor="middle"
                  >
                    {a.name}
                  </text>
                )}
              </g>
            ))}
          {tract && (
            <path
              d={tract.d}
              pointerEvents="none"
              fill="none"
              stroke="#311d62"
              strokeWidth={5 * scale}
            />
          )}
          {sites
            .filter(
              (s) =>
                (markers || s.id === closed) &&
                s.pt[0] >= x &&
                s.pt[0] <= r &&
                s.pt[1] >= y &&
                s.pt[1] <= b,
            )
            .sort((a, b) => Number(a.id === closed) - Number(b.id === closed))
            .map((s) => (
              <g
                className="h9"
                key={s.id}
                transform={
                  "translate(" + s.pt.join(" ") + ") scale(" + scale + ")"
                }
                onClick={(e) => {
                  e.stopPropagation();
                  close(closed === s.id ? "" : s.id);
                }}
              >
                <title>{s.name + " · " + s.city + " · Toggle closure"}</title>
                <rect
                  x="-13"
                  y="-13"
                  width="26"
                  height="26"
                  rx="7"
                  fill={s.id === closed ? "#cf1747" : "#152f49"}
                  stroke="white"
                  strokeWidth="2"
                />
                <text textAnchor="middle" y="7">
                  {s.id === closed ? "×" : "H"}
                </text>
              </g>
            ))}
        </svg>
        <div className="dfwKey glass">
          <b>Residents within {region.radii[index]} mi</b>
          <div>
            {colors.map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
          </div>
          <div>
            {[0, 20, 40, 60, 80, 100].map((i) => (
              <span key={i}>{i}%</span>
            ))}
          </div>
        </div>
      </article>
    </main>
  );
}
