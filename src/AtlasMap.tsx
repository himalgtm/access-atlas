import { local, localCount, type Candidate } from "./siting.ts";
import { type Analysis, titles, indicators, label, palette } from "./equity.ts";
import type * as GeoJSON from "geojson";
import { useEffect, useRef, useState } from "react";
import {
  Map as GLMap,
  Marker,
  ScaleControl,
  type StyleSpecification,
  type GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { snap } from "./travel.ts";
import data from "./data.json";
import { lngLat, lines } from "./coordinates.ts";
import type { simulate } from "./model.ts";
import "./atlas.css";
const sites = data.sites.map((s) => ({ ...s, point: lngLat(s.x, s.y) }));
const places = data.labels.map(([name, x, y]) => ({
  name: String(name),
  point: lngLat(+x, +y),
}));
const choices: Array<(typeof places)[number] | (typeof sites)[number]> = [
  ...places,
  ...sites,
];
const coords = data.blocks.map(([x, y]) => lngLat(+x, +y));
type Results = ReturnType<typeof simulate>["results"];
type Props = {
  candidate?: Candidate;
  analysis: Analysis | null;
  results: Results;
  closed: string;
  dark: boolean;
  change: (id: string) => void;
  radius: number;
  unit: string;
  impact: Record<string, number>;
  onFailure: (v: boolean) => void;
};
function points(rows: Results): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: rows.map((r, i) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: coords[i] },
      properties: { status: r.state, idx: i },
    })),
  };
}
function style(rows: Results): StyleSpecification {
  const border = lines(data.border),
    water = lines(data.water).filter((r) => r.length >= 4);
  return {
    version: 8,
    sources: {
      streets: {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
      },
      satellite: {
        type: "raster",
        tiles: [
          "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg",
        ],
        tileSize: 256,
        maxzoom: 14,
      },
      county: {
        type: "geojson",
        data: { type: "Polygon", coordinates: border },
      },
      water: {
        type: "geojson",
        data: { type: "MultiPolygon", coordinates: water.map((r) => [r]) },
      },
      roads: {
        type: "geojson",
        data: { type: "MultiLineString", coordinates: lines(data.roads) },
      },
      blocks: { type: "geojson", data: points(rows) },
    },
    layers: [
      {
        id: "land",
        type: "background",
        paint: { "background-color": "#e9f0ed" },
      },
      {
        id: "paper",
        type: "fill",
        source: "county",
        paint: { "fill-color": "#fffdf7" },
      },
      {
        id: "water",
        type: "fill",
        source: "water",
        paint: { "fill-color": "#add9ed" },
      },
      {
        id: "roads",
        type: "line",
        source: "roads",
        paint: {
          "line-color": "#d2cec5",
          "line-width": ["interpolate", ["linear"], ["zoom"], 8, 1, 14, 5],
        },
      },
      {
        id: "streets",
        type: "raster",
        source: "streets",
        layout: { visibility: "none" },
        paint: { "raster-opacity": 0.85, "raster-saturation": -0.42 },
      },
      {
        id: "satellite",
        type: "raster",
        source: "satellite",
        layout: { visibility: "none" },
      },
      {
        id: "boundary",
        type: "line",
        source: "county",
        paint: {
          "line-color": "#567876",
          "line-width": 1.4,
          "line-dasharray": [5, 2],
        },
      },
      {
        id: "blocks",
        type: "circle",
        source: "blocks",
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            7,
            1.25,
            10,
            2.5,
            14,
            6,
          ],
          "circle-opacity": 0.84,
          "circle-color": [
            "match",
            ["get", "status"],
            0,
            "#008976",
            1,
            "#df8a25",
            "#ef335c",
          ],
        },
      },
    ],
  };
}
function fit(map: GLMap, duration = 550) {
  map.fitBounds(
    [
      [-97.405, 32.98],
      [-96.826, 33.436],
    ],
    { padding: { top: 76, bottom: 88, left: 24, right: 24 }, duration },
  );
}
export default function AtlasMap({
  candidate,
  analysis,
  results,
  closed,
  dark,
  change,
  radius,
  unit,
  impact,
  onFailure,
}: Props) {
  const rendered = useRef(results);
  const host = useRef<HTMLDivElement>(null),
    map = useRef<GLMap | null>(null);
  const [ready, loaded] = useState(false),
    [base, setBase] = useState("county"),
    [layers, toggle] = useState(false),
    [error, warn] = useState(false);
  const [visible, show] = useState({
    blocks: true,
    hospitals: true,
    nearby: false,
    labels: true,
    boundary: true,
  });
  const [query, search] = useState(""),
    [inspect, open] = useState("");
  const [block, inspectBlock] = useState<number | null>(null);
  const [tract, selectTract] = useState("");
  const current = analysis?.index.get(tract);
  const detail = block === null ? null : results[block];
  useEffect(() => {
    if (!ready || block === null || !visible.blocks || !map.current) return;
    const ring = document.createElement("span");
    ring.className = "blockring";
    const marker = new Marker({ element: ring })
      .setLngLat(coords[block])
      .addTo(map.current);
    return () => {
      marker.remove();
    };
  }, [block, ready, visible.blocks]);
  const selected = sites.find((s) => s.id === inspect);
  const marks = useRef<Marker[]>([]),
    labels = useRef<Marker[]>([]);
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    open("");
    inspectBlock(null);
    selectTract("");
    if (!candidate) return;
    const c = candidate;
    const ring: GeoJSON.Position[] = Array.from({ length: 65 }, (_, i) =>
      lngLat(
        c.x + 20 * radius * Math.cos((i * Math.PI) / 32),
        c.y + 20 * radius * Math.sin((i * Math.PI) / 32),
      ),
    );
    m.addSource("proposal", {
      type: "geojson",
      data: {
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [ring] },
      },
    });
    m.addLayer(
      {
        id: "catchment",
        type: "fill",
        source: "proposal",
        paint: { "fill-color": "#8351ff", "fill-opacity": 0.09 },
      },
      "blocks",
    );
    m.addLayer({
      id: "perimeter",
      type: "line",
      source: "proposal",
      paint: {
        "line-color": "#793dea",
        "line-width": 2,
        "line-dasharray": [3, 2],
      },
    });
    const el = document.createElement("div");
    el.className = "proposal";
    el.textContent = "Proposed · " + c.tract;
    const pin = new Marker({ element: el, anchor: "bottom" })
      .setLngLat(c.coord)
      .addTo(m);
    fit(m, 350);
    return () => {
      pin.remove();
      if (map.current === m && m.getStyle()) {
        m.removeLayer("perimeter");
        m.removeLayer("catchment");
        m.removeSource("proposal");
      }
    };
  }, [ready, candidate, radius]);
  const matches = choices.filter((s) =>
    (s.name + ("city" in s ? " " + s.city : ""))
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function focus(s: (typeof choices)[number]) {
    search("");
    toggle(false);
    selectTract("");
    inspectBlock(null);
    open("id" in s ? s.id : "");
    map.current?.flyTo({
      offset: map.current.getContainer().clientWidth < 500 ? [0, 45] : [0, 0],
      center: s.point,
      zoom: "id" in s ? 14 : 11.5,
      duration: 720,
    });
  }
  useEffect(() => {
    let m: GLMap;
    try {
      m = new GLMap({
        container: host.current!,
        style: style(results),
        center: [-97.12, 33.2],
        zoom: 9,
        minZoom: 6,
        maxZoom: 17,
        attributionControl: false,
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
      });
    } catch {
      onFailure(true);
      return;
    }
    map.current = m;
    m.touchZoomRotate.disableRotation();
    fit(m, 0);
    m.addControl(
      new ScaleControl({ unit: "imperial", maxWidth: 74 }),
      "bottom-left",
    );
    m.on("error", (event) => {
      if (
        ("sourceId" in event &&
          ["satellite", "streets"].includes(String(event.sourceId))) ||
        /tile.openstreetmap|tiles.maps.eox/.test(event.error.message)
      )
        warn(true);
    });
    m.on("load", () => loaded(true));
    m.on("click", (e) => {
      if (m.getLayer("blocks")) {
        const hit = m.queryRenderedFeatures(e.point, { layers: ["blocks"] })[0];
        const area = m.getLayer("tract-fill")
          ? m.queryRenderedFeatures(e.point, { layers: ["tract-fill"] })[0]
          : null;
        selectTract(area?.properties?.id ?? "");
        inspectBlock(!area && hit ? Number(hit.properties.idx) : null);
      }
      open("");
      toggle(false);
      search("");
    });
    labels.current = places.map((s) => {
      const el = document.createElement("span");
      el.className = "place";
      el.textContent = s.name;
      return new Marker({ element: el, offset: [0, -16] })
        .setLngLat(s.point)
        .addTo(m);
    });
    marks.current = sites.map((s) => {
      const el = document.createElement("button");
      el.className = "hospital" + (local(s) ? "" : " regional");
      el.dataset.glyph = "H";
      if (!local(s)) el.style.display = "none";
      const caption =
        s.name +
        " · " +
        s.city +
        " · " +
        (local(s) ? "Denton County" : "Outside county");
      const label = document.createElement("span");
      label.textContent = caption;
      el.append(label);
      el.setAttribute("aria-label", caption);
      el.onclick = (e) => {
        e.stopPropagation();
        focus(s);
      };
      return new Marker({ element: el }).setLngLat(s.point).addTo(m);
    });
    const dense = sites
      .map((s, i) => ({ s, i }))
      .filter(({ s }) =>
        sites.some(
          (t) => t.id !== s.id && Math.hypot(s.x - t.x, s.y - t.y) < 6,
        ),
      );
    function markGroup() {
      for (const { i, s } of dense) {
        const el = marks.current[i].getElement();
        const grouped = m.getZoom() < 13.5;
        el.classList.toggle("grouped", grouped);
        el.querySelector("span")!.textContent = grouped
          ? dense.map((t) => t.s.name).join(" · ") +
            " — Zoom in for individual sites"
          : el.getAttribute("aria-label");
      }
    }
    m.on("zoomend", markGroup);
    markGroup();
    let narrow = host.current!.clientWidth < 500;
    const watch = new ResizeObserver(() => {
      m.resize();
      const next = m.getContainer().clientWidth < 500;
      if (
        next !== narrow &&
        !document.fullscreenElement &&
        !m.getContainer().closest(".expanded")
      ) {
        narrow = next;
        fit(m, 0);
      }
    });
    watch.observe(host.current!);
    return () => {
      watch.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || rendered.current === results) return;
    // Coordinates and feature order are fixed. Only classification affects point rendering.
    if (results.some((r, i) => r.state !== rendered.current[i].state))
      (m.getSource("blocks") as GeoJSONSource).setData(points(results));
    rendered.current = results;
  }, [results, ready]);
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    if (!m.getSource("tracts")) {
      m.addSource("tracts", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      m.addLayer(
        {
          id: "tract-fill",
          type: "fill",
          source: "tracts",
          paint: { "fill-color": ["get", "shade"], "fill-opacity": 0.84 },
        },
        "boundary",
      );
      m.addLayer(
        {
          id: "tract-edge",
          type: "line",
          source: "tracts",
          paint: { "line-color": "#ffffff", "line-width": 0.8 },
        },
        "boundary",
      );
      m.addLayer(
        {
          id: "tract-focus",
          type: "line",
          source: "tracts",
          paint: { "line-color": "#102b3b", "line-width": 3 },
        },
        "blocks",
      );
    }
    const contrast = dark || base === "satellite";
    m.setPaintProperty(
      "land",
      "background-color",
      dark ? "#14232d" : "#e8efed",
    );
    m.setPaintProperty("paper", "fill-color", dark ? "#213543" : "#fffcf5");
    m.setPaintProperty("water", "fill-color", dark ? "#0c2335" : "#b3dbef");
    m.setPaintProperty("roads", "line-color", dark ? "#435464" : "#d6d0c5");
    m.setPaintProperty(
      "boundary",
      "line-color",
      contrast ? "#c9e7de" : "#688684",
    );
    m.setPaintProperty("blocks", "circle-color", [
      "match",
      ["get", "status"],
      0,
      contrast ? "#49e4c0" : "#008976",
      1,
      contrast ? "#ffbc5a" : "#df8a25",
      3,
      "#893af1",
      contrast ? "#ff577d" : "#e6335b",
    ]);
    for (const key of ["streets", "satellite"])
      m.setLayoutProperty(key, "visibility", base === key ? "visible" : "none");
    for (const key of ["blocks", "boundary"] as const)
      m.setLayoutProperty(key, "visibility", visible[key] ? "visible" : "none");
    marks.current.forEach((mark, i) => {
      const el = mark.getElement();
      el.style.display =
        (local(sites[i]) ? visible.hospitals : visible.nearby) ||
        sites[i].id === inspect ||
        sites[i].id === closed
          ? ""
          : "none";
      el.dataset.glyph = sites[i].id === closed ? "×" : "H";
      el.classList.toggle("excluded", sites[i].id === closed);
      el.classList.toggle("chosen", sites[i].id === inspect);
    });
    labels.current.forEach(
      (l) =>
        (l.getElement().style.display =
          visible.labels && base !== "streets" ? "" : "none"),
    );
  }, [base, visible, dark, ready, closed, inspect]);
  useEffect(() => {
    const m = map.current;
    if (!ready || !m?.getSource("tracts")) return;
    const features: GeoJSON.Feature[] = (analysis?.rows ?? []).map((t) => ({
      type: "Feature",
      geometry: t.geometry as GeoJSON.Geometry,
      properties: { id: t.id, shade: palette[t.group] },
    }));
    (m.getSource("tracts") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features,
    });
    m.setFilter("blocks", analysis ? [">", ["get", "status"], 0] : null);
    inspectBlock(null);
  }, [analysis?.metric, ready]);
  useEffect(() => {
    if (ready && map.current?.getLayer("tract-focus"))
      map.current.setFilter("tract-focus", ["==", ["get", "id"], tract]);
  }, [tract, ready]);
  return (
    <article
      className={"atlas " + base}
      aria-label="Denton County interactive map"
    >
      <div className="gl" ref={host} />
      <div className="maphead">
        <div className="finder glass">
          <input
            placeholder="Search cities or hospitals"
            aria-label="Search cities or hospitals"
            value={query}
            onFocus={() => {
              toggle(false);
              selectTract("");
              inspectBlock(null);
              open("");
            }}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") search("");
              if (e.key === "Enter" && query.trim() && matches[0])
                focus(matches[0]);
            }}
          />
          {query && (
            <button aria-label="Clear search" onClick={() => search("")}>
              ×
            </button>
          )}
          {query.trim() && (
            <div className="matches glass">
              {matches.length ? (
                matches.map((s) => (
                  <button
                    key={"id" in s ? s.id : s.name}
                    onClick={() => focus(s)}
                  >
                    {s.name}
                    {"id" in s
                      ? " · " + s.city + (local(s) ? "" : " · Outside county")
                      : ""}
                  </button>
                ))
              ) : (
                <p>No local matches</p>
              )}
            </div>
          )}
        </div>
        <button
          className="glass layerbtn"
          aria-expanded={layers}
          onClick={() => {
            toggle(!layers);
            search("");
            selectTract("");
            inspectBlock(null);
            open("");
          }}
        >
          <svg width="18" height="18" viewBox="0 0 20 20">
            <path d="M2 6l8-4 8 4-8 4zM2 10l8 4 8-4M2 14l8 4 8-4" />
          </svg>
          Layers
        </button>
      </div>
      {layers && (
        <div className="sheet glass">
          <b>Base map</b>
          <div className="bases">
            {["county", "streets", "satellite"].map((b) => (
              <button
                key={b}
                aria-pressed={base === b}
                onClick={() => {
                  setBase(b);
                  warn(false);
                }}
              >
                {b}
              </button>
            ))}
          </div>
          {Object.entries(visible).map(([id, v], i) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={v}
                disabled={id === "labels" && base === "streets"}
                onChange={() => {
                  show({ ...visible, [id]: !v });
                  open("");
                  const m = map.current;
                  if (m && id === "nearby") {
                    if (v) fit(m);
                    else
                      m.fitBounds(
                        [
                          [-97.41, 32.87],
                          [-96.73, 33.68],
                        ],
                        {
                          padding: { top: 80, left: 24, right: 28, bottom: 90 },
                          duration: 550,
                        },
                      );
                  }
                }}
              />
              {
                [
                  analysis ? "Blocks outside limit" : "Census blocks",
                  "Denton County hospitals (" + localCount + ")",
                  "Nearby hospitals (" + (19 - localCount) + ")",
                  "City labels",
                  "County boundary",
                ][i]
              }
            </label>
          ))}
          <p>
            All 19 sites count toward baseline access. Outside hospitals use
            outlined H markers. Streets and satellite require internet.
          </p>
        </div>
      )}
      <div className="zoom glass">
        <button aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>
          +
        </button>
        <button aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>
          −
        </button>
        <button
          title="Fit county"
          aria-label="Fit county"
          onClick={() => {
            selectTract("");
            inspectBlock(null);
            open("");
            if (map.current) fit(map.current);
          }}
        >
          ⌖
        </button>
        <button
          aria-label="Full screen"
          title="Full screen"
          onClick={(e) => {
            const el = e.currentTarget.closest("article")!;
            if (document.fullscreenElement) document.exitFullscreen();
            else if (el.requestFullscreen)
              el.requestFullscreen().catch(() =>
                el.classList.toggle("expanded"),
              );
            else el.classList.toggle("expanded");
          }}
        >
          ⛶
        </button>
      </div>
      {current && analysis && !selected && !layers && !query && (
        <div className="inspect glass tractcard">
          <button aria-label="Close tract" onClick={() => selectTract("")}>
            ×
          </button>
          <b>Tract {current.name}</b>
          <p>
            {current.outside.toLocaleString("en-US")} of{" "}
            {current.pop.toLocaleString("en-US")} residents outside {radius}{" "}
            {unit} · {((current.outside * 100) / current.pop).toFixed(1)}%
          </p>
          {closed && (
            <p>
              {current.lost.toLocaleString("en-US")} newly outside after closure
            </p>
          )}
          {indicators.map((k) => (
            <div key={k} className={k === analysis.metric ? "active" : ""}>
              {titles[k]}
              <b>{label(current, k)}</b>
            </div>
          ))}
        </div>
      )}
      {!analysis &&
        detail &&
        block !== null &&
        !selected &&
        !layers &&
        !query && (
          <div className="inspect glass">
            <button aria-label="Close block" onClick={() => inspectBlock(null)}>
              ×
            </button>
            <b>Block {detail.id}</b>
            <p>
              {detail.pop.toLocaleString("en-US")} residents ·{" "}
              {
                [
                  "Within limit",
                  "Outside limit",
                  "Lost coverage",
                  "Newly covered",
                ][detail.state]
              }
            </p>
            <p>
              {unit === "min"
                ? "Quickest modeled trip"
                : "Nearest existing site"}{" "}
              · {detail.nearest.cost.toFixed(2)} {unit}
            </p>
            <b>{sites.find((s) => s.id === detail.nearest.id)?.name}</b>
            {closed === detail.first.id && (
              <p>
                Before closure · {detail.first.cost.toFixed(2)} {unit}
              </p>
            )}
            {unit === "min" && (
              <p>
                Block point to road · {snap[block]} m
                {snap[block] > 500 ? " (low confidence)" : ""}
              </p>
            )}
          </div>
        )}
      {selected && (
        <div className="inspect glass">
          <button onClick={() => open("")} aria-label="Close hospital">
            ×
          </button>
          <b>{selected.name}</b>
          <p>
            {selected.city} ·{" "}
            {local(selected) ? "Denton County" : "Outside Denton County"} · CMS{" "}
            {selected.id}
          </p>
          <p>
            {(impact[selected.id] || 0).toLocaleString("en-US")} residents
            depend on this site alone within {radius} {unit}.
          </p>
          {!candidate && (
            <button
              className="dark"
              onClick={() => {
                change(selected.id === closed ? "" : selected.id);
                selectTract("");
                inspectBlock(null);
                open("");
              }}
            >
              {selected.id === closed ? "Restore hospital" : "Simulate closure"}
            </button>
          )}
        </div>
      )}
      {error && base !== "county" && (
        <button
          className="tileError glass"
          onClick={() => {
            setBase("county");
            warn(false);
          }}
        >
          Tiles unavailable · Use county map
        </button>
      )}
      {analysis && (
        <div className="tractKey glass">
          <b>{titles[analysis.metric]}</b>
          <div>
            Low{" "}
            {palette.map((c) => (
              <em key={c} style={{ background: c }} />
            ))}{" "}
            High
          </div>
          {visible.blocks && (
            <div>
              <em style={{ background: "#df8a25" }} /> Outside {radius} {unit}
              {closed && (
                <>
                  <em style={{ background: "#e6335b" }} /> Lost
                </>
              )}
            </div>
          )}
        </div>
      )}
      {!analysis && visible.blocks && (
        <div className="legend glass">
          <span>
            Within {radius} {unit}
          </span>
          <span>Outside</span>
          {closed && <span>Lost coverage</span>}
          {candidate && <span className="new8">New access</span>}
        </div>
      )}
      <div className="credit">
        US Census · CMS{" "}
        {unit === "min" && base !== "streets" && (
          <a href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors{" "}
          </a>
        )}
        {base === "streets" && (
          <a href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors
          </a>
        )}
        {base === "satellite" && (
          <a href="https://cloudless.eox.at">
            EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus
            Sentinel data 2020)
          </a>
        )}
      </div>
    </article>
  );
}
