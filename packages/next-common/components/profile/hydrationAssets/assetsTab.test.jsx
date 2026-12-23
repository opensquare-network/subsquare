// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import BigNumber from "bignumber.js";
import { RouteNotFound } from "@galacticcouncil/sdk";
import ProfileHydrationAssetsTab from "./assetsTab";
import useAssetsTotal from "next-common/hooks/ecoAssets/hydration/useAssetsTotal";

const state = vi.hoisted(() => ({ table: vi.fn(), summary: vi.fn() }));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => state.address,
}));
vi.mock("next-common/hooks/ecoAssets/hydration", () => ({ default: vi.fn() }));
vi.mock(
  "next-common/hooks/ecoAssets/hydration/context/hydrationSDKContext",
  () => ({
    HydrationSDKProvider: ({ children }) => children,
    useHydrationSDK: () => state.sdk,
    useHydrationApi: () => state.api,
  }),
);
vi.mock("@galacticcouncil/sdk", async (importOriginal) => ({
  findNestedKey: vi.fn(),
  RouteNotFound: (await importOriginal()).RouteNotFound,
}));
vi.mock("next-common/utils", () => ({}));
vi.mock("next-common/components/icons/assetIcon", () => ({
  default: () => null,
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/loading", () => ({ default: () => null }));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ children, isLoading }) => (isLoading ? null : children),
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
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
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => {
    state.summary(value);
    return value;
  },
}));
vi.mock(
  "next-common/components/assethubMigrationAssets/dynamicAssetsTable",
  () => ({
    default: (props) => {
      state.table(props);
      return null;
    },
  }),
);

function asset(id, type = "Token", decimals = 2) {
  return { id, type, symbol: `T${id}`, name: `Asset ${id}`, decimals };
}

const balance = { total: "200", transferable: "125" };
function makeSdk(
  assets = [asset("0"), asset("2"), asset("3", "Erc20"), asset("4", "Bond")],
) {
  return {
    client: {
      asset: { getOnChainAssets: vi.fn(async () => assets) },
      balanceV2: {
        getSystemBalance: vi.fn(async () => balance),
        getTokenBalance: vi.fn(async () => balance),
        getErc20Balance: vi.fn(async () => balance),
      },
    },
    ctx: { pool: { syncRegistry: vi.fn(async () => {}) } },
    api: {
      router: {
        getBestSpotPrice: vi.fn(async () => ({
          amount: BigNumber(15),
          decimals: 1,
        })),
      },
    },
  };
}

let root;
let container;
const table = () => state.table.mock.lastCall[0];
const summary = () => state.summary.mock.lastCall[0];
const render = () =>
  act(async () => root.render(<ProfileHydrationAssetsTab />));

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  container = document.createElement("div");
  root = createRoot(container);
  state.address = "Alice";
  state.sdk = makeSdk();
  state.api = {
    query: {
      xyk: {
        shareToken: { entries: vi.fn(async () => []) },
        poolAssets: { entries: vi.fn(async () => []) },
      },
    },
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shares one catalog, wallet read, registry sync and quote per displayed asset", async () => {
  await render();
  await render();
  const { client, ctx, api } = state.sdk;
  const counts = {
    catalog: client.asset.getOnChainAssets.mock.calls.length,
    shares: state.api.query.xyk.shareToken.entries.mock.calls.length,
    pools: state.api.query.xyk.poolAssets.entries.mock.calls.length,
    system: client.balanceV2.getSystemBalance.mock.calls.length,
    tokens: client.balanceV2.getTokenBalance.mock.calls.length,
    erc20: client.balanceV2.getErc20Balance.mock.calls.length,
    registry: ctx.pool.syncRegistry.mock.calls.length,
    quotes: api.router.getBestSpotPrice.mock.calls.map(([id]) => id).sort(),
  };
  console.info("Hydration tab reads", JSON.stringify(counts));
  expect(counts).toEqual({
    catalog: 1,
    shares: 1,
    pools: 1,
    system: 1,
    tokens: 2,
    erc20: 1,
    registry: 1,
    quotes: ["0", "2", "3"],
  });
  expect(summary()).toBe("9");
  expect(table().assets.map((a) => a.assetId)).toEqual(["0", "2", "3"]);
  expect(container.querySelector("a").href).toContain("account=Alice");
});

