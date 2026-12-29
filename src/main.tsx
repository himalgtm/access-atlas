import { readScenario, writeScenario } from "./scenario.ts";
import { region } from "./regional.ts";
import Region from "./Region";
import { compare, regionalCsv } from "./regional.ts";
import { rank, siteCSV, local, localCount, type Candidate } from "./siting.ts";
import { analyze, tractCSV, type Metric } from "./equity.ts";
import { EquityPanel } from "./EquityPanel.tsx";
import atlasLogo from "./atlas.svg?inline";
import { timeRows, snap, siteSnap, roadDate } from "./travel.ts";
import AtlasMap from "./AtlasMap";
import license from "./Inter-LICENSE.txt?raw";
import React, { useState, useMemo } from "react";
import { createRoot } from "react-dom/client";
import data from "./data.json";
import { prepare, simulate } from "./model.ts";
import "./style.css";
const rows = prepare(data.blocks, data.sites);
const fmt = (v: number) => v.toLocaleString("en-US");
const colors = ["#008978", "#d98925", "#e33760", "#7c3aed"];
function App() {
  const [initial] = useState(() => readScenario(location.hash));
  const [copied, notify] = useState(false);
  const linkDialog = React.useRef<HTMLDialogElement>(null);

  const [regional, showRegion] = useState(initial.tab === "region");
  const [index, radiusIndex] = useState(
    initial.tab === "region" ? region.radii.indexOf(initial.limit) : 1,
  );
  const [county, focus] = useState(initial.county);
  const [excluded, exclude] = useState(
    initial.tab === "region" ? initial.closed : "",
  );
  const comparison = useMemo(
    () => compare(index, excluded, county),
    [index, excluded, county],
  );
  const [equity, view] = useState(initial.tab === "equity");
  const [metric, choose] = useState<Metric>(initial.metric);
  const [dark, theme] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [planning, plan] = useState(initial.tab === "sites");
  const [pick, pickSite] = useState(initial.pick);
  const [timeMode, setDrive] = useState(
    initial.drive || initial.tab === "region" || initial.tab === "sites",
  );
  const drive = !planning && timeMode;
  const [minutes, setMinutes] = useState(initial.drive ? initial.limit : 15);
  const [miles, setMiles] = useState(
    !initial.drive && initial.tab !== "region" ? initial.limit : 5,
  );
  const radius = drive ? minutes : miles,
    setRadius = drive ? setMinutes : setMiles;
  const unit = drive ? "min" : "mi";
  const [closure, setClosed] = useState(
      initial.tab === "region" ? "" : initial.closed,
    ),
    dialog = React.useRef<HTMLDialogElement>(null);
  const closed = planning ? "" : closure;
  const hash = writeScenario({
    tab: regional
      ? "region"
      : planning
        ? "sites"
        : equity
          ? "equity"
          : "access",
    drive,
    limit: regional ? region.radii[index] : radius,
    county,
    closed: regional ? excluded : closed,
    metric,
    pick,
  });
  const shareUrl = location.href.split("#")[0] + hash;
  React.useEffect(() => {
    if (location.hash !== hash) history.replaceState(null, "", hash);
    notify(false);
  }, [hash]);
  React.useEffect(() => {
    function restore() {
      const s = readScenario(location.hash);
      showRegion(s.tab === "region");
      view(s.tab === "equity");
      plan(s.tab === "sites");
      if (s.tab === "region") {
        radiusIndex(region.radii.indexOf(s.limit));
        focus(s.county);
        exclude(s.closed);
      } else {
        if (s.drive) setMinutes(s.limit);
        else setMiles(s.limit);
        setDrive(s.drive || s.tab === "sites");
        setClosed(s.closed);
        choose(s.metric);
        pickSite(s.pick);
      }
    }
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, []);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify(true);
      setTimeout(() => notify(false), 2200);
    } catch {
      linkDialog.current?.showModal();
      linkDialog.current?.querySelector("input")?.select();
    }
  }
  const { total, base, lost, impact, results } = useMemo(
    () => simulate(drive ? timeRows : rows, radius, closed),
    [drive, radius, closed],
  );
  const analysis = useMemo(
    () => (equity ? analyze(results, metric) : null),
    [equity, results, metric],
  );
  const ranked = useMemo(
    () => (planning ? rank(results, radius) : []),
    [results, radius, planning],
  );
  const candidate = ranked[pick];
  const mapped = useMemo(
    () =>
      candidate
        ? results.map((r) =>
            r.state === 1 &&
            (r.x - candidate.x) ** 2 + (r.y - candidate.y) ** 2 <=
              (20 * radius) ** 2
              ? { ...r, state: 3 }
              : r,
          )
        : results,
    [candidate, results, radius],
  );
  const paths = useMemo(() => {
    if (!fallback) return [];
    const parts = ["", "", "", ""];
    for (const r of mapped) parts[r.state] += "M" + r.x + " " + r.y + "h.01";
    return parts;
  }, [mapped, fallback]);
  const sorted = [...data.sites].sort(
    (a, b) => (impact[b.id] || 0) - (impact[a.id] || 0),
  );
  const selected = sorted.find((s) => s.id === closed);
  function download() {
    const csv = regional
      ? regionalCsv(comparison)
      : planning
        ? siteCSV(ranked, radius, base)
        : analysis
          ? tractCSV(analysis, unit, radius, closed)
          : [
              `block_geoid,pop2020,threshold_${unit},excluded_cms,baseline_cms,baseline_${unit},scenario_cms,scenario_${unit},status` +
                (drive ? ",origin_snap_m,scenario_site_snap_m,osm_date" : ""),
              ...results.map((r, i) =>
                [
                  r.id,
                  r.pop,
                  radius,
                  closed,
                  r.first.id,
                  r.first.cost.toFixed(4),
                  r.nearest.id,
                  r.nearest.cost.toFixed(4),
                  ["inside", "outside", "lost"][r.state],
                  ...(drive
                    ? [
                        snap[i],
                        siteSnap[
                          data.sites.findIndex((s) => s.id === r.nearest.id)
                        ],
                        roadDate,
                      ]
                    : []),
                ].join(","),
              ),
            ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = regional
      ? "DFW-" +
        (county || "region") +
        "-" +
        [3, 5, 10, 15][index] +
        "mi-" +
        (excluded || "baseline") +
        ".csv"
      : (planning
          ? "Denton-sites-"
          : analysis
            ? "Denton-tracts-" + metric + "-"
            : "Denton-") +
        radius +
        unit +
        "-" +
        (closed || "baseline") +
        ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const pct = ((base - lost) * 100) / total;
  const radii = drive ? [10, 15, 30, 45] : [3, 5, 10, 15];
  return (
    <div className={dark ? "shell night" : "shell"}>
      <header>
        <b>
          <img className="atlasLogo" alt="" src={atlasLogo} />
          AccessAtlas
        </b>
        <nav aria-label="Analysis view">
          <button
            aria-pressed={!regional && !equity && !planning}
            onClick={() => {
              showRegion(false);
              view(false);
              plan(false);
            }}
          >
            Access
          </button>
          <button
            aria-pressed={!regional && equity}
            onClick={() => {
              showRegion(false);
              view(true);
              plan(false);
            }}
          >
            Equity
          </button>
          <button
            aria-pressed={!regional && planning}
            onClick={() => {
              showRegion(false);
              view(false);
              plan(true);
            }}
          >
            Site finder
          </button>
          <button aria-pressed={regional} onClick={() => showRegion(true)}>
            Region
          </button>
        </nav>
        <button
          aria-label="Dark mode"
          aria-pressed={dark}
          onClick={() => theme(!dark)}
          className="mode"
        >
          <svg width="19" height="19" viewBox="0 0 24 24">
            {dark ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
              </>
            ) : (
              <path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z" />
            )}
          </svg>
        </button>
        <button
          className="methods"
          aria-label="Methodology"
          onClick={() => dialog.current?.showModal()}
        >
          <span>Methodology</span>
          <b aria-hidden="true">ⓘ</b>
        </button>
        {location.protocol !== "file:" && (
          <button
            className="copyLink"
            title="Copy scenario link"
            aria-label="Copy scenario link"
            onClick={copyLink}
          >
            <svg width="19" height="19" viewBox="0 0 24 24">
              <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19" />
            </svg>
          </button>
        )}
        <button className="dark" onClick={download}>
          <svg width="17" height="17" viewBox="0 0 20 20">
            <path d="M10 2v11m-4-4 4 4 4-4M3 13v4h14v-4" />
          </svg>
          {regional
            ? "Tract CSV"
            : planning
              ? "Site CSV"
              : equity
                ? "Tract CSV"
                : "Export CSV"}
        </button>
      </header>
      {copied && (
        <div role="status" className="toast">
          Scenario link copied
        </div>
      )}
      <dialog ref={linkDialog}>
        <button onClick={() => linkDialog.current?.close()}>Close</button>
        <h2>Copy scenario link</h2>
        <input
          aria-label="Scenario link"
          readOnly
          style={{ width: "100%" }}
          value={shareUrl}
          onFocus={(e) => e.target.select()}
        />
      </dialog>
      {regional ? (
        <Region
          model={comparison}
          radius={radiusIndex}
          focus={focus}
          close={exclude}
        />
      ) : (
        <main>
          <aside>
            <small>North Texas</small>
            <h1>Denton County</h1>
            {planning ? (
              <>
                <small style={{ display: "block", marginBottom: 12 }}>
                  One proposed hospital · All 19 sites open
                </small>
                <section aria-live="polite">
                  <div className="heading">
                    Additional residents within {radius} mi
                  </div>
                  <strong>+{fmt(candidate.gain)}</strong>
                  <p>
                    {fmt(base)} → {fmt(base + candidate.gain)} covered
                  </p>
                </section>
              </>
            ) : (
              <>
                <div
                  className="tabs method"
                  aria-label="Access measure"
                  role="group"
                >
                  <div
                    style={{
                      transform: drive ? "translateX(0)" : "translateX(100%)",
                    }}
                  />
                  <button aria-pressed={drive} onClick={() => setDrive(true)}>
                    Drive time
                  </button>
                  <button aria-pressed={!drive} onClick={() => setDrive(false)}>
                    Straight line
                  </button>
                </div>
                {analysis ? (
                  <EquityPanel
                    analysis={analysis}
                    choose={choose}
                    limit={radius + " " + unit}
                  />
                ) : (
                  <section aria-live="polite">
                    <div className="heading">
                      Residents within {radius} {unit}
                    </div>
                    <strong>
                      {pct >= 99.95 && pct < 100
                        ? pct.toFixed(2) === "100.00"
                          ? ">99.99"
                          : pct.toFixed(2)
                        : pct.toFixed(1)}
                      <sup>%</sup>
                    </strong>
                    <div className="bar">
                      <div style={{ width: pct + "%" }} />
                      <div style={{ width: (lost * 100) / total + "%" }} />
                    </div>
                    <p>
                      {fmt(base - lost)} of {fmt(total)} residents
                    </p>
                  </section>
                )}
              </>
            )}
            <h3>{drive ? "Estimated drive time" : "Straight-line radius"}</h3>
            <div className="tabs">
              <div
                style={{
                  transform: "translateX(" + radii.indexOf(radius) * 100 + "%)",
                }}
              />
              {radii.map((n) => (
                <button
                  key={n}
                  aria-pressed={radius === n}
                  onClick={() => {
                    setRadius(n);
                    pickSite(0);
                  }}
                >
                  {n} {unit}
                </button>
              ))}
            </div>
            {planning ? (
              <>
                <h3 className="siteHeading">Top sites by added coverage</h3>
                {ranked.slice(0, 5).map((c, i) => (
                  <button
                    className="row option8"
                    key={c.id}
                    aria-pressed={i === pick}
                    onClick={() => pickSite(i)}
                  >
                    <span>
                      {i + 1}. Near {c.city} · {c.tract}
                    </span>
                    <b>+{fmt(c.gain)}</b>
                  </button>
                ))}
                <p className="sourceNote">
                  Tract {candidate.tract} · {candidate.coord[1].toFixed(5)},{" "}
                  {candidate.coord[0].toFixed(5)}
                </p>
                <p>
                  Each row tests one site independently. Purple dots show
                  residents who would newly fall inside the radius.
                </p>
                <p className="sourceNote">
                  193 representative points, one per tract. City names are
                  nearby map labels. Straight-line distance only. Land
                  suitability and travel times for proposed sites are unknown.
                </p>
              </>
            ) : (
              <>
                <div className="line">
                  <h3>Simulate a closure</h3>
                  {selected && (
                    <button onClick={() => setClosed("")}>Reset</button>
                  )}
                </div>
                <label className="select">
                  {selected ? selected.name : "Choose a hospital"}
                  <select
                    aria-label="Hospital to exclude"
                    value={closed}
                    onChange={(e) => setClosed(e.target.value)}
                  >
                    <option value="">All 19 sites included</option>
                    {sorted.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} · {s.city}
                        {!local(s) ? " · Outside county" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {selected ? (
                  <div className="notice" aria-live="polite">
                    <b>{fmt(lost)}</b> residents would lose coverage within{" "}
                    {radius} {unit}.
                  </div>
                ) : (
                  <p>
                    Select a hospital to see how many residents would fall
                    outside the selected limit.
                  </p>
                )}
                {drive && (
                  <p className="sourceNote">
                    OSRM ·{" "}
                    <a href="https://www.openstreetmap.org/copyright">
                      © OpenStreetMap contributors
                    </a>
                    <br />
                    Modeled trips without live traffic
                  </p>
                )}
                <div className="line">
                  <h3>Largest potential losses</h3>
                  <span>Residents</span>
                </div>
                {sorted.slice(0, 3).map((s) => (
                  <button
                    className="row"
                    key={s.id}
                    aria-pressed={s.id === closed}
                    onClick={() => setClosed(s.id === closed ? "" : s.id)}
                  >
                    <span>{s.name.replace("Presbyterian Hospital ", "")}</span>
                    <b>{fmt(impact[s.id] || 0)}</b>
                  </button>
                ))}
              </>
            )}
            <p className="sourceNote hospitalNote">
              <b>H · {localCount} in Denton County</b> · {19 - localCount}{" "}
              outside
              <br />
              All 19 count toward baseline access.{" "}
              {fallback
                ? "Only local sites are shown."
                : "Show nearby hospitals in Layers."}
            </p>
          </aside>
          {fallback ? (
            <FallbackMap
              candidate={candidate}
              radius={radius}
              paths={paths}
              closed={closed}
              change={setClosed}
            />
          ) : (
            <AtlasMap
              analysis={analysis}
              dark={dark}
              candidate={candidate}
              results={mapped}
              closed={closed}
              change={setClosed}
              radius={radius}
              unit={unit}
              impact={impact}
              onFailure={setFallback}
            />
          )}
        </main>
      )}
      <dialog ref={dialog}>
        <button onClick={() => dialog.current?.close()}>Close</button>
        <h2>How coverage is measured</h2>
        {regional ? (
          <>
            <p>
              The regional comparison uses 69,904 populated 2020 Census block
              internal points across four counties. Each block counts its entire
              population once if any included hospital is within the
              straight-line radius in UTM zone 14N. Tract colors show this
              proportion, with darker teal indicating higher coverage.
            </p>
            <p>
              County selection filters residents only. Any of the 66 sites can
              provide coverage across county lines. Removing a site affects only
              blocks with no other option inside the radius. Hospital symbols
              toggle simulated closures. The dropdown includes sites beyond the
              visible frame.
            </p>
            <p>
              We located 66 of 71 acute care hospitals reporting emergency
              services in the November 2026 CMS snapshot using USGS Structures
              and the Census geocoder. Unmatched records and hospitals outside
              the four counties are excluded. This regional sample differs from
              the Denton pilot. Missing sites may understate access and
              overstate closure impact.
            </p>
            <p>
              This is a proximity model. It does not measure drive time, service
              availability or capacity. The regional CSV follows the selected
              county, radius and closure.
            </p>
          </>
        ) : (
          <>
            <p>
              Only Denton County residents are counted. Hospitals on either side
              of the boundary can serve them. Hiding markers never removes a
              hospital from the model.
            </p>
            <p>
              Site finder tests one populated block point per tract, nearest to
              its population-weighted center within that tract. It ranks points
              by the number of previously uncovered residents brought within the
              straight-line radius, breaking ties by tract ID. Each scenario
              starts with all hospitals open. Results are a screening tool, with
              no parcel, capacity or road feasibility assessment.
            </p>
            <p>
              Equity mode ranks 193 tracts by the selected 2020–24 American
              Community Survey estimate and splits them into four groups of 49,
              48, 48 and 48 tracts. Ties are ordered by GEOID. Darker shading
              means a higher indicator value. The percentage is the share of all
              2020 residents in each group who fall outside the selected limit,
              including closure losses.
            </p>
            <p>
              Vehicle availability is measured for households, disability for
              civilian noninstitutionalized residents, and age for all
              residents. Income is the household median in 2024 dollars, capped
              at $250,000+. These are neighborhood estimates with sampling
              uncertainty. They cannot identify individual circumstances or
              demonstrate causation. Drive times assume car access even in areas
              with low vehicle availability.
            </p>
            <p>
              Each dot represents one populated 2020 census block. All residents
              are assigned to its Census internal point. The percentage weights
              blocks by population, not dot count.
            </p>
            <p>
              Drive time uses a precomputed OSRM car route from each block point
              to each hospital point on the {roadDate}{" "}
              <a href="https://www.openstreetmap.org/copyright">
                OpenStreetMap
              </a>{" "}
              network. No live traffic, parking or time to reach the road is
              included. {snap.filter((s) => s > 500).length} block points lie
              more than 500 m from their matched road. These estimates merit
              extra caution.
            </p>
            <p>
              Straight-line distances use UTM zone 14N. A block loses coverage
              if its only site within the selected limit is removed. The menu
              includes sites beyond the map frame.
            </p>
            <p>
              We use 19 selected CMS hospital records reporting emergency
              services in the November 2026 release, including specialty
              facilities. Coordinates come from USGS Structures and the Census
              geocoder. The sample omits some facilities and campuses. Roads and
              water are Census TIGER/Line 2024.
            </p>
            <p>
              This prototype does not estimate hospital capacity, emergency
              response or availability of appropriate care. For planning
              research only.
            </p>
            <p>
              Search covers ten mapped places and the 19 hospital records. The
              county view works offline. Streets and satellite use third-party
              tiles, which receive the viewed area. Satellite imagery dates to
              2020.
            </p>
          </>
        )}
        <details>
          <summary>Inter font license</summary>
          <pre style={{ whiteSpace: "pre-wrap" }}>{license}</pre>
        </details>
      </dialog>
    </div>
  );
}
function FallbackMap({
  candidate,
  radius,
  paths,
  closed,
  change,
}: {
  candidate?: Candidate;
  radius: number;
  paths: string[];
  closed: string;
  change: (s: string) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [pos, move] = useState([0, 0]);
  const [drag, setDrag] = useState(false);
  const start = React.useRef([0, 0]);
  const selected = data.sites.find((s) => s.id === closed);
  const limit = (v: number, max: number) => Math.max(-max, Math.min(max, v));
  function scale(n: number) {
    setZoom(n);
    move(
      n === 1
        ? [0, 0]
        : pos.map((v, i) => limit((v * n) / zoom, (n - 1) * [340, 320][i])),
    );
  }
  return (
    <article>
      <div className="caption">
        <b>Basic access map · WebGL unavailable</b>
        <span>2020 Census · {fmt(rows.length)} populated blocks</span>
      </div>
      <div className="tools">
        <button
          aria-label="Zoom in"
          disabled={zoom >= 4}
          onClick={() => scale(zoom * 2)}
        >
          +
        </button>
        <button
          aria-label="Zoom out"
          disabled={zoom <= 1}
          onClick={() => scale(zoom / 2)}
        >
          −
        </button>
        <button aria-label="Fit county" onClick={() => scale(1)}>
          <svg width="18" height="18" viewBox="0 0 20 20">
            <path d="M3 8V3H8M12 3h5v5M3 12v5h5M12 17h5v-5" />
          </svg>
        </button>
      </div>
      <div className="frame">
        <svg
          className="map"
          aria-label="Hospital access in Denton County"
          viewBox="-30 -33 730 710"
          style={{
            touchAction: zoom > 1 ? "none" : "pan-y",
            cursor: zoom === 1 ? "default" : drag ? "grabbing" : "grab",
          }}
          onPointerDown={(e) => {
            if (zoom === 1 || (e.target as Element).closest(".pin")) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag(true);
            const k = e.currentTarget.getScreenCTM()!.a;
            start.current = [e.clientX / k - pos[0], e.clientY / k - pos[1]];
          }}
          onPointerMove={(e) => {
            if (!drag) return;
            const k = e.currentTarget.getScreenCTM()!.a;
            move([
              limit(e.clientX / k - start.current[0], 340 * (zoom - 1)),
              limit(e.clientY / k - start.current[1], 320 * (zoom - 1)),
            ]);
          }}
          onLostPointerCapture={() => setDrag(false)}
        >
          <g
            className={drag ? "" : "ease"}
            style={{
              transformOrigin: "335px 322px",
              transform:
                "translate(" +
                pos[0] +
                "px," +
                pos[1] +
                "px) scale(" +
                zoom +
                ")",
            }}
          >
            <path
              d={data.border}
              fill="#fffefa"
              stroke="#9baea9"
              strokeWidth="1.25"
            />
            <path d={data.water} fill="#acd8ef" />
            <path
              d={data.roads}
              stroke="#d5d2ca"
              fill="none"
              strokeWidth="1.5"
            />
            {paths.map((p, i) => (
              <path
                className="dots"
                d={p}
                key={i}
                fill="none"
                stroke={colors[i]}
                opacity={i === 2 ? 1 : 0.78}
                strokeLinecap="round"
                strokeWidth={(i === 2 ? 4.7 : 3.6) / Math.sqrt(zoom)}
              />
            ))}
            {data.labels.map(([name, x, y]) => (
              <text
                key={name}
                x={x}
                y={+y - 12}
                fontSize={14 / Math.sqrt(zoom)}
                textAnchor="middle"
              >
                {name}
              </text>
            ))}
            {data.sites
              .filter(local)
              .sort((a, b) => Number(a.id === closed) - Number(b.id === closed))
              .map((s) => (
                <g
                  className="pin"
                  key={s.id}
                  transform={
                    "translate(" + s.x + " " + s.y + ") scale(" + 1 / zoom + ")"
                  }
                  onClick={() => change(closed === s.id ? "" : s.id)}
                >
                  <title>{s.name}</title>
                  {s === selected && <circle r="20" fill="#e3376030" />}
                  <circle
                    className="marker"
                    r="11"
                    stroke="#fff"
                    strokeWidth="2.5"
                    fill={s === selected ? colors[2] : "#173b50"}
                  />
                  <path
                    d={
                      s === selected
                        ? "M-5 0H5M0 -5V5"
                        : "M-4 -5V5M4 -5V5M-4 0H4"
                    }
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    stroke="white"
                    transform={s === selected ? "rotate(45)" : ""}
                  />
                </g>
              ))}
            {candidate && (
              <g pointerEvents="none">
                <circle
                  cx={candidate.x}
                  cy={candidate.y}
                  r={20 * radius}
                  stroke="#7c3aed"
                  fill="#7c3aed12"
                />
                <circle
                  cx={candidate.x}
                  cy={candidate.y}
                  r={9 / zoom}
                  fill="#7c3aed"
                  stroke="white"
                />
              </g>
            )}
          </g>
          <g pointerEvents="none">
            <path
              d="M15 642v5h100v-5"
              fill="none"
              stroke="#263f4b"
              strokeWidth="2"
            />
            <text x="65" y="637" fontSize="13" textAnchor="middle">
              {5 / zoom} mi
            </text>
          </g>
        </svg>
      </div>
      <footer>
        {["Within limit", "Outside", "Lost coverage", "New access"].map(
          (v, i) => (
            <span
              key={i}
              style={{
                display:
                  (i === 3 && !candidate) || (i === 2 && !closed)
                    ? "none"
                    : undefined,
              }}
            >
              <em style={{ background: colors[i] }} />
              {v}
            </span>
          ),
        )}
        <span>
          <i>H</i>Hospital
        </span>
      </footer>
    </article>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
