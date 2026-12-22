// @vitest-environment jsdom
import React from "react";
import BigNumber from "bignumber.js";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import nextApi from "next-common/services/nextApi";
import ApprovedSpend from "./approvedSpend";
import ApprovedProposal from "./approvedProposal";

let root, container, settings, quote;
vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn() },
}));
vi.mock("next-common/utils", () => ({
  toPrecision: (value, decimals = 0) =>
    BigNumber(value).shiftedBy(-decimals).toFixed(),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => settings,
}));
vi.mock("next-common/hooks/useFiatPrice", () => ({
  useFiatPriceSnapshot: () => quote,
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
  settings = { symbol: "DOT", decimals: 10 };
  quote = { price: 1, loading: false };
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

function spend(index, amount, symbol, type = "assets") {
  return { index, extracted: { amount, assetKind: { type, symbol } } };
}

function proposal(proposalIndex, value) {
  return { proposalIndex, onchainData: { value } };
}

function expectFailure() {
  expect(container.textContent).toContain("Unavailable");
  expect(container.textContent).not.toContain("$");
  expect(container.querySelector("a")).toBeNull();
  expect(container.querySelector("button")?.textContent).toBe("Retry");
}

describe.each([
  [ApprovedSpend, "treasury/spends", (index) => spend(index, 1000000, "USDC")],
  [
    ApprovedProposal,
    "treasury/proposals/dotreasury-list",
    (index) => proposal(index, "10000000000"),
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

describe.each([
  [
    ApprovedSpend,
    "/treasury/spends?status=approved",
    (index, amount) => spend(index, amount, undefined, "native"),
  ],
  [ApprovedProposal, "/treasury/proposals", proposal],
])("%s native valuation", (Summary, href, native) => {
  it("keeps the count and reprices a late quote without refetching", async () => {
    quote = { loading: true };
    nextApi.fetch.mockResolvedValueOnce(page([native(0, "10000000001")]));
    expect(await render(<Summary />)).toContain("1TotalLoading");
    expect(container.querySelector("a").getAttribute("href")).toBe(href);
    quote = { loading: false };
    expect(await render(<Summary />)).toBe("1TotalUnavailable");
    quote = { price: 2.5 };
    expect(await render(<Summary />)).toBe("1Total$2.50000000025");
    quote = { price: 3 };
    expect(await render(<Summary />)).toBe("1Total$3.0000000003");
    expect(nextApi.fetch).toHaveBeenCalledOnce();
  });

  it.each([null, 0, -1, "bad", Infinity])(
    "rejects a quote of %s",
    async (price) => {
      quote = { price };
      nextApi.fetch.mockResolvedValueOnce(page([native(1, "10000000000")]));
      expect(await render(<Summary />)).toBe("1TotalUnavailable");
    },
  );

  it("confirms an empty list without waiting for a price", async () => {
    quote = { loading: true };
    nextApi.fetch.mockResolvedValueOnce(page([]));
    expect(await render(<Summary />)).toBe("0Total$0");
  });

  it("confirms native zero while the quote is pending", async () => {
    quote = { loading: true };
    nextApi.fetch.mockResolvedValueOnce(page([native(0, 0)]));
    expect(await render(<Summary />)).toBe("1Total$0");
  });

  it("keeps a zero subtotal distinct from a complete zero", async () => {
    nextApi.fetch.mockResolvedValueOnce(
      page([native(1, "0"), native(2, null)]),
    );
    expect(await render(<Summary />)).toBe("2Total$0 (partial)");
  });

  it("does not mask a failed list behind a pending quote", async () => {
    quote = { loading: true };
    nextApi.fetch.mockRejectedValueOnce(new Error("offline"));
    await render(<Summary />);
    expectFailure();
  });

  it.each([
    "0x",
    "0x123g",
    "-10",
    "1.5",
    "",
    undefined,
    Number.MAX_SAFE_INTEGER + 1,
  ])("excludes invalid units %s from the subtotal", async (invalid) => {
    nextApi.fetch.mockResolvedValueOnce(
      page([native(1, "20000000000"), native(2, invalid)]),
    );
    expect(await render(<Summary />)).toBe("2Total$2 (partial)");
  });
});

it("values Kusama Spend #26 in hex and Proposal #462 above 2^53", async () => {
  settings = { symbol: "KSM", decimals: 12 };
  quote = { price: 2 };
  nextApi.fetch
    .mockResolvedValueOnce(
      page([spend(26, "0x000000000000000000112d0b07a19000", "KSM", "native")]),
    )
    .mockResolvedValueOnce(page([proposal(462, "10422850000000000")]));
  expect(await render(<ApprovedSpend />)).toBe("1Total$9669.2");
  expect(await render(<ApprovedProposal />)).toBe("1Total$20845.7");
});

it("keeps all existing non-native conversions independent of native prices", async () => {
  quote = { loading: true };
  nextApi.fetch.mockResolvedValueOnce(
    page([
      spend(1, 1250000, "USDC"),
      spend(2, "2500000", "USDT"),
      spend(3, "1000000000000000001", "HOLLAR"),
      spend(4, "20000000000", "DOT"),
    ]),
  );
  expect(await render(<ApprovedSpend />)).toBe("4Total$6.750000000000000001");
  quote = { price: 7 };
  expect(await render(<ApprovedSpend />)).toBe("4Total$6.750000000000000001");
  expect(nextApi.fetch).toHaveBeenCalledOnce();
});

it("marks a stablecoin subtotal as partial until the native quote arrives", async () => {
  quote = { loading: true };
  nextApi.fetch.mockResolvedValueOnce(
    page([spend(0, 1500000, "USDC"), spend(1, "10000000000", "DOT", "native")]),
  );
  expect(await render(<ApprovedSpend />)).toBe("2Total$1.5 (partial)");
  quote = { price: 7 };
  expect(await render(<ApprovedSpend />)).toBe("2Total$8.5");
  expect(nextApi.fetch).toHaveBeenCalledOnce();
});

it("does not silently drop unknown assets or treat non-native KSM as native", async () => {
  settings = { symbol: "KSM", decimals: 12 };
  nextApi.fetch.mockResolvedValueOnce(
    page([
      spend(1, 2000000, "USDT"),
      spend(2, "1000000000000", "KSM"),
      spend(3, 1, "OTHER"),
    ]),
  );
  expect(await render(<ApprovedSpend />)).toBe("3Total$2 (partial)");
});

it("shows unknown assets as unavailable even while the native quote loads", async () => {
  quote = { loading: true };
  nextApi.fetch.mockResolvedValueOnce(page([spend(0, 42, "OTHER")]));
  expect(await render(<ApprovedSpend />)).toBe("1TotalUnavailable");
  expect(container.querySelector("button")).toBeNull();
});
