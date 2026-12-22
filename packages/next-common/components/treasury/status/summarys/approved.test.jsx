// @vitest-environment jsdom
import React from "react";
import BigNumber from "bignumber.js";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextApi from "next-common/services/nextApi";
import ApprovedSpend from "./approvedSpend";
import ApprovedProposal from "./approvedProposal";

let root, container;
vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  EmptyList: { total: 0, items: [] },
}));
vi.mock("next-common/utils", () => ({
  toPrecision: (value, decimals = 0) =>
    BigNumber(value).shiftedBy(-decimals).toFixed(),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ symbol: "DOT", decimals: 10 }),
}));
vi.mock("next-common/hooks/useFiatPrice", () => ({
  useFiatPriceSnapshot: () => ({ price: 1, loading: false }),
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ isLoading, children }) => (isLoading ? "Loading" : children),
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/tooltip", () => ({ default: () => null }));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value, prefix }) => `${prefix}${value}`,
}));

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

async function render(element) {
  await act(async () => root.render(element));
  return container.textContent;
}

function page(items, total = items.length, page = 1) {
  return { result: { page, pageSize: 100, items, total } };
}

function expectFailure() {
  expect(container.textContent).toContain("Unavailable");
  expect(container.textContent).not.toContain("$");
  expect(container.querySelector("a")).toBeNull();
  expect(container.querySelector("button")?.textContent).toBe("Retry");
}

describe.each([
  [
    ApprovedSpend,
    "treasury/spends",
    (index) => ({
      index,
      extracted: {
        amount: 1000000,
        assetKind: { type: "assets", symbol: "USDC" },
      },
    }),
  ],
  [
    ApprovedProposal,
    "treasury/proposals/dotreasury-list",
    (proposalIndex) => ({
      proposalIndex,
      onchainData: { value: "10000000000" },
    }),
  ],
])("%s", (Summary, endpoint, item) => {
  const first = Array.from({ length: 100 }, (_, index) => item(index));

  it("counts and values all 101 approvals", async () => {
    nextApi.fetch
      .mockResolvedValueOnce(page(first, 101))
      .mockResolvedValueOnce(page([item(100)], 101, 2));
    expect(await render(<Summary />)).toBe("101Total$101");
    expect(nextApi.fetch).toHaveBeenCalledTimes(2);
    for (const number of [1, 2]) {
      expect(nextApi.fetch).toHaveBeenNthCalledWith(
        number,
        endpoint,
        {
          page: number,
          page_size: 100,
          status: "Approved",
        },
        { signal: expect.any(AbortSignal) },
      );
    }
  });

  it("stops on an exact page boundary", async () => {
    nextApi.fetch.mockResolvedValueOnce(page(first));
    expect(await render(<Summary />)).toBe("100Total$100");
    expect(nextApi.fetch).toHaveBeenCalledOnce();
  });

  it("withholds incomplete results and restarts at page one after failure", async () => {
    const second = Promise.withResolvers();
    nextApi.fetch
      .mockResolvedValueOnce(page(first, 101))
      .mockReturnValueOnce(second.promise)
      .mockResolvedValueOnce(page([item(7)]));
    expect(await render(<Summary />)).toBe("Loading");
    await act(async () => second.resolve({ error: { message: "offline" } }));
    expectFailure();
    await act(async () => container.querySelector("button").click());
    expect(container.textContent).toBe("1Total$1");
    expect(nextApi.fetch.mock.calls.map(([, params]) => params.page)).toEqual([
      1, 2, 1,
    ]);
  });

  it("aborts on unmount and never requests a next page after a late response", async () => {
    const pending = Promise.withResolvers();
    nextApi.fetch.mockReturnValueOnce(pending.promise);
    await render(<Summary />);
    const signal = nextApi.fetch.mock.calls[0][2].signal;
    expect(signal.aborted).toBe(false);
    await render(null);
    expect(signal.aborted).toBe(true);
    await act(async () => pending.resolve(page(first, 101)));
    expect(nextApi.fetch).toHaveBeenCalledOnce();
  });

  it.each([
    ["missing result", { result: null }],
    ["missing items", { result: { page: 1, pageSize: 100, total: 0 } }],
    ["invalid total", page([], "0")],
    ["short page", page([item(0)], 101)],
    ["overflow", page([item(0)], 0)],
    ["invalid row", page([null])],
    ["wrong page size", { result: { ...page(first).result, pageSize: 50 } }],
  ])("rejects %s", async (_, response) => {
    nextApi.fetch.mockResolvedValueOnce(response);
    await render(<Summary />);
    expectFailure();
    expect(nextApi.fetch).toHaveBeenCalledOnce();
  });

  it.each([
    ["repeated page", page([item(100)], 101, 1)],
    ["duplicate index", page([item(0)], 101, 2)],
    ["changed total", page([item(100), item(101)], 102, 2)],
    ["empty page", page([], 101, 2)],
  ])("discards prior pages on %s", async (_, response) => {
    nextApi.fetch
      .mockResolvedValueOnce(page(first, 101))
      .mockResolvedValueOnce(response);
    await render(<Summary />);
    expectFailure();
    expect(nextApi.fetch).toHaveBeenCalledTimes(2);
  });
});