it("keeps bonds in the broad wallet total and values zero decimals", async () => {
  state.sdk = makeSdk([asset("0"), asset("4", "Bond", 0)]);
  function Probe() {
    return useAssetsTotal(state.address).balance;
  }
  await act(async () => root.render(<Probe />));
  expect(container.textContent).toBe("303");
});

it("reads an overlapping share token once and excludes zero balances", async () => {
  const key = { args: ["pool"] };
  state.api.query.xyk.shareToken.entries.mockResolvedValue([[key, "2"]]);
  state.api.query.xyk.poolAssets.entries.mockResolvedValue([
    [key, { unwrap: () => ["0", "3"] }],
  ]);
  state.sdk.client.balanceV2.getSystemBalance.mockResolvedValue({ total: "0" });
  await render();
  expect(state.sdk.client.balanceV2.getTokenBalance.mock.calls).toEqual([
    ["Alice", "2"],
    ["Alice", "4"],
  ]);
  expect(state.sdk.api.router.getBestSpotPrice.mock.calls).toEqual([
    ["2", "10"],
    ["3", "10"],
  ]);
  expect(summary()).toBe("6");
});

it("waits for initial quotes before showing the ranked wallet rows", async () => {
  const quote = Promise.withResolvers();
  state.sdk.api.router.getBestSpotPrice.mockReturnValue(quote.promise);
  await render();
  expect(table()).toMatchObject({ loading: true, assets: [] });
  expect(state.summary).not.toHaveBeenCalled();
  await act(async () => quote.resolve({ amount: BigNumber(15), decimals: 1 }));
  expect(table().loading).toBe(false);
  expect(table().assets).toHaveLength(3);
  expect(summary()).toBe("9");
});

it("keeps raw balances through a registry failure and retries only pricing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const sync = state.sdk.ctx.pool.syncRegistry;
  const pending = Promise.withResolvers();
  sync
    .mockRejectedValueOnce(new Error("registry"))
    .mockReturnValueOnce(pending.promise);
  await render();
  expect(table().loading).toBe(false);
  expect(table().assets).toHaveLength(3);
  expect(table().assets[0]).toMatchObject({ balance: "200", fiatValue: null });
  expect(state.sdk.api.router.getBestSpotPrice).not.toHaveBeenCalled();
  expect(state.summary).not.toHaveBeenCalled();
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /registry/i,
  );
  await act(async () => container.querySelector("button").click());
  expect(table()).toMatchObject({ loading: false });
  expect(table().assets).toHaveLength(3);
  expect(state.summary).not.toHaveBeenCalled();
  await act(async () => pending.resolve());
  expect(summary()).toBe("9");
  expect(sync).toHaveBeenCalledTimes(2);
  expect(state.sdk.api.router.getBestSpotPrice).toHaveBeenCalledTimes(3);
  expect(state.sdk.client.asset.getOnChainAssets).toHaveBeenCalledTimes(1);
  expect(state.sdk.client.balanceV2.getTokenBalance).toHaveBeenCalledTimes(2);
});

