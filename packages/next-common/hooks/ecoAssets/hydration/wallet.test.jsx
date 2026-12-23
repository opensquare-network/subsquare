// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import BigNumber from "bignumber.js";
import useNetBalance from "./index";
import useAssetsTotal from "./useAssetsTotal";
import usePositionsTotal from "./usePositionsTotal";
import useXykTotal from "./useXykTotal";
import useHydrationAssetsList from "./useHydrationAssetsList";

const state = vi.hoisted(() => ({}));
vi.mock("./context/hydrationSDKContext", () => ({
  useHydrationSDK: () => state.sdk,
  useHydrationApi: () => state.api,
}));
vi.mock("@galacticcouncil/sdk", async (importOriginal) => ({
  findNestedKey: vi.fn(),
  RouteNotFound: (await importOriginal()).RouteNotFound,
}));
vi.mock("@galacticcouncil/math-omnipool", () => ({
  calculate_liquidity_out: (...args) => args[6],
  calculate_liquidity_lrna_out: () => "1",
}));
vi.mock("./common/useAccountPosition", () => ({
  default: () => ({ data: state.positions, isLoading: false }),
}));

function makeSdk() {
  const assets = [
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "11",
    "12",
  ].map((id) => ({
    id,
    symbol: id,
    name: id,
    decimals: 0,
    type: id === "3" ? "Erc20" : id === "4" ? "Bond" : "Token",
  }));
  const read = async () => ({ total: "4", transferable: "1" });
  return {
    client: {
      asset: { getOnChainAssets: vi.fn(async () => assets) },
      balanceV2: {
        getSystemBalance: vi.fn(read),
        getTokenBalance: vi.fn(read),
        getErc20Balance: vi.fn(read),
      },
    },
    ctx: { pool: { syncRegistry: vi.fn() } },
    api: {
      aave: { getSummary: vi.fn(async () => ({ totalDebt: "300000000" })) },
      router: {
        getBestSpotPrice: vi.fn(async () => ({
          amount: BigNumber(2),
          decimals: 0,
        })),
        getPools: vi.fn(async () => [
          {
            type: "Omnipool",
            tokens: [
              { id: "2", balance: "50", shares: "100", hubReserves: "200" },
            ],
          },
        ]),
      },
    },
  };
}

let root, renders;
function Probe({ address, useBalance }) {
  renders.push(useBalance(address));
  return null;
}
const render = (address = "A", useBalance = useNetBalance) =>
  act(async () => {
    root.render(<Probe address={address} useBalance={useBalance} />);
  });
