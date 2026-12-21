// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import BigNumber from "bignumber.js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as utils from "./utils";
import useLiquidPools from "./useLiquidPools";

let root, renders, api, client, chain, settings;
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapiConnection: () => ({ api, client }),
}));
vi.mock("next-common/hooks/useAssetHubChain", () => ({
  useAssetHubChain: () => chain,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => settings,
}));

const native = { parents: 1, interior: { type: "Here" } };
const foreign = { parents: 2, interior: { type: "X1", value: [42n] } };
function asset(id) {
  return {
    parents: 0,
    interior: {
      type: "X2",
      value: [
        { type: "PalletInstance", value: 50 },
        { type: "GeneralIndex", value: BigInt(id) },
      ],
    },
  };
}
const usdc = asset(1337);
const other = asset(7);

function entry(key, value) {
  return { keyArgs: [key], value };
}

function entries(...rows) {
  return { getEntries: vi.fn(async () => rows) };
}

function metadata(key, symbol, decimals) {
  return entry(key, { symbol: new TextEncoder().encode(symbol), decimals });
}

function account(balance) {
  return {
    getValue: vi.fn(async () => ({ status: { type: "Liquid" }, balance })),
  };
}

function poolApi() {
  return {
    query: {
      AssetConversion: {
        Pools: entries(
          entry([foreign, native], { lp_token: 1 }),
          entry([usdc, native], 0),
          entry([other, foreign], { lpToken: 2 }),
        ),
      },
      PoolAssets: {
        Asset: entries(
          entry(0, { owner: "quote", supply: 12345678901234567890n }),
          entry(1, { owner: "cross" }),
          entry(2, { owner: "unpriced" }),
        ),
      },
      Assets: {
        Metadata: entries(metadata(1337, "USDC", 6), metadata(7, "A", 2)),
        Account: account(8000000n),
      },
      ForeignAssets: {
        Metadata: entries(metadata(foreign, "B", 3)),
        Account: account(1234n),
      },
      System: {
        Account: {
          getValue: vi.fn(async (owner) => ({
            data: {
              free: owner === "quote" ? 20000000050n : 10000000050n,
              frozen: 50n,
            },
          })),
        },
      },
    },
    constants: { AssetConversion: { LPFee: vi.fn(async () => 3000) } },
  };
}

function Probe() {
  renders.push(useLiquidPools());
  return null;
}

async function render() {
  renders = [];
  await act(async () => root.render(<Probe />));
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = poolApi();
  client = {};
  chain = "polkadot-assethub";
  settings = { symbol: "DOT", decimals: 10 };
  vi.spyOn(utils, "getLocationHash").mockResolvedValue("0x42");
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("prices direct and native pairs in USDC and preserves raw Swap inputs", async () => {
  const { data, count, loading } = await render();
  expect(loading).toBe(false);
  expect(count).toBe(3);
  expect(data).toMatchObject([
    {
      poolAssetId: 0,
      owner: "quote",
      supply: "12345678901234567890",
      token1: { key: "asset:1337", assetId: 1337, location: usdc, decimals: 6 },
      token2: { key: "native", symbol: "DOT", location: native, decimals: 10 },
      reserve1: "8",
      reserve2: "2",
      lpFee: 3000,
      tvl: "16",
      tvlSymbol: "USDC",
    },
    {
      poolAssetId: 1,
      supply: "0",
      token1: {
        type: "foreign",
        key: `foreign:${utils.stringifyLocation(foreign)}`,
        assetId: "0x42",
        symbol: "B",
        location: foreign,
      },
      reserve1: "1.234",
      tvl: "8",
    },
    { poolAssetId: 2, tvl: null },
  ]);
  expect(data[1].reserves.every(BigNumber.isBigNumber)).toBe(true);
  expect(data[1].reserves.map(String)).toEqual(["1234", "10000000000"]);
  expect(utils.getLocationHash).toHaveBeenCalledWith(client, foreign);
  const [{ signal }] = api.constants.AssetConversion.LPFee.mock.calls[0];
  expect(signal.aborted).toBe(false);
  expect(api.query.ForeignAssets.Account.getValue).toHaveBeenCalledWith(
    foreign,
    "cross",
    { signal },
  );
});

it("uses native units outside Polkadot even when asset 1337 exists", async () => {
  chain = "kusama-assethub";
  settings = { symbol: "KSM", decimals: 12 };
  const { data } = await render();
  expect(data.map(({ tvl }) => tvl)).toEqual(["0.04", "0.02", null]);
  expect(data[0].tvlSymbol).toBe("KSM");
});

it("skips missing owners, malformed pairs and unnamed tokens before reading reserves", async () => {
  api.query.AssetConversion.Pools = entries(
    entry([native, other], 99),
    entry([native], 0),
    entry([native, asset(99)], 1),
  );
  expect(await render()).toEqual({ data: [], count: 0, loading: false });
  expect(api.query.System.Account.getValue).not.toHaveBeenCalled();
});

it("keeps foreign pairs when the location hash is unavailable", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  utils.getLocationHash.mockRejectedValue(new Error("no codec"));
  const { data } = await render();
  expect(data[1].token1.symbol).toBe("B");
  expect(data[1].token1.assetId).toBeUndefined();
});