it("keeps priced and unpriced rows visible while retrying a missing balance", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  state.sdk = makeSdk([
    asset("0", "Token", 0),
    asset("5"),
    asset("3"),
    asset("4", "Erc20"),
    asset("2"),
  ]);
  const pending = Promise.withResolvers();
  const { getErc20Balance, getTokenBalance, getSystemBalance } =
    state.sdk.client.balanceV2;
  getErc20Balance
    .mockRejectedValueOnce(new Error("read"))
    .mockReturnValueOnce(pending.promise);
  state.sdk.api.router.getBestSpotPrice.mockImplementation(async (id) => {
    if (id === "5") throw new Error("quote");
    if (id === "3") return null;
    return { amount: BigNumber(15), decimals: 1 };
  });
  await render();
  expect(
    table().assets.map(({ assetId, fiatValue, transferableFiatValue }) => [
      assetId,
      fiatValue,
      transferableFiatValue,
    ]),
  ).toEqual([
    ["0", "300", "187.5"],
    ["2", "3", "1.875"],
    ["3", null, null],
    ["5", null, null],
  ]);
  expect(state.summary).not.toHaveBeenCalled();
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /balance/i,
  );
  await act(async () => container.querySelector("button").click());
  expect(table().loading).toBe(false);
  expect(table().assets.map(({ assetId }) => assetId)).toEqual([
    "0",
    "2",
    "3",
    "5",
  ]);
  expect(state.summary).not.toHaveBeenCalled();
  await act(async () => pending.resolve(balance));
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /price/i,
  );
  expect(state.summary).not.toHaveBeenCalled();
  const quote = state.sdk.api.router.getBestSpotPrice;
  quote.mockResolvedValue({ amount: BigNumber(15), decimals: 1 });
  await act(async () => container.querySelector("button").click());
  expect(
    quote.mock.calls
      .slice(5)
      .map(([id]) => id)
      .sort(),
  ).toEqual(["3", "5"]);
  expect(summary()).toBe("312");
  expect(container.querySelector("[role=alert]")).toBeNull();
  expect(getErc20Balance).toHaveBeenCalledTimes(2);
  expect(getTokenBalance).toHaveBeenCalledTimes(3);
  expect(getSystemBalance).toHaveBeenCalledTimes(1);
});

it("keeps successful rows when the balance retry finishes before quotes", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const quote = Promise.withResolvers();
  state.sdk.api.router.getBestSpotPrice.mockReturnValue(quote.promise);
  state.sdk.client.balanceV2.getErc20Balance.mockRejectedValueOnce(
    new Error("read"),
  );
  await render();
  expect(table().assets).toHaveLength(2);
  await act(async () => container.querySelector("button").click());
  expect(table().assets.map((asset) => asset.assetId)).toEqual(["0", "2", "3"]);
  expect(state.summary).not.toHaveBeenCalled();
  await act(async () => quote.resolve({ amount: BigNumber(15), decimals: 1 }));
  expect(summary()).toBe("9");
  expect(state.sdk.api.router.getBestSpotPrice).toHaveBeenCalledTimes(3);
});

it("keeps unroutable assets in the table and retries only a transient failure", async () => {
  const { router } = state.sdk.api;
  const price = { amount: BigNumber(15), decimals: 1 };
  router.getBestSpotPrice.mockImplementation(async (id) =>
    id === "0" ? price : undefined,
  );
  router.getMostLiquidRoute = vi.fn(async (id, out) => {
    if (id === "2") throw new RouteNotFound(id, out);
    throw new Error("offline");
  });
  await render();
  expect(state.summary).not.toHaveBeenCalled();
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /price/i,
  );
  expect(table().assets).toHaveLength(3);
  const late = Promise.withResolvers();
  router.getBestSpotPrice.mockReturnValueOnce(late.promise);
  await act(async () => container.querySelector("button").click());
  expect(table().assets).toHaveLength(3);
  expect(state.summary).not.toHaveBeenCalled();
  await act(async () => late.resolve(price));
  expect(summary()).toBe("6");
  expect(container.querySelector("[title*=Subtotal]")).toBeTruthy();
  expect(container.textContent).toMatch(/unpriced.*T2/i);
  expect(container.querySelector("button")).toBeNull();
  expect(table().assets.at(-1)).toMatchObject({
    assetId: "2",
    fiatValue: null,
    unpriced: true,
  });
  expect(router.getBestSpotPrice.mock.calls.slice(3)).toEqual([["3", "10"]]);
  expect(state.sdk.ctx.pool.syncRegistry).toHaveBeenCalledTimes(1);
});

