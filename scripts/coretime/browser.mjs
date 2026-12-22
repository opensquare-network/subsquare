import assert from "node:assert/strict";
import { checkData, salePath } from "./check.mjs";

const headings = {
  "/coretime/cores": "Cores",
  "/coretime/pool": "Pool",
  "/coretime/regions": "Regions",
  "/people": "No wallet connected",
};

async function checkTabs(page, props, text) {
  const { coretimeSale: sale, coretimeSaleTimeline } = props;
  await text(`Coretime Sale #${sale.id}`).waitFor();
  if (await text("Dismiss").isVisible()) await text("Dismiss").click();
  await text("Timeline").click();
  await text("Sale Start").waitFor();
  // A permanent UTC label would avoid a mismatch but lose local time.
  const start =
    coretimeSaleTimeline?.find((event) => event.name === "Initialized")?.indexer
      ?.blockTime ?? sale.initIndexer.blockTime;
  const local = await page.evaluate((ms) => {
    const date = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
      date.getDate(),
    )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
      date.getSeconds(),
    )}`;
  }, start);
  await text(local).waitFor();
  await text("History").click();
  await text("Sale Start").waitFor({ state: "hidden" });
}

export async function checkPage(page, target, path) {
  const errors = new Set();
  page.on("pageerror", (error) => errors.add(error.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /hydrat|did not match|Minified React error/i.test(message.text())
    ) {
      errors.add(message.text());
    }
  });
  page.setDefaultTimeout(15000);
  const url = target.origin + path;
  const response = await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  assert.equal(response.status(), 200);
  assert.equal(page.url(), url);
  await page.waitForFunction(() => window.next?.router?.isReady);
  const data = await page.evaluate(() => window.__NEXT_DATA__);
  checkData(target, path, data);
  const text = (value) =>
    page.getByText(value, { exact: true }).filter({ visible: true }).first();
  if (path === "/coretime/sales") {
    const { coretimeSale } = data.props.pageProps.pageProperties.props;
    await text("Active Sale").waitFor();
    await text("History").waitFor();
    await text(
      coretimeSale === null
        ? "No active sale"
        : `Coretime Sale #${coretimeSale.id}`,
    ).waitFor();
  } else if (path === "/coretime" || path === salePath) {
    const props = data.props.pageProps.pageProperties.props;
    if (props.coretimeSale === null) {
      await text("No active sale").waitFor();
    } else {
      await checkTabs(page, props, text);
    }
  } else {
    await text(headings[path]).waitFor();
  }
  assert.doesNotMatch(
    await page.locator("body").innerText(),
    /Application error|Internal Server Error/,
  );
  assert.equal(errors.size, 0, [...errors].join("\n"));
}
