import data from "./data.json" with { type: "json" };
import { region } from "./regional.ts";
import { indicators, type Metric } from "./equity.ts";
export type Scenario = {
  tab: "access" | "region" | "equity" | "sites";
  drive: boolean;
  limit: number;
  county: string;
  closed: string;
  metric: Metric;
  pick: number;
};
export function readScenario(hash: string): Scenario {
  const [name, params] = hash.replace(/^#/, "").split("?");
  const q = new URLSearchParams(params);
  const tab =
    name === "region" || name === "sites" || name === "equity"
      ? name
      : "access";
  const drive =
    (tab === "access" || tab === "equity") && q.get("unit") !== "mi";
  const limits = drive ? [10, 15, 30, 45] : region.radii;
  const n = Number(q.get("limit"));
  const hospitals = tab === "region" ? region.sites : data.sites;
  const k = Number(q.get("rank")) - 1;
  return {
    tab,
    drive,
    limit: limits.includes(n) ? n : limits[1],
    county:
      tab === "region"
        ? region.areas.find((a) => a.name === q.get("county"))?.name || ""
        : "",
    closed:
      tab === "sites"
        ? ""
        : hospitals.find((h) => h.id === q.get("closed"))?.id || "",
    metric: indicators.find((m) => m === q.get("metric")) || "senior",
    pick: tab === "sites" && Number.isInteger(k) && k >= 0 && k < 5 ? k : 0,
  };
}
export function writeScenario(s: Scenario) {
  const q = new URLSearchParams();
  const drive = s.drive && (s.tab === "access" || s.tab === "equity");
  if (!drive && (s.tab === "access" || s.tab === "equity")) q.set("unit", "mi");
  if (s.limit !== (drive ? 15 : 5)) q.set("limit", String(s.limit));
  if (s.tab === "region" && s.county) q.set("county", s.county);
  if (s.tab === "equity" && s.metric !== "senior") q.set("metric", s.metric);
  if (s.tab === "sites" && s.pick) q.set("rank", String(s.pick + 1));
  if (s.tab !== "sites" && s.closed) q.set("closed", s.closed);
  return "#" + s.tab + (q.size ? "?" + q : "");
}
