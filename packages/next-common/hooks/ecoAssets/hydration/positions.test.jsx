// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import BigNumber from "bignumber.js";
import useHydrationTotalAssetsBalance from "./index";
import {
  calculate_liquidity_out,
  calculate_liquidity_lrna_out,
} from "@galacticcouncil/math-omnipool";

const state = vi.hoisted(() => ({}));
vi.mock("next-common/hooks/chain/useHydrationApi", () => ({
  useHydrationApiState: () => ({ api: state.api }),
}));
vi.mock("./context/hydrationSDKContext", () => ({
  useHydrationSDK: () => state.sdk,
  useHydrationApi: () => state.catalogApi,
}));
vi.mock("@galacticcouncil/sdk", async (importOriginal) => ({
  findNestedKey: vi.fn(),
  RouteNotFound: (await importOriginal()).RouteNotFound,
}));
vi.mock("@galacticcouncil/math-omnipool", () => ({
  calculate_liquidity_out: vi.fn((...args) => args[6]),
  calculate_liquidity_lrna_out: vi.fn(() => "1"),
}));
// Keep the other three terms of the profile net balance fixed at 20 + 3 - 13.
vi.mock("./common/useAccountBalance", () => ({
  default: () => ({ balances: [], isLoading: false }),
  useAccountAssetsMap: () => new Map(),
}));
vi.mock("./useAssetsTotal", async () => ({
  useWalletAssetsTotal: () => ({ balance: "20", isLoading: false }),
  ...(await import("./queryAssetPrice")),
}));
vi.mock("./useXykTotal", () => ({
  useWalletXykTotal: () => ({ balance: "3", isLoading: false }),
}));
vi.mock("./useBorrowsTotal", () => ({
  default: () => ({ balance: "13", isLoading: false }),
}));

const some = (value) => ({
  isSome: true,
  isNone: false,
  unwrap: () => value,
  toString: () => String(value),
});
const asset = (id) => ({
  id,
  symbol: id,
  name: id,
  decimals: 0,
  type: "Token",
});
const key = { args: ["pool"] };
function makeSdk() {
  return {
    client: {
      asset: {
        getOnChainAssets: vi.fn(async () => [
          asset("1"),
          asset("2"),
          asset("7"),
        ]),
      },
    },
    api: {
      router: {
        getBestSpotPrice: vi.fn(async (id) => ({
          amount: BigNumber(id),
          decimals: 0,
        })),
        getPools: vi.fn(async () => [
          {
            type: "Omnipool",
            tokens: ["2", "4", "5"].map((id) => ({
              id,
              balance: "200",
              shares: "100",
              hubReserves: "50",
            })),
          },
        ]),
      },
    },
  };
}
function makeApi({
  lp = ["11"],
  omni = ["21"],
  xyk = ["31", "32"],
  shares = "3",
} = {}) {
  const ids = { lp, omni, xyk };
  const entries = vi.fn(async (address, collection) =>
    ids[collection].map((id) => [{ args: [address, collection, id] }]),
  );
  const positions = vi.fn(async (keys) =>
    keys.map((id) =>
      some({
        amount: "100",
        shares: id === "11" ? "4" : "5",
        price: ["2", "1"],
        assetId: "2",
      }),
    ),
  );
  return {
    consts: {
      omnipool: { nftCollectionId: "lp" },
      omnipoolLiquidityMining: { nftCollectionId: "omni" },
      xykLiquidityMining: { nftCollectionId: "xyk" },
    },
    query: {
      uniques: { account: { entries } },
      omnipool: { positions: { multi: positions } },
      omnipoolLiquidityMining: {
        omniPositionId: {
          multi: vi.fn(async (keys) => keys.map(() => some("12"))),
        },
      },
      omnipoolWarehouseLM: { deposit: { key: (id) => `omni-${id}` } },
      xykWarehouseLM: { deposit: { key: (id) => `xyk-${id}` } },
    },
    rpc: {
      state: {
        queryStorageAt: vi.fn(async (keys) =>
          keys.map((k) =>
            some({
              ammPoolId: k.startsWith("xyk") ? "pool" : "2",
              shares,
              yieldFarmEntries: [],
            }),
          ),
        ),
      },
    },
    registry: { createType: vi.fn((_, value) => value) },
  };
}

