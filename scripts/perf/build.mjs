import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

export function sizes(files, read) {
  const unique = new Set(files.filter((file) => file.endsWith(".js")));
  let raw = 0;
  let gzip = 0;
  for (const file of unique) {
    const data = read(file);
    raw += data.length;
    gzip += gzipSync(data, { level: 6 }).length;
  }
  return { files: unique.size, raw, gzip };
}

export function measureBuild(dir) {
  const read = (name) => readFileSync(join(dir, ".next", name));
  const { pages } = JSON.parse(read("build-manifest.json"));
  const stats = JSON.parse(read("diagnostics/route-bundle-stats.json"));
  const routes = {};
  for (const route of [
    "/",
    "/discussions",
    "/posts/[id]",
    "/user/[...params]",
    "/referenda",
    "/referenda/[id]",
    "/treasury",
  ]) {
    const entry = stats.find((item) => item.route === route);
    if (!entry || !pages[route]) throw new Error(`Missing route ${route}`);
    const from =
      { "/posts/[id]": "/discussions", "/referenda/[id]": "/referenda" }[
        route
      ] ?? "/_app";
    const initial = entry.firstLoadChunkPaths.map((name) =>
      name.replace(/^\.next\//, ""),
    );
    const added = pages[route].filter((name) => !pages[from].includes(name));
    routes[route] = {
      initial: sizes(initial, read),
      from,
      added: sizes(added, read),
    };
  }
  return { buildId: read("BUILD_ID").toString().trim(), routes };
}

export function regressions(before, after) {
  if (
    before.chain !== after.chain ||
    before.fixture !== after.fixture ||
    before.version !== after.version
  ) {
    throw new Error(
      "Use the same report version, chain and SSR fixture for comparison",
    );
  }
  const changes = [];
  function check(name, a, b, direction = 1) {
    if (!Number.isFinite(a) || !Number.isFinite(b))
      throw new Error(`Invalid ${name}`);
    if ((b - a) * direction > 0) changes.push(`${name} ${a} -> ${b}`);
  }
  check(
    "SSR requests",
    before.home.requests.length,
    after.home.requests.length,
  );
  check("SSR peak concurrency", before.home.peak, after.home.peak, -1);
  check("__NEXT_DATA__ bytes", before.home.dataBytes, after.home.dataBytes);
  for (const [route, entry] of Object.entries(after.routes)) {
    for (const scope of ["initial", "added"]) {
      check(
        `${route} ${scope} gzip`,
        before.routes[route][scope].gzip,
        entry[scope].gzip,
      );
    }
  }
  return changes;
}
