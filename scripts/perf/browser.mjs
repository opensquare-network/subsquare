import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { summarizeScripts, compareTraffic } from "./traffic.mjs";

const { values } = parseArgs({
  options: {
    app: { type: "string", default: "packages/next" },
    out: { type: "string" },
    ordinary: { type: "string" },
    sima: { type: "string" },
    baseline: { type: "string" },
  },
});
const scenarios = ["ordinary", "sima"].map((kind) => {
  const match = values[kind]?.match(/^([1-9]\d*):([1-9]\d*)$/);
  if (!match || !values.out)
    throw new Error("Use --ordinary PAGE:ID --sima PAGE:ID --out REPORT");
  return { kind, listPage: match[1], id: match[2] };
});

const dir = resolve(values.app);
const { pages } = JSON.parse(
  readFileSync(join(dir, ".next/build-manifest.json"), "utf8"),
);
const buildId = readFileSync(join(dir, ".next/BUILD_ID"), "utf8").trim();
process.env.NODE_ENV = "production";
process.env.NEXT_TELEMETRY_DISABLED = "1";
const next = createRequire(join(dir, "package.json"))("next");
const app = next({ dev: false, dir });

async function measure(browser, origin, { kind, listPage, id }) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  const path = `/posts/${id}`;
  const sockets = { opened: 0, peak: 0, active: 0, metadataRequests: 0 };
  const errors = [];
  const dataPath = `/_next/data/${buildId}${path}.json`;
  let dataStatus = "not requested";
  page.on("response", (response) => {
    if (new URL(response.url()).pathname === dataPath)
      dataStatus = response.status();
  });
  let documents = 0;
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("request", (req) => {
    if (new URL(req.url()).pathname === dataPath) dataStatus = "pending";
    if (req.isNavigationRequest() && req.frame() === page.mainFrame())
      documents++;
  });
  page.on("websocket", (socket) => {
    sockets.opened++;
    sockets.peak = Math.max(sockets.peak, ++sockets.active);
    socket.on("close", () => sockets.active--);
    socket.on("framesent", ({ payload }) => {
      if (
        typeof payload === "string" &&
        payload.includes('"state_getMetadata"')
      )
        sockets.metadataRequests++;
    });
  });
  await page.addInitScript(() => performance.setResourceTimingBufferSize(5000));
  try {
    const response = await page.goto(`${origin}/discussions?page=${listPage}`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    if (!response.ok()) throw new Error(`List HTTP ${response.status()}`);
    await page.waitForFunction(() => window.next?.router?.isReady);
    const listBuild = await page.evaluate(() => window.__NEXT_DATA__.buildId);
    if (listBuild !== buildId) throw new Error("Unexpected build ID");
    const link = page.locator(`p[title] a[href="${path}"]`).first();
    await link.scrollIntoViewIfNeeded({ timeout: 10000 });
    // Keep the visible-link prefetch window equal across builds.
    await page.waitForTimeout(1500);
    const beforeSockets = { ...sockets };
    await link.evaluate((anchor) =>
      anchor.addEventListener(
        "click",
        () => performance.mark("discussion-click"),
        { once: true },
      ),
    );
    await link.click();
    await page.waitForFunction((target) => location.pathname === target, path, {
      timeout: 60000,
    });
    if (documents !== 1) throw new Error(`Full document navigation to ${path}`);
    await page.waitForFunction(
      () =>
        window.next.router.pathname === "/posts/[id]" &&
        document.querySelector("h1.text20Bold")?.innerText.trim(),
    );
    const timing = await page.evaluate(() => {
      const click =
        performance.getEntriesByName("discussion-click")[0]?.startTime;
      return { click, headingMs: Math.round(performance.now() - click) };
    });
    if (!Number.isFinite(timing.click))
      throw new Error(`Lost click mark for ${path}`);
    await page.waitForTimeout(1000);
    const { entries, source, uid } = await page.evaluate(() => {
      const detail =
        window.next.router.components["/posts/[id]"].props.pageProps
          .pageProperties.props.detail;
      return {
        entries: performance
          .getEntriesByType("resource")
          .map((entry) => entry.toJSON()),
        source: detail?.dataSource,
        uid: detail?.postUid,
      };
    });
    if (String(uid) !== id || (source === "sima") !== (kind === "sima"))
      throw new Error(`Unexpected post or source for ${kind} ${path}`);
    if (documents !== 1 || errors.length)
      throw new Error(
        `${path} documents=${documents} page errors=${errors.join(",")}`,
      );
    return {
      kind,
      listPage,
      id,
      documents,
      headingMs: timing.headingMs,
      sockets: { beforeClick: beforeSockets, afterClick: { ...sockets } },
      ...summarizeScripts(entries, origin, pages, timing.click),
    };
  } catch (error) {
    console.error(
      kind,
      new URL(page.url()).pathname,
      { documents, errors, dataStatus },
      await page
        .evaluate(() => ({
          route: window.next?.router?.pathname,
          clicked: performance.getEntriesByName("discussion-click").length,
        }))
        .catch(() => null),
    );
    throw error;
  } finally {
    await page.close();
  }
}

let browser, server;
try {
  await app.prepare();
  const handle = app.getRequestHandler();
  server = createServer((req, res) => handle(req, res));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const results = [];
  for (const scenario of scenarios) {
    const result = await measure(browser, origin, scenario);
    results.push(result);
    console.log(result.kind, {
      headingMs: result.headingMs,
      preClickDetailBytes: result.beforeClick.detailTransferBytes,
      postClickDetailBytes: result.afterClick.detailTransferBytes,
      postClickTotalBytes: result.afterClick.transferBytes,
      sockets: result.sockets,
    });
  }
  const report = {
    chain: process.env.CHAIN,
    buildId,
    chrome: browser.version(),
    results,
  };
  writeFileSync(values.out, JSON.stringify(report, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  if (values.baseline) {
    const changes = compareTraffic(
      JSON.parse(readFileSync(values.baseline, "utf8")),
      report,
    );
    if (changes.length) {
      console.error(changes.join("\n"));
      process.exitCode = 1;
    } else console.log("No traffic increases");
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server?.close();
  await app.close();
}
process.exit(process.exitCode ?? 0);