it("does not show an empty table or zero when all balance reads fail", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  state.sdk = usdtSdk("0");
  state.sdk.client.balanceV2.getTokenBalance.mockRejectedValueOnce(
    new Error("offline"),
  );
  await render();
  expect(state.summary).not.toHaveBeenCalled();
  expect(state.table.mock.calls.every(([props]) => props.loading)).toBe(true);
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /balance/i,
  );
  await act(async () => container.querySelector("button").click());
  expect(summary()).toBe("0");
  expect(table()).toMatchObject({ loading: false, assets: [] });
});

it("excludes failed bonds from the Token and ERC20 tab", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  state.sdk = makeSdk([asset("0"), asset("4", "Bond")]);
  state.sdk.client.balanceV2.getTokenBalance.mockRejectedValue(
    new Error("bond"),
  );
  await render();
  expect(summary()).toBe("3");
  expect(container.querySelector("[role=alert]")).toBeNull();
});

it("totals all rows before showing the top ten without rounding base units", async () => {
  state.sdk = makeSdk([
    asset("0", "Token", 18),
    ...Array.from({ length: 11 }, (_, i) => asset(String(20 + i))),
  ]);
  state.sdk.client.balanceV2.getSystemBalance.mockResolvedValue({
    total: "4000000000000000001",
    transferable: "0",
  });
  await render();
  expect(summary()).toBe("39.0000000000000000015");
  expect(table().assets).toHaveLength(10);
  expect(table().assets[0]).toMatchObject({
    assetId: "0",
    fiatValue: "6.0000000000000000015",
    transferableFiatValue: null,
  });
});

it("clears stale rows while switching addresses and ignores late balances", async () => {
  await render();
  const late = Promise.withResolvers();
  state.sdk.client.balanceV2.getSystemBalance.mockReturnValueOnce(late.promise);
  state.address = "Bob";
  await render();
  expect(table()).toMatchObject({ loading: true, assets: [] });
  state.address = "Carol";
  state.sdk.client.balanceV2.getSystemBalance.mockResolvedValue({
    total: "600",
  });
  await render();
  await act(async () => late.resolve({ total: "999" }));
  expect(summary()).toBe("15");
  expect(table().assets[0].balance).toBe("600");
});

it("does not read the old catalog with a replacement SDK or publish late prices", async () => {
  const late = Promise.withResolvers();
  state.sdk.api.router.getBestSpotPrice.mockReturnValue(late.promise);
  await render();
  state.sdk = makeSdk([asset("0"), asset("9")]);
  await render();
  await act(async () => late.resolve({ amount: BigNumber(100), decimals: 0 }));
  expect(state.sdk.client.balanceV2.getTokenBalance.mock.calls).toEqual([
    ["Alice", "9"],
  ]);
  expect(table().assets.map((a) => a.assetId)).toEqual(["0", "9"]);
  expect(summary()).toBe("6");
});

function usdtSdk(total = "37000000") {
  const sdk = makeSdk([{ ...asset("10", "Token", 6), symbol: "USDT" }]);
  sdk.client.balanceV2.getTokenBalance.mockResolvedValue({ total });
  return sdk;
}

it.each(["catalog", "shareToken", "poolAssets"])(
  "retries a failed %s read without presenting an empty table or a zero summary",
  async (source) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.sdk = usdtSdk();
    const catalog = state.sdk.client.asset.getOnChainAssets;
    const read =
      source === "catalog" ? catalog : state.api.query.xyk[source].entries;
    read.mockRejectedValueOnce(new Error("offline"));
    await render();
    expect.soft(state.summary).not.toHaveBeenCalled();
    expect
      .soft(state.table.mock.calls.every(([props]) => props.loading))
      .toBe(true);
    expect(container.querySelector("[role=alert]")?.textContent).toMatch(
      source === "catalog" ? /asset catalog/i : /XYK/i,
    );
    expect(state.sdk.client.balanceV2.getTokenBalance).not.toHaveBeenCalled();
    await act(async () => container.querySelector("button").click());
    expect(summary()).toBe("37");
    expect(table().assets).toMatchObject([{ symbol: "USDT", fiatValue: "37" }]);
    expect(read).toHaveBeenCalledTimes(2);
    expect(catalog).toHaveBeenCalledTimes(source === "catalog" ? 2 : 1);
  },
);

