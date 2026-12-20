// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useLiquidPools from "../assethubMigrationAssets/liquidPools/useLiquidPools";
import useDotUsdPools from "./useDotUsdPools";
import usePsmData from "./usePsmData";

let root, connection, psm, dotUsd, liquid;
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: () => connection.api,
  useAssetHubPapiConnection: () => connection,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ symbol: "DOT", decimals: 10 }),
}));
vi.mock("next-common/hooks/useAssetHubChain", () => ({
  useAssetHubChain: () => "polkadot-assethub",
}));
vi.mock(
  "../assethubMigrationAssets/liquidPools/utils",
  async (importOriginal) => ({
    ...(await importOriginal()),
    getLocationHash: async (client) => client.hash,
  }),
);

const dotUsdLocation = {
  parents: 0,
  interior: {
    type: "X2",
    value: [
      { type: "PalletInstance", value: 50 },
      { type: "GeneralIndex", value: 7873 },
    ],
  },
};
const foreign = { parents: 1, interior: { type: "X1" } };

function session(id) {
  const empty = { getEntries: async () => [] };
  const metadata = { symbol: new TextEncoder().encode("USD"), decimals: 6 };
  const account = { getValue: async () => null };
  const owner = { owner: "owner" };
  const query = {
    Psm: {
      Psm: {
        getEntries: vi.fn(async () => [
          { keyArgs: [dotUsdLocation], value: { max_debt: id } },
        ]),
      },
      ExternalAssets: empty,
      AssetCeilingWeight: empty,
      PsmDebt: empty,
      MintingFee: empty,
      RedemptionFee: empty,
      PsmAdmin: empty,
    },
    AssetConversion: {
      Pools: {
        getEntries: vi.fn(async () => [
          { keyArgs: [[foreign, dotUsdLocation]], value: id },
        ]),
      },
    },
    PoolAssets: {
      Asset: {
        getEntries: async () => [{ keyArgs: [id], value: owner }],
        getValue: async () => owner,
      },
    },
  };
  for (const [pallet, key] of [
    ["Assets", 7873],
    ["ForeignAssets", foreign],
  ]) {
    query[pallet] = {
      Account: account,
      Metadata: {
        getEntries: async () => [{ keyArgs: [key], value: metadata }],
        getValue: async () => metadata,
      },
    };
  }
  const constants = { AssetConversion: { LPFee: async () => 3000 } };
  return { api: { query, constants }, client: { hash: `hash-${id}` } };
}

function Probe() {
  psm = usePsmData();
  dotUsd = useDotUsdPools();
  liquid = useLiquidPools();
  return null;
}

async function render(next = { api: null, client: null }) {
  connection = next;
  await act(async () => root.render(<Probe />));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function expectLoading() {
  expect(psm.isLoading).toBe(true);
  expect(psm.data).toBeUndefined();
  expect(dotUsd).toEqual({ pools: [], isLoading: true });
  expect(liquid).toEqual({ data: null, loading: true, count: 0 });
}

function expectSession(id) {
  expect(psm.isLoading).toBe(false);
  expect(psm.data.maxDebt).toBe(String(id));
  expect(dotUsd.isLoading).toBe(false);
  expect(dotUsd.pools[0].otherToken.assetId).toBe(`hash-${id}`);
  expect(liquid.loading).toBe(false);
  expect(liquid.data[0].token1.assetId).toBe(`hash-${id}`);
  expect(liquid.count).toBe(1);
}

it("clears snapshots while connecting and uses the new session for both pool icons", async () => {
  await render();
  expectLoading();
  await render(session(1));
  expectSession(1);
  await render();
  expectLoading();
  await render(session(2));
  expectSession(2);
});

it("cancels old reads and ignores late results after a direct switch", async () => {
  const old = session(1);
  const pending = Promise.withResolvers();
  const { Psm, AssetConversion } = old.api.query;
  Psm.Psm.getEntries.mockReturnValue(pending.promise);
  AssetConversion.Pools.getEntries.mockReturnValue(pending.promise);
  await render(old);
  expect(Psm.Psm.getEntries).toHaveBeenCalledOnce();
  expect(AssetConversion.Pools.getEntries).toHaveBeenCalledTimes(2);
  await render(session(2));
  for (const query of [Psm.Psm, AssetConversion.Pools]) {
    for (const [{ signal }] of query.getEntries.mock.calls) {
      expect(signal.aborted).toBe(true);
    }
  }
  await act(async () => pending.resolve([]));
  expectSession(2);
});

it("keeps PSM data visible during refresh and ignores a stale failure", async () => {
  const first = session(1);
  await render(first);
  const pending = Promise.withResolvers();
  first.api.query.Psm.Psm.getEntries.mockReturnValueOnce(pending.promise);
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const { refresh } = psm;
  const request = refresh();
  expectSession(1);
  const second = session(2);
  await render(second);
  pending.reject(new Error("disconnected"));
  await act(() => request);
  expect(error).not.toHaveBeenCalled();
  expectSession(2);
  await act(refresh);
  expect(second.api.query.Psm.Psm.getEntries).toHaveBeenCalledTimes(2);
});
