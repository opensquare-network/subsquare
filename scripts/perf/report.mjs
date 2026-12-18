import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { parseArgs } from "node:util";
import { measureBuild, regressions } from "./build.mjs";
import { measureHome } from "./home.mjs";

const { values } = parseArgs({
  options: {
    app: { type: "string", default: "packages/next" },
    record: { type: "string" },
    replay: { type: "string" },
    out: { type: "string" },
    baseline: { type: "string" },
  },
});
if (!values.out || Boolean(values.record) === Boolean(values.replay)) {
  throw new Error(
    "Use --out REPORT and either --record FIXTURE or --replay FIXTURE",
  );
}
const dir = resolve(values.app);
const build = measureBuild(dir);
process.env.NODE_ENV = "production";
process.env.NEXT_TELEMETRY_DISABLED = "1";
const next = createRequire(join(dir, "package.json"))("next");
const app = next({ dev: false, dir });
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const save = (file, data) =>
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
try {
  await app.prepare();
  const chain = process.env.CHAIN;
  if (!chain || chain !== process.env.NEXT_PUBLIC_CHAIN)
    throw new Error("Check the app chain settings");
  const fixture = values.record
    ? { chain, responses: {} }
    : readJson(values.replay);
  if (fixture.chain !== chain) throw new Error("Fixture chain mismatch");
  const home = await measureHome(app, fixture, !!values.record, build.buildId);
  const report = {
    version: 1,
    chain,
    fixture: createHash("sha256").update(JSON.stringify(fixture)).digest("hex"),
    ...build,
    home,
  };
  if (values.record) save(values.record, fixture);
  save(values.out, report);
  console.log(chain, build.buildId, {
    requests: home.requests.length,
    peak: home.peak,
    dataBytes: home.dataBytes,
  });
  console.table(
    Object.entries(build.routes).map(([route, { initial, from, added }]) => ({
      route,
      initialGzip: initial.gzip,
      from,
      addedGzip: added.gzip,
    })),
  );
  if (values.baseline) {
    const changes = regressions(readJson(values.baseline), report);
    if (changes.length) {
      console.error(changes.join("\n"));
      process.exitCode = 1;
    } else console.log("No regressions");
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await app.close();
}
// Some server-side dependencies keep timers alive after Next shuts down.
process.exit(process.exitCode ?? 0);