let root;
let renders;
function Probe({ address }) {
  renders.push(useHydrationTotalAssetsBalance(address));
  return null;
}
const render = (address = "Alice") =>
  act(async () => root.render(<Probe address={address} />));
const latest = () => renders.at(-1);
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  state.api = makeApi();
  state.sdk = makeSdk();
  state.catalogApi = {
    query: {
      xyk: {
        shareToken: { entries: vi.fn(async () => [[key, "7"]]) },
        poolAssets: { entries: vi.fn(async () => [[key, some(["1", "2"])]]) },
      },
    },
  };
  root = createRoot(document.createElement("div"));
  renders = [];
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("reads each NFT collection once and shares quotes across LP and farms", async () => {
  await render();
  await render();
  const { query, rpc, registry } = state.api;
  const { client, api } = state.sdk;
  const counts = {
    entries: query.uniques.account.entries.mock.calls
      .map(([, id]) => id)
      .sort(),
    positions: query.omnipool.positions.multi.mock.calls.length,
    mapping:
      query.omnipoolLiquidityMining.omniPositionId.multi.mock.calls.length,
    deposits: rpc.state.queryStorageAt.mock.calls.length,
    catalog: client.asset.getOnChainAssets.mock.calls.length,
    pools: api.router.getPools.mock.calls.length,
    quotes: api.router.getBestSpotPrice.mock.calls.map(([id]) => id).sort(),
  };
  console.info("Hydration position reads", JSON.stringify(counts));
  expect(counts).toEqual({
    entries: ["lp", "omni", "xyk"],
    positions: 1,
    mapping: 1,
    deposits: 2,
    catalog: 1,
    pools: 1,
    quotes: ["1", "2", "7"],
  });
  expect(registry.createType.mock.calls.map(([type]) => type).sort()).toEqual([
    "OmnipoolLMDeposit",
    "XykLMDeposit",
    "XykLMDeposit",
  ]);
  // LP = 4*2+1, Omnipool farm = 5*2+1, XYK farms = (3+3)*7.
  expect(latest()).toEqual({ balance: "72", isLoading: false });
  expect(
    renders
      .slice(0, -1)
      .every((item) => item.isLoading || item.balance === "72"),
  ).toBe(true);
});

it("counts an Omnipool position identified by both paths only once", async () => {
  state.api = makeApi({ lp: ["11", "12"], xyk: [] });
  await render();
  expect(latest()).toEqual({ balance: "30", isLoading: false });
});

it("uses Omnipool withdrawal math with the scaled entry price and full position shares", async () => {
  const math = await vi.importActual("@galacticcouncil/math-omnipool");
  calculate_liquidity_out.mockImplementationOnce(math.calculate_liquidity_out);
  calculate_liquidity_lrna_out.mockImplementationOnce(
    math.calculate_liquidity_lrna_out,
  );
  state.api = makeApi({ omni: [], xyk: [] });
  state.api.query.omnipool.positions.multi.mockResolvedValue([
    some({
      assetId: "2",
      amount: "100000000000",
      shares: "4000000000",
      price: ["1", "4"],
    }),
  ]);
  state.sdk.client.asset.getOnChainAssets.mockResolvedValue([
    asset("1"),
    { ...asset("2"), decimals: 12 },
  ]);
  state.sdk.api.router.getPools.mockResolvedValue([
    {
      type: "Omnipool",
      tokens: [
        {
          id: "2",
          balance: "2000000000000",
          hubReserves: "500000000000",
          shares: "100000000000",
        },
      ],
    },
  ]);
  await render();
  expect(calculate_liquidity_out).toHaveBeenCalledWith(
    "2000000000000",
    "500000000000",
    "100000000000",
    "100000000000",
    "4000000000",
    "250000000000000000",
    "4000000000",
    "0",
  );
  expect(latest()).toEqual({ balance: "10.16", isLoading: false });
});