const latest = () => renders.at(-1);
function reads() {
  const { asset, balanceV2 } = state.sdk.client;
  const calls = Object.values(balanceV2).flatMap((method) => method.mock.calls);
  return {
    catalog: asset.getOnChainAssets.mock.calls.length,
    shares: state.api.query.xyk.shareToken.entries.mock.calls.length,
    pools: state.api.query.xyk.poolAssets.entries.mock.calls.length,
    balances: calls.length,
    unique: new Set(calls.map(([address, id = "0"]) => `${address}/${id}`))
      .size,
  };
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  renders = [];
  root = createRoot(document.createElement("div"));
  state.sdk = makeSdk();
  const overlap = { args: ["existing"] };
  const synthetic = { args: ["synthetic"] };
  const pair = { unwrap: () => ["1", "2"] };
  state.api = {
    query: {
      xyk: {
        shareToken: {
          entries: vi.fn(async () => [
            [overlap, "3"],
            [synthetic, "13"],
          ]),
        },
        poolAssets: {
          entries: vi.fn(async () => [
            [overlap, pair],
            [synthetic, pair],
          ]),
        },
      },
    },
  };
  state.positions = {
    liquidityPositions: [
      { assetId: "2", price: ["1", "1"], shares: "2", amount: "50" },
    ],
    xykDeposits: [{ ammPoolId: "existing", shares: "5" }],
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("reads the catalog and each balance once across all net worth terms", async () => {
  await render();
  await render();
  console.info("Hydration full wallet reads", JSON.stringify(reads()));
  expect(reads()).toEqual({
    catalog: 1,
    shares: 1,
    pools: 1,
    balances: 13,
    unique: 13,
  });
  expect(state.sdk.client.balanceV2.getErc20Balance.mock.calls).toEqual([
    ["A", "3"],
  ]);
  expect(state.sdk.api.aave.getSummary).toHaveBeenCalledTimes(1);
});

// ID 3 is both on-chain ERC20 and a farm share. Its wallet entry uses the
// on-chain type. Only synthetic ID 13 adds transferable XYK to the wallet sum.
it.each([
  ["wallet including bond and both shares", useAssetsTotal, "104"],
  ["transferable XYK only", useXykTotal, "2"],
  ["LP (6) plus farm (10)", usePositionsTotal, "16"],
  ["tab without bond or synthetic share", useHydrationAssetsList, "88"],
  ["net of debt (104 + 2 + 16 - 3)", useNetBalance, "119"],
])("preserves zero-decimal %s", async (_, useBalance, expected) => {
  await render("A", useBalance);
  expect(latest()).toMatchObject({ balance: expected, isLoading: false });
  if (useBalance === useHydrationAssetsList) {
    expect(latest().assets.map((item) => item.assetId)).toContain("3");
  }
  if (useBalance === usePositionsTotal) expect(reads().balances).toBe(0);
});

it("withholds net worth and retries only the balances still missing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { getErc20Balance, getSystemBalance } = state.sdk.client.balanceV2;
  getSystemBalance.mockRejectedValueOnce(new Error("native"));
  getErc20Balance
    .mockRejectedValueOnce(new Error("ERC20"))
    .mockResolvedValueOnce({ total: "NaN" });
  await render();
  for (const count of [13, 15]) {
    expect(latest()).toMatchObject({
      balance: null,
      isLoading: false,
      error: expect.stringMatching(/balance/i),
      retry: expect.any(Function),
    });
    expect(reads().balances).toBe(count);
    await act(async () => latest().retry());
  }
  expect(latest()).toEqual({ balance: "119", isLoading: false });
  expect(
    renders.every(
      ({ balance, isLoading }) =>
        isLoading || balance === null || balance === "119",
    ),
  ).toBe(true);
  expect(reads()).toEqual({
    catalog: 1,
    shares: 1,
    pools: 1,
    balances: 16,
    unique: 13,
  });
  expect(getSystemBalance).toHaveBeenCalledTimes(2);
  expect(getErc20Balance).toHaveBeenCalledTimes(3);
  expect(state.sdk.api.aave.getSummary).toHaveBeenCalledTimes(1);
});

it.each([undefined, null, "NaN", Infinity, "-1"])(
  "rejects total %s but accepts a zero balance on retry",
  async (total) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.sdk.client.balanceV2.getTokenBalance
      .mockResolvedValueOnce({ total })
      .mockResolvedValue({ total: 0 });
    await render("A", useAssetsTotal);
    expect(latest()).toMatchObject({
      balance: null,
      isLoading: false,
      retry: expect.any(Function),
    });
    expect(latest().assets.map(({ assetId }) => assetId)).toEqual(["0", "3"]);
    await act(async () => latest().retry());
    expect(latest()).toMatchObject({ balance: "16", isLoading: false });
    expect(reads().balances).toBe(14);
  },
);

it.each(["address", "SDK"])(
  "drops late retry failures after switching %s",
  async (source) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const late = Promise.withResolvers();
    state.sdk.client.balanceV2.getErc20Balance
      .mockRejectedValueOnce(new Error("ERC20"))
      .mockReturnValueOnce(late.promise);
    await render();
    expect(latest().balance).toBeNull();
    await act(async () => latest().retry());
    expect(latest().isLoading).toBe(true);
    if (source === "SDK") state.sdk = makeSdk();
    await render(source === "address" ? "B" : "A");
    expect(latest()).toEqual({ balance: "119", isLoading: false });
    await act(async () => late.reject(new Error("old account")));
    expect(latest()).toEqual({ balance: "119", isLoading: false });
  },
);

it("reuses the catalog between addresses and drops late balances", async () => {
  const late = Promise.withResolvers();
  state.sdk.client.balanceV2.getSystemBalance.mockReturnValueOnce(late.promise);
  await render();
  expect(latest().isLoading).toBe(true);
  await render("B");
  await act(async () => late.resolve({ total: "70" }));
  expect(latest()).toEqual({ balance: "119", isLoading: false });
  expect(reads()).toMatchObject({ catalog: 1, balances: 26, unique: 26 });
});

it("waits for all quote consumers before offering a shared retry", async () => {
  const late = Promise.withResolvers();
  const price = { amount: BigNumber(2), decimals: 0 };
  const { getBestSpotPrice } = state.sdk.api.router;
  getBestSpotPrice.mockImplementation(async (id) => {
    if (id === "2") return undefined;
    if (id === "0") return late.promise;
    return price;
  });
  await render();
  expect(latest().isLoading).toBe(true);
  expect(latest().retry).toBeUndefined();
  await act(async () => late.resolve(price));
  expect(latest().balance).toBeNull();
  getBestSpotPrice.mockResolvedValue(price);
  await act(async () => latest().retry());
  expect(latest()).toEqual({ balance: "119", isLoading: false });
  expect(getBestSpotPrice.mock.calls.slice(13)).toEqual([["2", "10"]]);
});

