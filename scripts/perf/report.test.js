import { gzipSync } from "node:zlib";
import { expect, it, vi } from "vitest";
import { sizes, regressions } from "./build.mjs";
import { pageData, traceBackend } from "./home.mjs";

it("counts each JS file once and compresses files independently", () => {
  const bytes = Buffer.from("test");
  expect(sizes(["a.js", "b.js", "a.js", "a.css"], () => bytes)).toEqual({
    files: 2,
    raw: 8,
    gzip: 2 * gzipSync(bytes, { level: 6 }).length,
  });
});

it("counts the UTF-8 payload in the actual script and verifies its origin", () => {
  const data = JSON.stringify({
    page: "/",
    buildId: "123",
    props: { pageProps: { chain: "polkadot", title: "你好" } },
  });
  const html = `<script id="__NEXT_DATA__" type="application/json">${data}</script>`;
  expect(pageData(html, "123", "polkadot")).toBe(Buffer.byteLength(data));
  expect(() => pageData(html, "old", "polkadot")).toThrow();
  expect(() => pageData("", "123", "polkadot")).toThrow();
});

it("replays duplicate and dependent requests without contacting the backend", async () => {
  const url = new URL("https://example.org/summary");
  const live = vi.fn();
  const trace = traceBackend(
    url,
    { "/summary": { status: 200, body: { active: 1 } } },
    false,
    live,
  );
  const [response] = await Promise.all([trace.traced(url), trace.traced(url)]);
  expect(await response.json()).toEqual({ active: 1 });
  await trace.traced(url);
  expect(trace.result().peak).toBe(2);
  expect(trace.result().requests).toHaveLength(3);
  expect(live).not.toHaveBeenCalled();
});

it("fails the report even if the caller handles a fixture miss", async () => {
  const url = new URL("https://example.org/list?page=2");
  const trace = traceBackend(url, {}, false, vi.fn());
  await expect(trace.traced(url)).rejects.toThrow("Missing fixture");
  expect(trace.result).toThrow("/list?page=2");
});

it("only compares matching fixtures and flags increases and lost parallelism", () => {
  const before = {
    version: 1,
    chain: "polkadot",
    fixture: "a",
    home: { requests: [{}], peak: 2, dataBytes: 15 },
    routes: { "/": { initial: { gzip: 10 }, added: { gzip: 3 } } },
  };
  expect(regressions(before, before)).toEqual([]);
  expect(() => regressions(before, { ...before, fixture: "b" })).toThrow();
  const after = structuredClone(before);
  after.home.requests.push({});
  after.home.peak--;
  after.home.dataBytes++;
  after.routes["/"].added.gzip++;
  after.routes["/"].initial.gzip--;
  expect(regressions(before, after)).toHaveLength(4);
});