it("waits for share metadata, then revalues the same deposit ID after shares change", async () => {
  const late = Promise.withResolvers();
  state.sdk.client.asset.getOnChainAssets.mockReturnValue(late.promise);
  state.api = makeApi({ lp: [], omni: [], xyk: ["31"] });
  await render();
  expect(latest()).toEqual({ balance: "0", isLoading: true });
  await act(async () => late.resolve([asset("7")]));
  expect(latest()).toEqual({ balance: "31", isLoading: false });
  state.api = makeApi({ lp: [], omni: [], xyk: ["31"], shares: "8" });
  await render();
  expect(latest()).toEqual({ balance: "66", isLoading: false });
  expect(state.sdk.api.router.getPools).not.toHaveBeenCalled();
});

it("settles empty accounts without position, market or quote requests", async () => {
  state.api = makeApi({ lp: [], omni: [], xyk: [] });
  await render();
  expect(latest()).toEqual({ balance: "10", isLoading: false });
  expect(state.api.query.omnipool.positions.multi).not.toHaveBeenCalled();
  expect(state.sdk.api.router.getPools).not.toHaveBeenCalled();
  expect(state.sdk.api.router.getBestSpotPrice).not.toHaveBeenCalled();
});

it("ignores invalid shares and failed liquidity math without poisoning valid positions", async () => {
  state.api = makeApi({ shares: "Infinity" });
  calculate_liquidity_out.mockReturnValueOnce("-1");
  await render();
  expect(latest()).toEqual({ balance: "21", isLoading: false });
});

it.each([
  ["2", "LP"],
  ["1", "LRNA"],
  ["7", "XYK farm"],
])(
  "retries only quote %s for %s without reloading positions",
  async (missing) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { getBestSpotPrice, getPools } = state.sdk.api.router;
    let offline = true;
    getBestSpotPrice.mockImplementation(async (id) => {
      if (offline && id === missing) throw new Error("unavailable");
      return { amount: BigNumber(id), decimals: 0 };
    });
    await render();
    expect(latest()).toMatchObject({
      balance: null,
      isLoading: false,
      error: expect.stringMatching(/price/i),
      retry: expect.any(Function),
    });
    offline = false;
    await act(async () => latest().retry());
    expect(latest()).toEqual({ balance: "72", isLoading: false });
    expect(getBestSpotPrice).toHaveBeenCalledTimes(4);
    expect(getBestSpotPrice.mock.lastCall).toEqual([missing, "10"]);
    expect(getPools).toHaveBeenCalledTimes(1);
    expect(state.api.query.uniques.account.entries).toHaveBeenCalledTimes(3);
    expect(state.api.query.omnipool.positions.multi).toHaveBeenCalledTimes(1);
    expect(state.api.rpc.state.queryStorageAt).toHaveBeenCalledTimes(2);
    expect(
      renders.every(
        ({ balance, isLoading }) =>
          isLoading || balance === null || balance === "72",
      ),
    ).toBe(true);
  },
);

it.each([
  ["2", "52"],
  ["1", "52"],
  ["7", "30"],
])(
  "marks an unroutable position quote %s and excludes the whole affected position",
  async (missing, subtotal) => {
    const { RouteNotFound } = await vi.importActual("@galacticcouncil/sdk");
    state.sdk.api.router.getBestSpotPrice.mockImplementation(async (id) =>
      id === missing ? undefined : { amount: BigNumber(id), decimals: 0 },
    );
    state.sdk.api.router.getMostLiquidRoute = vi.fn(async (id, out) => {
      throw new RouteNotFound(id, out);
    });
    await render();
    expect(latest()).toMatchObject({
      balance: null,
      subtotal,
      unpriced: expect.arrayContaining([expect.stringContaining(missing)]),
      isLoading: false,
    });
    expect(latest().retry).toBeUndefined();
  },
);

