import proj4 from "proj4";
const utm = proj4(
  "+proj=utm +zone=14 +datum=WGS84 +units=m +no_defs",
  "EPSG:4326",
);
// Reverse pipeline/build.py's local screen coordinates. Preserve the original
// projected model for distance tests, using WGS84 only for display.
export function lngLat(x: number, y: number): [number, number] {
  return utm.forward([649000 + x * 80.4672, 3701000 - y * 80.4672]);
}
export function lines(path: string) {
  return path
    .split("M")
    .filter(Boolean)
    .map((part) =>
      part
        .trim()
        .split(/\s+/)
        .map((pair) => {
          const [x, y] = pair.split(",").map(Number);
          return lngLat(x, y);
        }),
    );
}