it("bounds concurrent wallet, LP and XYK quotes and retries only missing IDs", async () => {
  const { getBestSpotPrice, getPools } = state.sdk.api.router;
  let active = 0,
    peak = 0;
  const missing = new Set(["2", "13"]);
  getBestSpotPrice.mockImplementation(async (id) => {
    peak = Math.max(++active, peak);
    await new Promise((resolve) => setTimeout(resolve, 1));
    active--;
    return missing.has(id) ? undefined : { amount: BigNumber(2), decimals: 0 };
  });
  state.sdk.api.router.getMostLiquidRoute = vi.fn(async () => [{}]);
  await render();
  const settle = async () => {
    await act(async () => {
      await vi.waitFor(() => expect(active).toBe(0));
    });
  };
  await settle();
  expect(latest()).toMatchObject({
    balance: null,
    error: expect.stringMatching(/price/i),
    retry: expect.any(Function),
  });
  expect(peak).toBeLessThanOrEqual(4);
  expect(getBestSpotPrice).toHaveBeenCalledTimes(13);
  const initial = reads();
  missing.delete("2");
  await act(async () => latest().retry());
  await settle();
  expect(latest().balance).toBeNull();
  expect(
    getBestSpotPrice.mock.calls
      .slice(13)
      .map(([id]) => id)
      .sort(),
  ).toEqual(["13", "2"]);
  missing.clear();
  await act(async () => latest().retry());
  await settle();
  expect(latest()).toEqual({ balance: "119", isLoading: false });
  expect(getBestSpotPrice).toHaveBeenCalledTimes(16);
  expect(getBestSpotPrice.mock.lastCall).toEqual(["13", "10"]);
  expect(reads()).toEqual(initial);
  expect(state.sdk.api.aave.getSummary).toHaveBeenCalledTimes(1);
  expect(state.sdk.ctx.pool.syncRegistry).toHaveBeenCalledTimes(1);
  expect(getPools).toHaveBeenCalledTimes(1);
});

it.each(["address", "SDK"])(
  "drops a late quote retry when switching %s",
  async (source) => {
    const late = Promise.withResolvers();
    const price = state.sdk.api.router.getBestSpotPrice;
    price.mockResolvedValueOnce(undefined);
    await render();
    expect(latest().balance).toBeNull();
    price.mockReturnValueOnce(late.promise);
    await act(async () => latest().retry());
    expect(latest().isLoading).toBe(true);
    if (source === "SDK") state.sdk = makeSdk();
    await render(source === "address" ? "B" : "A");
    expect(latest()).toEqual({ balance: "119", isLoading: false });
    await act(async () => late.resolve(undefined));
    expect(latest()).toEqual({ balance: "119", isLoading: false });
  },
);

it("waits for a new SDK's catalog without using the old share metadata", async () => {
  await render();
  const late = Promise.withResolvers();
  state.sdk = makeSdk();
  state.sdk.client.asset.getOnChainAssets.mockReturnValue(late.promise);
  await render();
  expect(latest().isLoading).toBe(true);
  expect(reads().balances).toBe(0);
  await act(async () =>
    late.resolve([{ id: "0", type: "Token", decimals: 0 }]),
  );
  expect(latest()).toEqual({ balance: "5", isLoading: false });
  expect(reads()).toMatchObject({ catalog: 1, balances: 1 });
});

it("withholds net worth until registry sync succeeds without reloading holdings or debt", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const sync = state.sdk.ctx.pool.syncRegistry;
  sync
    .mockRejectedValueOnce(new Error("offline"))
    .mockRejectedValueOnce(new Error("still offline"));
  await render();
  const initial = reads();
  for (const count of [1, 2]) {
    expect(latest()).toMatchObject({
      balance: null,
      isLoading: false,
      error: expect.stringMatching(/registry/i),
      retry: expect.any(Function),
    });
    expect(sync).toHaveBeenCalledTimes(count);
    await act(async () => latest().retry());
  }
  expect(latest()).toEqual({ balance: "119", isLoading: false });
  expect(
    renders.every(
      ({ balance, isLoading }) =>
        isLoading || balance === null || balance === "119",
    ),
  ).toBe(true);
  expect(sync).toHaveBeenCalledTimes(3);
  expect(reads()).toEqual(initial);
  expect(state.sdk.api.aave.getSummary).toHaveBeenCalledTimes(1);
  expect(state.sdk.api.router.getPools).toHaveBeenCalledTimes(1);
});

it.each(["address", "SDK"])(
  "drops a late registry retry after switching %s",
  async (source) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const late = Promise.withResolvers();
    state.sdk.ctx.pool.syncRegistry
      .mockRejectedValueOnce(new Error("registry"))
      .mockReturnValueOnce(late.promise);
    await render();
    expect(latest().balance).toBeNull();
    await act(async () => latest().retry());
    expect(latest().isLoading).toBe(true);
    if (source === "SDK") state.sdk = makeSdk();
    await render(source === "address" ? "B" : "A");
    expect(latest()).toEqual({ balance: "119", isLoading: false });
    await act(async () => late.reject(new Error("stale")));
    expect(latest()).toEqual({ balance: "119", isLoading: false });
  },
);