it.each([
  [
    "NFT collection",
    ({ query }) =>
      query.uniques.account.entries.mockRejectedValueOnce(new Error("lp")),
  ],
  [
    "NFT key",
    ({ query }) =>
      query.uniques.account.entries.mockResolvedValueOnce([[{ args: [] }]]),
  ],
  [
    "farm mapping",
    ({ query }) =>
      query.omnipoolLiquidityMining.omniPositionId.multi.mockRejectedValueOnce(
        new Error("mapping"),
      ),
  ],
  [
    "missing mapping response",
    ({ query }) =>
      query.omnipoolLiquidityMining.omniPositionId.multi.mockResolvedValueOnce(
        [],
      ),
  ],
  [
    "LP position",
    ({ query }) =>
      query.omnipool.positions.multi.mockRejectedValueOnce(
        new Error("position"),
      ),
  ],
  [
    "LP decode",
    ({ query }) =>
      query.omnipool.positions.multi.mockResolvedValueOnce([
        some({}),
        { isNone: true },
      ]),
  ],
  [
    "missing LP option",
    ({ query }) =>
      query.omnipool.positions.multi.mockResolvedValueOnce([
        null,
        { isNone: true },
      ]),
  ],
  [
    "XYK deposits",
    ({ rpc }) =>
      rpc.state.queryStorageAt
        .mockResolvedValueOnce([{ isNone: true }])
        .mockRejectedValueOnce(new Error("xyk")),
  ],
  [
    "XYK decode",
    ({ registry }) =>
      registry.createType.mockImplementation((type, value) => {
        if (type === "XykLMDeposit") {
          registry.createType.mockImplementation((_, raw) => raw);
          throw new Error("decode");
        }
        return value;
      }),
  ],
  [
    "Omnipool reserves",
    () =>
      state.sdk.api.router.getPools.mockRejectedValueOnce(new Error("pools")),
  ],
])(
  "withholds net worth on %s failure and recovers on retry",
  async (_, fail) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fail(state.api);
    await render();
    expect(latest()).toMatchObject({
      balance: null,
      isLoading: false,
      error: expect.stringMatching(/position/i),
      retry: expect.any(Function),
    });
    await act(async () => latest().retry());
    expect(latest()).toEqual({ balance: "72", isLoading: false });
    expect(
      renders.every(
        ({ balance, isLoading }) =>
          isLoading || balance === null || balance === "72",
      ),
    ).toBe(true);
    expect(state.sdk.client.asset.getOnChainAssets).toHaveBeenCalledTimes(1);
  },
);

it.each(["read", "decode"])(
  "does not require unused Omnipool deposit %s for valuation",
  async (operation) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    if (operation === "read")
      state.api.rpc.state.queryStorageAt.mockRejectedValueOnce(
        new Error("omni"),
      );
    else
      state.api.registry.createType.mockImplementation((type, value) => {
        if (type === "OmnipoolLMDeposit") throw new Error("decode");
        return value;
      });
    await render();
    expect(latest()).toEqual({ balance: "72", isLoading: false });
  },
);

it("accepts explicit None mappings, positions and deposits as empty", async () => {
  const none = { isNone: true };
  state.api.query.omnipoolLiquidityMining.omniPositionId.multi.mockResolvedValue(
    [none],
  );
  state.api.query.omnipool.positions.multi.mockResolvedValue([none]);
  state.api.rpc.state.queryStorageAt.mockImplementation(async (keys) =>
    keys.map(() => none),
  );
  await render();
  expect(latest()).toEqual({ balance: "10", isLoading: false });
  expect(state.sdk.api.router.getPools).not.toHaveBeenCalled();
});

