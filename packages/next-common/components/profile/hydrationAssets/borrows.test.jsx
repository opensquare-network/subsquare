// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import BigNumber from "bignumber.js";
import { RouteNotFound } from "@galacticcouncil/sdk";
import useBorrowsTotal from "next-common/hooks/ecoAssets/hydration/useBorrowsTotal";
import ProfileHydrationAssets from "./index";

const state = vi.hoisted(() => ({}));
vi.mock(
  "next-common/hooks/ecoAssets/hydration/context/hydrationSDKContext",
  () => ({
    HydrationSDKProvider: ({ children }) => children,
    useHydrationSDK: () => state.sdk,
    useHydrationApi: () => state.api,
  }),
);
vi.mock(
  "next-common/hooks/ecoAssets/hydration/common/useAccountPosition",
  () => ({
    default: () => ({ data: null, isLoading: false }),
  }),
);
vi.mock("@galacticcouncil/sdk", async (importOriginal) => ({
  findNestedKey: vi.fn(),
  RouteNotFound: (await importOriginal()).RouteNotFound,
}));
vi.mock("./useSupportHydrationAssets", () => ({ default: () => true }));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => state.address,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/styled/containers/greyPanel", () => ({
  GreyPanel: "div",
}));
vi.mock("next-common/components/styled/containers/titleContainer", () => ({
  TitleContainer: "div",
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: "div",
}));
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: "div",
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/user", () => ({ AddressUser: () => null }));
vi.mock("next-common/components/loading", () => ({ default: () => "Loading" }));
vi.mock("next-common/components/noData", () => ({ default: () => "Empty" }));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => `$${value}`,
}));

