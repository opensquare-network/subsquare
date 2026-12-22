import { parseArgs } from "node:util";
import { checkRoute, healthPaths, salePath } from "./check.mjs";
import { checkPage } from "./browser.mjs";

const { values: options } = parseArgs({
  options: {
    chain: { type: "string" },
    build: { type: "string" },
    origin: { type: "string" },
    paths: { type: "boolean" },
    browser: { type: "boolean" },
  },
});
const { chain, build } = options;
if (!chain) throw new Error("Specify --chain");
const routes = healthPaths(chain);
if (options.paths) {
  console.log(routes.join(" "));
  process.exit(0);
}
if (!routes.length || !build) {
  throw new Error(
    "Specify --chain polkadot or --chain kusama and --build BUILD_ID",
  );
}
const origin = new URL(options.origin ?? `https://${chain}.subsquare.io`)
  .origin;
const target = { origin, chain, build };

async function run(label, check) {
  try {
    await check();
    console.log("PASS", chain, label);
  } catch (error) {
    console.error("FAIL", chain, label, error.message);
    process.exitCode = 1;
  }
}

for (const path of routes) {
  await run(path, () => checkRoute(target, path));
}

if (options.browser) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1440, 390]) {
      for (const timezoneId of ["UTC", "Asia/Shanghai", "America/New_York"]) {
        const paths =
          timezoneId === "Asia/Shanghai" ? routes : ["/coretime", salePath];
        for (const path of paths) {
          await run(`${width} ${timezoneId} ${path}`, async () => {
            const page = await browser.newPage({
              viewport: { width, height: 900 },
              timezoneId,
            });
            try {
              await checkPage(page, target, path);
            } finally {
              await page.close();
            }
          });
        }
      }
    }
  } finally {
    await browser.close();
  }
}