it.each(["address", "API"])(
  "discards a late failed position retry after an %s switch",
  async (source) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const late = Promise.withResolvers();
    state.api.query.omnipool.positions.multi
      .mockRejectedValueOnce(new Error("lp"))
      .mockReturnValueOnce(late.promise);
    await render();
    expect(latest().balance).toBeNull();
    await act(async () => latest().retry());
    expect(latest().isLoading).toBe(true);
    if (source === "API") state.api = makeApi();
    await render(source === "address" ? "Bob" : "Alice");
    expect(latest()).toEqual({ balance: "72", isLoading: false });
    await act(async () => late.reject(new Error("old position")));
    expect(latest()).toEqual({ balance: "72", isLoading: false });
  },
);

it("skips missing mappings, invalid prices and empty shares without quotes", async () => {
  state.api = makeApi({ shares: "0" });
  state.api.query.omnipoolLiquidityMining.omniPositionId.multi.mockResolvedValue(
    [{ isNone: true }],
  );
  state.api.query.omnipool.positions.multi.mockResolvedValue([
    some({ assetId: "2", amount: "1", shares: "1", price: ["1", "0"] }),
  ]);
  await render();
  expect(state.api.query.omnipool.positions.multi.mock.calls).toEqual([
    [["11"]],
  ]);
  expect(latest()).toEqual({ balance: "10", isLoading: false });
  expect(state.sdk.api.router.getBestSpotPrice).not.toHaveBeenCalled();
});

it("drops previous values during an address change and ignores late pool data", async () => {
  await render();
  const late = Promise.withResolvers();
  state.sdk.api.router.getPools.mockReturnValueOnce(late.promise);
  await render("Bob");
  expect(latest()).toEqual({ balance: "0", isLoading: true });
  state.api.query.uniques.account.entries.mockResolvedValue([]);
  await render("Carol");
  await act(async () => late.resolve([]));
  expect(latest()).toEqual({ balance: "10", isLoading: false });
  expect(state.sdk.api.router.getBestSpotPrice).toHaveBeenCalledTimes(3);
});

it("does not value a replacement SDK with metadata from a failed catalog refresh", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await render();
  state.sdk = makeSdk();
  state.sdk.client.asset.getOnChainAssets.mockRejectedValue(
    new Error("catalog"),
  );
  await render();
  expect(latest()).toMatchObject({
    balance: null,
    isLoading: false,
    error: expect.anything(),
    retry: expect.any(Function),
  });
  expect(state.sdk.api.router.getBestSpotPrice).not.toHaveBeenCalled();
});

it("ignores late NFT reads after switching both account and chain API", async () => {
  const late = Promise.withResolvers();
  const previous = state.api;
  previous.query.uniques.account.entries.mockReturnValue(late.promise);
  await render();
  expect(latest().isLoading).toBe(true);
  state.api = makeApi({ lp: [], omni: [], xyk: [] });
  await render("Bob");
  await act(async () => late.resolve([[{ args: ["Alice", "lp", "11"] }]]));
  expect(latest()).toEqual({ balance: "10", isLoading: false });
  expect(state.api.query.uniques.account.entries).toHaveBeenCalledTimes(3);
  expect(previous.query.omnipool.positions.multi).not.toHaveBeenCalled();
});

it("never displays previous prices during an SDK switch or after a late quote", async () => {
  await render();
  const late = Promise.withResolvers();
  state.sdk = makeSdk();
  state.sdk.api.router.getBestSpotPrice.mockReturnValue(late.promise);
  await render();
  expect(latest()).toEqual({ balance: "0", isLoading: true });
  state.sdk = makeSdk();
  await render();
  await act(async () => late.resolve({ amount: BigNumber(99), decimals: 0 }));
  expect(latest()).toEqual({ balance: "72", isLoading: false });
});