const summary = (totalDebt) => ({ totalDebt });
let root, container, getSummary, current;
function Probe() {
  current = useBorrowsTotal(state.address);
  return null;
}
const render = (address = "A", element = <Probe />) =>
  act(async () => {
    state.address = address;
    root.render(element);
  });

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(console, "error").mockImplementation(() => {});
  container = document.createElement("div");
  root = createRoot(container);
  getSummary = vi.fn(async () => summary(BigNumber(300000000)));
  state.sdk = {
    api: { aave: { getSummary } },
    ctx: { pool: { syncRegistry: vi.fn() } },
    client: {
      asset: {
        getOnChainAssets: async () => [
          { id: "10", type: "Token", decimals: 0 },
        ],
      },
      balanceV2: { getTokenBalance: async () => ({ total: "104" }) },
    },
  };
  state.api = {
    query: {
      xyk: {
        shareToken: { entries: async () => [] },
        poolAssets: { entries: async () => [] },
      },
    },
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("keeps B's net balance when A finishes late", async () => {
  const late = Promise.withResolvers();
  getSummary.mockReturnValueOnce(late.promise);
  await render("A", <ProfileHydrationAssets />);
  await render("B", <ProfileHydrationAssets />);
  expect(container.textContent).toContain("$101");
  await act(async () => late.resolve(summary("2700000000")));
  expect(container.textContent).toContain("$101");
});

it("hides the previous debt until the next account settles", async () => {
  await render();
  const late = Promise.withResolvers();
  getSummary.mockReturnValueOnce(late.promise);
  await render("B");
  expect(current).toMatchObject({ isLoading: true, balance: null });
  await act(async () => late.resolve(summary(0)));
  expect(current).toMatchObject({ isLoading: false, balance: "0" });
});

it.each(["0", "300000000"])(
  "shows a labeled net subtotal for an unroutable balance with debt %s",
  async (debt) => {
    getSummary.mockResolvedValue(summary(debt));
    state.sdk.client.asset.getOnChainAssets = async () => [
      { id: "2", symbol: "DOT", type: "Token", decimals: 0 },
    ];
    state.sdk.api.router = {
      getBestSpotPrice: async () => undefined,
      getMostLiquidRoute: async (id, out) => {
        throw new RouteNotFound(id, out);
      },
    };
    await render("A", <ProfileHydrationAssets />);
    expect(container.textContent).toMatch(/unpriced.*DOT/i);
    expect(container.textContent).toContain(debt === "0" ? "$0" : "$-3");
    expect(container.querySelector('[title*="Subtotal"]')).toBeTruthy();
    expect(container.querySelector("button")).toBeNull();
  },
);

it("ignores a superseded A failure after A → B → A", async () => {
  const late = Promise.withResolvers();
  getSummary.mockReturnValueOnce(late.promise);
  await render();
  await render("B");
  await render();
  await act(async () => late.reject(new Error("stale")));
  expect(current).toMatchObject({ balance: "3", isLoading: false });
  expect(getSummary.mock.calls).toEqual([["A"], ["B"], ["A"]]);
});

it("invalidates a settled response on returning to A and switching SDKs", async () => {
  await render();
  const late = Promise.withResolvers();
  getSummary.mockReturnValue(late.promise);
  await render("B");
  await render();
  expect(current).toMatchObject({ balance: null, isLoading: true });
  state.sdk = {
    api: { aave: { getSummary: async () => summary("123456789123456789") } },
  };
  await render();
  await act(async () => late.resolve(summary(0)));
  expect(current.balance).toBe("1234567891.23456789");
});

it("waits for a replacement SDK even for the same address", async () => {
  await render();
  const late = Promise.withResolvers();
  state.sdk = { ...state.sdk };
  getSummary.mockReturnValueOnce(late.promise);
  await render();
  expect(current).toMatchObject({ balance: null, isLoading: true });
});

it.each([null, undefined, "", "NaN", "Infinity", "-1", "invalid"])(
  "does not report %s as a valid debt",
  async (value) => {
    getSummary.mockResolvedValue(summary(value));
    await render();
    expect(current).toMatchObject({
      isLoading: false,
      balance: null,
      error: expect.anything(),
      retry: expect.any(Function),
    });
  },
);

it("offers retry instead of gross or empty assets and accepts genuine zero debt", async () => {
  const next = Promise.withResolvers();
  getSummary
    .mockRejectedValueOnce(new Error("offline"))
    .mockReturnValueOnce(next.promise);
  await render("A", <ProfileHydrationAssets />);
  expect(container.textContent).not.toMatch(/\$|Empty|Loading/);
  const button = container.querySelector("button");
  expect(button.textContent).toMatch(/retry/i);
  await act(async () => button.click());
  expect(container.textContent).toContain("Loading");
  await act(async () => next.resolve(summary("0")));
  expect(container.textContent).toContain("$104");
  expect(getSummary).toHaveBeenCalledTimes(2);
});

it("isolates retries of the same address and SDK", async () => {
  const late = Promise.withResolvers();
  getSummary
    .mockRejectedValueOnce(new Error("offline"))
    .mockReturnValueOnce(late.promise);
  await render();
  const { retry } = current;
  await act(async () => retry());
  await act(async () => retry());
  await act(async () => late.resolve(summary(0)));
  expect(current).toMatchObject({ balance: "3", isLoading: false });
});

it.each(["catalog", "XYK"])(
  "keeps a 37 USDT wallet unavailable until %s recovers, without retrying debt",
  async (source) => {
    getSummary.mockResolvedValue(summary(0));
    const { asset, balanceV2 } = state.sdk.client;
    balanceV2.getTokenBalance = async () => ({ total: "37000000" });
    asset.getOnChainAssets = vi.fn(async () => [
      { id: "10", symbol: "USDT", type: "Token", decimals: 6 },
    ]);
    const shares = state.api.query.xyk.shareToken;
    shares.entries = vi.fn(async () => []);
    const read = source === "catalog" ? asset.getOnChainAssets : shares.entries;
    read.mockRejectedValueOnce(new Error("offline"));
    await render("A", <ProfileHydrationAssets />);
    expect.soft(container.textContent).not.toMatch(/\$|Empty|Loading|debt/i);
    expect(container.querySelector("[role=alert]")?.textContent).toMatch(
      source === "catalog" ? /asset catalog/i : /XYK/,
    );
    await act(async () => container.querySelector("button").click());
    expect(container.textContent).toContain("$37");
    expect(getSummary).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(2);
  },
);

it("shows the empty card for a genuine zero wallet", async () => {
  state.sdk.client.balanceV2.getTokenBalance = async () => ({ total: "0" });
  getSummary.mockResolvedValue(summary(0));
  await render("A", <ProfileHydrationAssets />);
  expect(container.textContent).toContain("Empty");
  expect(container.querySelector("button")).toBeNull();
});
