import { expect, it } from "vitest";
import {
  compareTraffic,
  matchesDetail,
  navigationScenario,
  summarizeData,
  summarizeScripts,
} from "./traffic.mjs";

const origin = "http://localhost:7001";
const pages = {
  "/discussions": ["static/list.js"],
  "/posts/[id]": ["static/list.js", "static/detail.js"],
  "/referenda": ["static/gov.js"],
  "/referenda/[id]": ["static/gov.js", "static/referendum.js"],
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
    navigationScenario("ordinary", "4:382"),
  );
  expect(beforeClick.detailTransferBytes).toBe(700);
  expect(beforeClick.detail[0].endMs).toBe(20);
  expect(beforeClick.other).toEqual([]);
  expect(afterClick.detailTransferBytes).toBe(0);
  expect(afterClick.detail).toHaveLength(1);
  expect(afterClick.other.map((item) => item.file)).toEqual(["static/sima.js"]);
  expect(afterClick.transferBytes).toBe(500);
});

it("uses referendum links, indices and chunks even for a Sima-authored referendum", () => {
  const scenario = navigationScenario("referenda", "2:0");
  expect(scenario).toMatchObject({
    listPage: "2",
    path: "/referenda/0",
    listRoute: "/referenda",
  });
  expect(
    matchesDetail(scenario, { referendumIndex: 0, dataSource: "sima" }),
  ).toBe(true);
  expect(matchesDetail(scenario, { postUid: "0", referendumIndex: 1 })).toBe(
    false,
  );
  const { beforeClick, afterClick } = summarizeScripts(
    [
      entry("gov.js", 1, 300),
      entry("referendum.js", 90, 800),
      entry("detail.js", 100, 200),
    ],
    origin,
    pages,
    100,
    scenario,
  );
  expect(beforeClick.transferBytes).toBe(800);
  expect(beforeClick.detailTransferBytes).toBe(800);
  expect(afterClick.detailTransferBytes).toBe(0);
  expect(afterClick.other[0].file).toBe("static/detail.js");
});

it("checks both the UID and the expected discussion source", () => {
  const ordinary = navigationScenario("ordinary", "4:382");
  const sima = navigationScenario("sima", "1:471");
  expect(ordinary.path).toBe("/posts/382");
  expect(matchesDetail(ordinary, { postUid: "382" })).toBe(true);
  expect(matchesDetail(ordinary, { postUid: "382", dataSource: "sima" })).toBe(
    false,
  );
  expect(matchesDetail(sima, { postUid: 471, dataSource: "sima" })).toBe(true);
  expect(matchesDetail(sima, { postUid: 471 })).toBe(false);
  expect(matchesDetail(sima, { postUid: 470, dataSource: "sima" })).toBe(false);
  expect(() => navigationScenario("referenda", "0:5")).toThrow();
});

it("keeps only the target Next data timings, including requests spanning the click", () => {
  const path = "/_next/data/build/referenda/42.json";
  const data = {
    ...entry("unused", 90, 750),
    name: `${origin}${path}?id=42`,
    responseStart: 110,
    responseStatus: 200,
  };
  expect(
    summarizeData(
      [
        { ...data, name: `https://elsewhere.example${path}` },
        { ...data, name: `${origin}/_next/data/build/posts/42.json` },
        data,
        { ...data, startTime: 105, transferSize: 0 },
      ],
      `${origin}${path}`,
      100,
    ),
  ).toEqual([
    {
      status: 200,
      startMs: -10,
      firstByteMs: 10,
      endMs: 20,
      durationMs: 30,
      transferBytes: 750,
      encodedBytes: 400,
    },
    expect.objectContaining({ startMs: 5, durationMs: 15, transferBytes: 0 }),
  ]);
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
