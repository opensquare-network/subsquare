import { expect, it } from "vitest";
import { compareTraffic, summarizeScripts } from "./traffic.mjs";

const origin = "http://localhost:7001";
const pages = {
  "/discussions": ["static/list.js"],
  "/posts/[id]": ["static/list.js", "static/detail.js"],
};

function entry(file, startTime, transferSize) {
  return {
    name: `${origin}/_next/static/${file}`,
    startTime,
    responseEnd: 120,
    transferSize,
    encodedBodySize: 400,
  };
}

it("separates prefetched route files, cache hits and later dynamic imports by request start", () => {
  const { beforeClick, afterClick } = summarizeScripts(
    [
      entry("list.js", 0, 1000),
      entry("detail.js", 90, 700),
      entry("detail.js", 105, 0),
      entry("sima.js", 110, 500),
      entry("site.css", 110, 45),
      {
        ...entry("detail.js", 105, 90),
        name: "https://example.org/_next/static/detail.js",
      },
    ],
    origin,
    pages,
    100,
  );
  expect(beforeClick.detailTransferBytes).toBe(700);
  expect(beforeClick.detail[0].endMs).toBe(20);
  expect(beforeClick.other).toEqual([]);
  expect(afterClick.detailTransferBytes).toBe(0);
  expect(afterClick.detail).toHaveLength(1);
  expect(afterClick.other.map((item) => item.file)).toEqual(["static/sima.js"]);
  expect(afterClick.transferBytes).toBe(500);
});

it("checks comparable traffic and socket peaks independently of navigation timing", () => {
  const sample = {
    kind: "ordinary",
    id: "1",
    listPage: "1",
    beforeClick: { detailTransferBytes: 100 },
    afterClick: { transferBytes: 0, detailTransferBytes: 0 },
    sockets: { afterClick: { peak: 1 } },
  };
  const report = { chain: "polkadot", chrome: "v1", results: [sample] };
  const next = structuredClone(report);
  next.results[0].headingMs = 10000;
  expect(compareTraffic(report, next)).toEqual([]);
  next.results[0].afterClick.transferBytes = 300;
  next.results[0].sockets.afterClick.peak++;
  expect(compareTraffic(report, next)).toHaveLength(2);
  next.results[0].id = "2";
  expect(() => compareTraffic(report, next)).toThrow();
});