it("keeps local pools when optional foreign metadata fails", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  api.query.ForeignAssets.Metadata.getEntries.mockRejectedValue(
    new Error("offline"),
  );
  const { data } = await render();
  expect(data.map((pool) => pool.poolAssetId)).toEqual([0]);
});

it("computes TVL once per pool and preserves the order of ties and missing values", async () => {
  const computeTvl = vi.spyOn(utils, "computePoolTvl");
  api.query.AssetConversion.Pools = entries(
    entry([other, foreign], 2),
    entry([native, other], 1),
    entry([other, usdc], 0),
    entry([foreign, usdc], 3),
  );
  api.query.PoolAssets.Asset = entries(
    ...[0, 1, 2, 3].map((id) => entry(id, { owner: `pool-${id}` })),
  );
  const { data } = await render();
  expect(data.map(({ poolAssetId }) => poolAssetId)).toEqual([0, 3, 2, 1]);
  expect(data.map(({ tvl }) => tvl)).toEqual(["16", "16", null, null]);
  expect(computeTvl).toHaveBeenCalledTimes(4);
});

it("keeps a late foreign icon when another location fails to encode", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  api.query.ForeignAssets.Metadata = entries(
    metadata({ parents: 3 }, "C", 6),
    metadata(foreign, "B", 3),
  );
  const pending = Promise.withResolvers();
  utils.getLocationHash
    .mockRejectedValueOnce(new Error("invalid location"))
    .mockReturnValueOnce(pending.promise);
  await render();
  await act(async () => pending.resolve("0x42"));
  expect(renders.at(-1).data[1].token1.assetId).toBe("0x42");
});

it("keeps the same data across renders with unchanged read inputs", async () => {
  const first = await render();
  settings = { ...settings };
  expect((await render()).data).toBe(first.data);
  expect(api.query.AssetConversion.Pools.getEntries).toHaveBeenCalledOnce();
});

it("reports each failed read once and keeps a stable empty array for Swap", async () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = new Error("offline");
  api.query.System.Account.getValue.mockRejectedValue(failure);
  const first = await render();
  expect(first).toEqual({ data: [], count: 0, loading: false, failed: true });
  expect((await render()).data).toBe(first.data);
  expect(report).toHaveBeenCalledOnce();
  expect(report).toHaveBeenCalledWith(
    "Failed to fetch liquidity pools",
    failure,
  );

  client = {};
  await render();
  expect(report).toHaveBeenCalledTimes(2);
});

it("suppresses a reserve error after unmount", async () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  const pending = Promise.withResolvers();
  const read = api.query.System.Account.getValue;
  read.mockReturnValueOnce(pending.promise);
  await render();
  const [, { signal }] = read.mock.calls[0];
  act(() => root.render(null));
  expect(signal.aborted).toBe(true);
  await act(async () => pending.reject(new Error("disconnected")));
  expect(report).not.toHaveBeenCalled();
});

it("does not begin reserve reads after unmount during icon lookup", async () => {
  const pending = Promise.withResolvers();
  utils.getLocationHash.mockReturnValueOnce(pending.promise);
  await render();
  act(() => root.render(null));
  await act(async () => pending.resolve("0x42"));
  expect(api.query.System.Account.getValue).not.toHaveBeenCalled();
});
