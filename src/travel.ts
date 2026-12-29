import snapshot from "./drive.json" with { type: "json" };
import data from "./data.json" with { type: "json" };
import { prepare } from "./model.ts";
export const driveTimes = snapshot.deciseconds
  .trim()
  .split("\n")
  .map((row) => row.split(" ").map(Number));
if (
  driveTimes.length !== data.blocks.length ||
  snapshot.cms.join() !== data.sites.map((s) => s.id).join() ||
  driveTimes.some(
    (r) =>
      r.length !== data.sites.length ||
      r.some((t) => !Number.isInteger(t) || t < 0),
  )
)
  throw new Error("Travel matrix mismatch. Rebuild using routing/build.mjs.");
export const timeRows = prepare(data.blocks, data.sites, driveTimes);
export const snap = snapshot.snap;
export const siteSnap = snapshot.siteSnap;
export const roadDate = snapshot.date;
