// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useChainSettings } from "next-common/context/chain";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { request } from "graphql-request";
import useForeignAssetTransfers from "./useForeignAssetTransfers";

vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: vi.fn(),
}));
vi.mock("graphql-request", () => ({
  gql: (strings) => strings.join(""),
  request: vi.fn(),
}));

const CHAIN_SETTINGS = {
  supportForeignAssets: true,
  graphqlApiSubDomain: "ahp-gh",
  assethubMigration: { graphqlApiSubDomain: "ahp-migrated" },
};

let root;
let current;
let renders;
let calls;

function Probe({ address, page = 0, pageSize = 25 }) {
  current = useForeignAssetTransfers(address, page, pageSize);
  renders.push(current);
  return null;
}

async function show(props) {
  renders = [];
  await act(async () => root.render(<Probe {...props} />));
}

async function flush() {
  await act(async () => {});
}

function deferred() {
  return Promise.withResolvers();
}

function mockDeferredRequests() {
  calls = [];
  request.mockImplementation((options) => {
    const entry = deferred();
    calls.push({ options, ...entry });
    return entry.promise;
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  calls = [];
  useChainSettings.mockReturnValue(CHAIN_SETTINGS);
  isAssetHubMigrated.mockReturnValue(false);
  request.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("loads foreign asset transfers and attaches metadata without mutating the response", async () => {
  const sourceTransfer = {
    assetId: "1",
    balance: "100",
    from: "from-a",
    to: "to-a",
  };
  request.mockImplementation(async (options) => {
    if (options.variables.address) {
      return {
        foreignAssetTransfers: { transfers: [sourceTransfer], total: 2 },
      };
    }
    return {
      foreignAsset: {
        location: { interior: "Here" },
        metadata: {
          decimals: 6,
          deposit: "1",
          isFrozen: false,
          name: "Tether",
          symbol: "USDT",
        },
      },
    };
  });

  await show({ address: "addr-a" });
  await flush();

  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[0][0]).toMatchObject({
    url: "https://ahp-gh.statescan.io/graphql",
    variables: { limit: 25, offset: 0, address: "addr-a" },
    signal: expect.any(AbortSignal),
  });
  expect(request.mock.calls[1][0]).toMatchObject({
    url: "https://ahp-gh.statescan.io/graphql",
    variables: { assetId: "1" },
  });
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
  expect(current.total).toBe(2);
  expect(current.value).toEqual([
    {
      ...sourceTransfer,
      metadata: {
        location: { interior: "Here" },
        decimals: 6,
        deposit: "1",
        isFrozen: false,
        name: "Tether",
        symbol: "USDT",
      },
    },
  ]);
  expect(sourceTransfer).not.toHaveProperty("metadata");
});

it("drops late responses from the previous address and page", async () => {
  mockDeferredRequests();

  await show({ address: "addr-a", page: 0 });
  await show({ address: "addr-b", page: 0 });

  expect(current.loading).toBe(true);
  expect(current.value).toEqual([]);
  expect(calls[0].options.signal.aborted).toBe(true);

  calls[1].resolve({
    foreignAssetTransfers: {
      transfers: [{ assetId: "2", balance: "20" }],
      total: 1,
    },
  });
  await flush();
  const metadataCall = calls.find(
    (call) => call.options.variables.assetId === "2",
  );
  metadataCall.resolve({
    foreignAsset: { location: null, metadata: { symbol: "USDC" } },
  });
  await flush();
  expect(current.value[0].assetId).toBe("2");
  expect(current.value[0].metadata.symbol).toBe("USDC");

  calls[0].resolve({
    foreignAssetTransfers: {
      transfers: [{ assetId: "1", balance: "10" }],
      total: 9,
    },
  });
  await flush();
  expect(current.value[0].assetId).toBe("2");
  expect(current.total).toBe(1);
});

it("reports request errors", async () => {
  request.mockRejectedValue(new Error("gateway down"));

  await show({ address: "addr-a" });
  await flush();

  expect(current.loading).toBe(false);
  expect(current.value).toEqual([]);
  expect(current.total).toBe(0);
  expect(current.error?.message).toBe("gateway down");
});

it("uses the migrated endpoint and fetches each foreign location only once per page", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  const transfers = ["01", "1", "01"].map((assetId, index) =>
    Object.freeze({ assetId, balance: String(index) }),
  );
  request.mockImplementation(async ({ variables }) => {
    if (variables.address)
      return { foreignAssetTransfers: { transfers, total: 11 } };
    return {
      foreignAsset: {
        location: { id: variables.assetId },
        metadata: { decimals: 0 },
      },
    };
  });
  await show({ address: "a", page: 1, pageSize: 5 });
  expect(request.mock.calls.map(([options]) => options.variables)).toEqual([
    { address: "a", limit: 5, offset: 5 },
    { assetId: "01" },
    { assetId: "1" },
  ]);
  for (const [options] of request.mock.calls) {
    expect(options.url).toBe("https://ahp-migrated.statescan.io/graphql");
  }
  expect(current.value).toEqual(
    transfers.map((row) => ({
      ...row,
      metadata: { location: { id: row.assetId }, decimals: 0 },
    })),
  );
  expect(current.total).toBe(11);
});

it("does not fetch metadata for an empty page", async () => {
  request.mockResolvedValueOnce({
    foreignAssetTransfers: { transfers: [], total: 7 },
  });
  await show({ address: "a", page: 2 });
  expect(request).toHaveBeenCalledOnce();
  expect(current).toEqual({ value: [], total: 7, loading: false, error: null });
});

it("does not request when foreign assets are disabled or the address is missing", async () => {
  useChainSettings.mockReturnValue({
    ...CHAIN_SETTINGS,
    supportForeignAssets: false,
  });
  await show({ address: "addr-a" });
  await flush();
  expect(request).not.toHaveBeenCalled();
  expect(current.loading).toBe(false);
  expect(current.value).toEqual([]);

  useChainSettings.mockReturnValue(CHAIN_SETTINGS);
  await show({ address: null });
  await flush();
  expect(request).not.toHaveBeenCalled();
  expect(current.loading).toBe(false);
  expect(current.value).toEqual([]);
});

it("hides results on the first render when support changes without a URL change", async () => {
  request.mockResolvedValue({
    foreignAssetTransfers: { transfers: [], total: 8 },
  });
  await show({ address: "a" });
  expect(current.total).toBe(8);
  useChainSettings.mockReturnValue({
    ...CHAIN_SETTINGS,
    supportForeignAssets: false,
  });
  await show({ address: "a" });
  expect(renders[0].total).toBe(0);
  expect(current).toEqual({ value: [], total: 0, error: null, loading: false });
  expect(request).toHaveBeenCalledOnce();
  useChainSettings.mockReturnValue(CHAIN_SETTINGS);
  await show({ address: "a" });
  expect(renders[0].loading).toBe(true);
  expect(current.total).toBe(8);
  expect(request).toHaveBeenCalledTimes(2);
});

it("aborts in-flight metadata on migration and ignores its late failure", async () => {
  mockDeferredRequests();
  await show({ address: "a" });
  calls[0].resolve({
    foreignAssetTransfers: { transfers: [{ assetId: "a" }], total: 1 },
  });
  await flush();
  expect(calls[1].options.signal).toBe(calls[0].options.signal);
  isAssetHubMigrated.mockReturnValue(true);
  await show({ address: "a" });
  expect(calls[1].options.signal.aborted).toBe(true);
  calls[2].resolve({ foreignAssetTransfers: { transfers: [], total: 3 } });
  await flush();
  calls[1].reject(new Error("old metadata"));
  await flush();
  expect(current).toEqual({ value: [], total: 3, loading: false, error: null });
});