it("shows a genuine zero balance after successful metadata reads", async () => {
  state.sdk = usdtSdk("0");
  await render();
  expect(summary()).toBe("0");
  expect(table()).toMatchObject({ loading: false, assets: [] });
  expect(container.querySelector("button")).toBeNull();
  expect(state.sdk.ctx.pool.syncRegistry).not.toHaveBeenCalled();
});

it("values a USDT-only wallet without the registry or spot prices", async () => {
  state.sdk = usdtSdk();
  await render();
  expect(summary()).toBe("37");
  expect(state.sdk.ctx.pool.syncRegistry).not.toHaveBeenCalled();
  expect(state.sdk.api.router.getBestSpotPrice).not.toHaveBeenCalled();
});

it("includes newly recovered balances in one registry retry and keeps the USDT value", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  state.sdk = makeSdk([asset("0"), asset("10"), asset("3", "Erc20")]);
  state.sdk.client.balanceV2.getErc20Balance.mockRejectedValueOnce(
    new Error("balance"),
  );
  const sync = state.sdk.ctx.pool.syncRegistry;
  sync.mockRejectedValueOnce(new Error("registry"));
  await render();
  expect(container.textContent).toMatch(/balances/i);
  await act(async () => container.querySelector("button").click());
  expect(container.textContent).toMatch(/registry/i);
  expect(table().assets.map((item) => item.fiatValue)).toEqual([
    "2",
    null,
    null,
  ]);
  await act(async () => container.querySelector("button").click());
  expect(summary()).toBe("8");
  expect(sync).toHaveBeenCalledTimes(2);
  expect(state.sdk.api.router.getBestSpotPrice.mock.calls).toEqual([
    ["0", "10"],
    ["3", "10"],
  ]);
});

it("keeps earlier quotes when synchronization for a recovered row fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  state.sdk.client.balanceV2.getErc20Balance.mockRejectedValueOnce(
    new Error("balance"),
  );
  const sync = state.sdk.ctx.pool.syncRegistry;
  sync.mockResolvedValueOnce().mockRejectedValueOnce(new Error("registry"));
  await render();
  await act(async () => container.querySelector("button").click());
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /registry/i,
  );
  expect(table().assets.map((item) => item.fiatValue)).toEqual([
    "3",
    "3",
    null,
  ]);
  expect(state.summary).not.toHaveBeenCalled();
  await act(async () => container.querySelector("button").click());
  expect(summary()).toBe("9");
  expect(
    state.sdk.api.router.getBestSpotPrice.mock.calls.map(([id]) => id),
  ).toEqual(["0", "2", "3"]);
});

it("ignores a late catalog failure and a superseded XYK retry after switching sources", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const oldCatalog = Promise.withResolvers();
  state.sdk.client.asset.getOnChainAssets.mockReturnValue(oldCatalog.promise);
  await render();
  state.sdk = usdtSdk();
  const late = Promise.withResolvers();
  state.api.query.xyk.shareToken.entries
    .mockRejectedValueOnce(new Error("XYK"))
    .mockReturnValueOnce(late.promise);
  await render();
  await act(async () => oldCatalog.reject(new Error("old catalog")));
  expect(container.textContent).toMatch(/XYK/);
  await act(async () => container.querySelector("button").click());
  expect(table().loading).toBe(true);
  expect(state.summary).not.toHaveBeenCalled();
  state.api = { ...state.api };
  await render();
  expect(summary()).toBe("37");
  await act(async () => late.reject(new Error("stale XYK")));
  expect(container.querySelector("[role=alert]")).toBeNull();
  expect(summary()).toBe("37");
});
