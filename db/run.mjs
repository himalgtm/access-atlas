import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { prepare, simulate } from "../src/model.ts";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const native = process.argv.includes("--native");
function run(program, args, input) {
  const r = spawnSync(program, args, {
    input,
    encoding: "utf8",
    stdio: input ? ["pipe", "pipe", "inherit"] : "inherit",
    maxBuffer: 8 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  if (r.status !== 0) throw Error(program + " failed. See the message above.");
  return r.stdout;
}
mkdirSync(".atlas-db", { recursive: true });
if (!native) {
  try {
    writeFileSync(".atlas-db/password", randomBytes(32).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  run("docker", ["compose", "up", "-d", "--wait", "db"]);
}
const sql = (input) => {
  const flags = [
    "-X",
    "-q",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "atlas",
    "-d",
    "accessatlas",
  ];
  return native
    ? run("psql", flags, input)
    : run("docker", ["compose", "exec", "-T", "db", "psql", ...flags], input);
};
const data = JSON.parse(readFileSync("src/data.json", "utf8"));
const rows = prepare(data.blocks, data.sites);
const expected = [];
for (const mi of [3, 5, 10, 15]) {
  for (const h of data.sites) {
    const sim = simulate(rows, mi, h.id);
    expected.push({ mi, cms: h.id, baseline: sim.base, loss: sim.lost });
  }
}
// Only base64 characters are interpolated into SQL. psql receives input over stdin.
const pack = (value) =>
  "convert_from(decode('" +
  Buffer.from(JSON.stringify(value)).toString("base64") +
  "','base64'),'UTF8')::jsonb";
const summary = sql(`
BEGIN;
CREATE TEMP TABLE snapshot AS SELECT ${pack(data)} AS doc;
CREATE TEMP TABLE expected AS SELECT * FROM jsonb_to_recordset(${pack(expected)})
 AS t(mi int,cms text,baseline bigint,loss bigint);
${readFileSync("db/load.sql", "utf8")}
COMMIT;
SELECT mi,covered,max(lost) AS largest_loss FROM atlas.closures GROUP BY mi,covered ORDER BY mi;
`);
console.log(summary, "Validated 76 closure scenarios against the dashboard.");
for (const [view, order] of [
  ["closures", "mi,lost DESC,cms"],
  ["tracts", "mi,outside DESC,tract_geoid"],
]) {
  const csv = sql(
    "COPY (SELECT * FROM atlas." +
      view +
      " ORDER BY " +
      order +
      ") TO STDOUT WITH CSV HEADER;\n",
  );
  writeFileSync(".atlas-db/" + view + ".csv", csv);
  console.log("Saved .atlas-db/" + view + ".csv");
}
