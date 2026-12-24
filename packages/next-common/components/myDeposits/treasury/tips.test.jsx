// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { useDepositTreasuryTipsTab } from "./tips";

vi.mock("next-common/services/nextApi", async () => {
  const { default: Api } = await import("next-common/services/api");
  return { backendApi: new Api("https://example.test/") };
});
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({ decimals: 10, symbol: "DOT" }),
}));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => null }));
vi.mock("../referenda/useSubReferendumInfo", () => ({}));
vi.mock("../undoButton", () => ({}));
vi.mock("../../tooltip", () => ({ default: ({ children }) => children }));
vi.mock("../../tags/state/styled", () => ({
  ActiveTag: "b",
  ClosedTag: "i",
  NegativeTag: "del",
  PositiveTag: "ins",
  StartTag: "u",
}));
vi.mock("../../postList/postTitle", () => ({
  default: ({ href, data }) => <a href={href}>{data.title}</a>,
}));
vi.mock("../../valueDisplay", () => ({
  default: ({ value, symbol }) => (
    <span>
      {value} {symbol}
    </span>
  ),
}));

const deposits = [
  { hash: "0xaaa", deposit: "10000000000" },
  { hash: "0xbbb", deposit: "20000000000" },
];
const detail = {
  title: "First tip",
  deposit: "0",
  onchainData: { state: { state: "NewTip" }, meta: { tips: [{}] } },
};
let root, container, tab;

function Table({ items = [], source = deposits }) {
  tab = useDepositTreasuryTipsTab(source);
  return items.map((item) => {
    const row = tab.formatter(item);
    return (
      <div key={item.hash}>
        {tab.columns.map((column) => (
          <React.Fragment key={column.name}>
            {column.cellRender(row, item, items)}
          </React.Fragment>
        ))}
      </div>
    );
  });
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn());
  container = document.createElement("div");
  root = createRoot(container);
  act(() => root.render(<Table />));
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps both deposits after a 503 and retries just the failed tip", async () => {
  fetch
    .mockResolvedValueOnce(Response.json(detail))
    .mockResolvedValueOnce(new Response("Unavailable", { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({ ...detail, title: "Second tip", height: 42 }),
    );

  const { result } = await tab.api.fetchData();
  expect(result.total).toBe(2);
  expect(result.items).toMatchObject(deposits);
  expect(result.items[1].detailUnavailable).toBe(true);
  act(() => root.render(<Table items={result.items} />));
  const [first, second] = container.children;
  expect(first.textContent).toContain("First tip");
  expect(first.textContent).toContain("1 DOT");
  expect(first.textContent).toContain("Tipping (1)");
  expect(second.textContent).toContain("2 DOT");
  expect(second.textContent).toContain("Details unavailable");
  expect(second.querySelector("a").textContent).toBe("0xbbb");
  expect(second.querySelector("a").getAttribute("href")).toBe(
    "/treasury/tips/0xbbb",
  );
  const retry = second.querySelector("button");
  expect(retry.textContent).toBe("Retry");
  await act(async () => retry.click());
  expect(second.textContent).toContain("Second tip");
  expect(second.textContent).toContain("Tipping (1)");
  expect(second.textContent).toContain("2 DOT");
  expect(second.querySelector("a").getAttribute("href")).toBe(
    "/treasury/tips/42_0xbbb",
  );
  expect(second.querySelector("button")).toBeNull();
  expect((await tab.api.fetchData()).result.items[1]).toMatchObject({
    ...deposits[1],
    title: "Second tip",
  });
  expect(fetch.mock.calls.map(([url]) => url.pathname)).toEqual([
    "/treasury/tips/0xaaa",
    "/treasury/tips/0xbbb",
    "/treasury/tips/0xbbb",
  ]);
});

it("shares a pending retry and keeps rejected requests retryable", async () => {
  const pending = Promise.withResolvers();
  const request = vi
    .spyOn(backendApi, "fetch")
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce({ result: detail })
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: detail });
  const { result } = await tab.api.fetchData();
  act(() => root.render(<Table items={result.items} />));
  const retry = container.querySelector("button");
  act(() => retry.click());
  expect(retry.disabled).toBe(true);
  const reload = tab.api.fetchData();
  expect(request).toHaveBeenCalledTimes(3);
  await act(async () => {
    pending.resolve({ error: { status: 503 } });
    await reload;
  });
  expect(retry.disabled).toBe(false);
  await act(async () => {
    const { result } = await tab.api.fetchData();
    expect(result.items).toMatchObject(deposits);
  });
  expect(container.querySelector("button")).toBeNull();
  expect(request.mock.calls.map(([path]) => path)).toEqual([
    "treasury/tips/0xaaa",
    "treasury/tips/0xbbb",
    "treasury/tips/0xaaa",
    "treasury/tips/0xaaa",
  ]);
});

it("starts fresh when the deposits array changes, even for the same hash", async () => {
  fetch
    .mockResolvedValueOnce(Response.json(detail))
    .mockResolvedValueOnce(new Response("Unavailable", { status: 503 }))
    .mockResolvedValueOnce(Response.json({ ...detail, title: "Updated" }));
  const { result } = await tab.api.fetchData();
  const source = [{ ...deposits[0], deposit: "30000000000" }];
  act(() => root.render(<Table items={result.items} source={source} />));
  const updated = await tab.api.fetchData();
  expect(updated.result).toMatchObject({
    total: 1,
    items: [{ ...source[0], title: "Updated" }],
  });
});
