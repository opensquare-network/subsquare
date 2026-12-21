// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useChain } from "next-common/context/chain";
import { request } from "graphql-request";
import useTransfersHistory from "./useTransfersHistory";

vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("graphql-request", () => ({
  gql: (strings) => strings.join(""),
  request: vi.fn(),
}));

let root;
let current;
let calls;

function Probe({ address, page = 0, pageSize = 25 }) {
  current = useTransfersHistory(address, page, pageSize);
  return null;
}

async function show(props) {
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
  useChain.mockReturnValue("polkadot");
  request.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("loads transfers and attaches metadata without mutating the response", async () => {
  const sourceTransfer = {
    assetId: 1,
    assetHeight: 2,
    balance: "100",
    from: "from-a",
    to: "to-a",
  };
  request.mockImplementation(async (options) => {
    if (options.variables.address) {
      return {
        assetTransfers: { transfers: [sourceTransfer], total: 4 },
      };
    }
    return {
      asset: { metadata: { decimals: 10, symbol: "DOT" } },
    };
  });

  await show({ address: "addr-a" });
  await flush();

  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[0][0]).toMatchObject({
    url: "https://ahp-gh-api.statescan.io/graphql",
    variables: { limit: 25, offset: 0, address: "addr-a" },
    signal: expect.any(AbortSignal),
  });
  expect(request.mock.calls[1][0]).toMatchObject({
    url: "https://ahp-gh-api.statescan.io/graphql",
    variables: { id: 1, height: 2 },
    signal: expect.any(AbortSignal),
  });
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
  expect(current.total).toBe(4);
  expect(current.value).toEqual([
    { ...sourceTransfer, metadata: { decimals: 10, symbol: "DOT" } },
  ]);
  expect(sourceTransfer).not.toHaveProperty("metadata");
});

it("drops late transfers and metadata from the previous page", async () => {
  mockDeferredRequests();

  await show({ address: "addr-a", page: 0 });
  await show({ address: "addr-a", page: 1 });

  expect(current.loading).toBe(true);
  expect(current.value).toEqual([]);
  expect(calls[0].options.signal.aborted).toBe(true);

  // Resolve the new page, then its metadata request.
  calls[1].resolve({
    assetTransfers: {
      transfers: [{ assetId: 2, assetHeight: 1, balance: "20" }],
      total: 8,
    },
  });
  await flush();
  const metadataCall = calls.find((call) => call.options.variables.id === 2);
  expect(metadataCall).toBeTruthy();
  metadataCall.resolve({
    asset: { metadata: { decimals: 10, symbol: "DOT" } },
  });
  await flush();

  expect(current.value).toEqual([
    {
      assetId: 2,
      assetHeight: 1,
      balance: "20",
      metadata: { decimals: 10, symbol: "DOT" },
    },
  ]);
  expect(current.total).toBe(8);
  expect(current.loading).toBe(false);

  // The previous page resolves late and must be ignored.
  calls[0].resolve({
    assetTransfers: {
      transfers: [{ assetId: 1, assetHeight: 1, balance: "10" }],
      total: 99,
    },
  });
  await flush();
  expect(current.value[0].assetId).toBe(2);
  expect(current.total).toBe(8);
});

it("loads each historical asset version once and preserves transfer order", async () => {
  useChain.mockReturnValue("kusama");
  const transfers = [42, 9, 42].map((assetHeight, index) =>
    Object.freeze({ assetId: 0, assetHeight, balance: String(index) }),
  );
  request.mockImplementation(async ({ variables }) => {
    if (variables.address) return { assetTransfers: { transfers, total: 32 } };
    return { asset: { metadata: { symbol: `at-${variables.height}` } } };
  });
  await show({ address: "a", page: 2, pageSize: 10 });
  expect(request.mock.calls.map(([options]) => options.variables)).toEqual([
    { address: "a", limit: 10, offset: 20 },
    { id: 0, height: 42 },
    { id: 0, height: 9 },
  ]);
  for (const [options] of request.mock.calls) {
    expect(options.url).toBe("https://statemine-gh-api.statescan.io/graphql");
  }
  expect(current.value).toEqual(
    transfers.map((row) => ({
      ...row,
      metadata: { symbol: `at-${row.assetHeight}` },
    })),
  );
  expect(current.total).toBe(32);
});

it("preserves transfers without a matching historical asset", async () => {
  const row = { assetId: 5, assetHeight: 9 };
  request
    .mockResolvedValueOnce({ assetTransfers: { transfers: [row], total: 1 } })
    .mockResolvedValueOnce({ asset: null });
  await show({ address: "a" });
  expect(current.value).toStrictEqual([{ ...row, metadata: undefined }]);
  expect(current.error).toBeNull();
});

it("drops a late response from the previous address", async () => {
  mockDeferredRequests();

  await show({ address: "addr-a" });
  await show({ address: "addr-b" });

  expect(current.loading).toBe(true);
  expect(calls[0].options.signal.aborted).toBe(true);

  calls[1].resolve({
    assetTransfers: {
      transfers: [{ assetId: 3, assetHeight: 1, balance: "30" }],
      total: 1,
    },
  });
  await flush();
  const metadataCall = calls.find((call) => call.options.variables.id === 3);
  metadataCall.resolve({
    asset: { metadata: { decimals: 10, symbol: "DOT" } },
  });
  await flush();
  expect(current.value[0].assetId).toBe(3);

  calls[0].resolve({
    assetTransfers: {
      transfers: [{ assetId: 1, assetHeight: 1, balance: "10" }],
      total: 5,
    },
  });
  await flush();
  expect(current.value[0].assetId).toBe(3);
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

it("aborts the first page and ignores its late metadata after returning to it", async () => {
  mockDeferredRequests();
  await show({ address: "a" });
  calls[0].resolve({
    assetTransfers: { transfers: [{ assetId: 7, assetHeight: 10 }], total: 1 },
  });
  await flush();
  expect(calls[1].options.signal).toBe(calls[0].options.signal);
  await show({ address: "a", page: 1 });
  await show({ address: "a" });
  expect(calls[1].options.signal.aborted).toBe(true);
  expect(calls[2].options.signal.aborted).toBe(true);
  expect(current.loading).toBe(true);
  calls[3].resolve({ assetTransfers: { transfers: [], total: 0 } });
  await flush();
  calls[1].resolve({ asset: { metadata: { symbol: "old" } } });
  calls[2].resolve({
    assetTransfers: { transfers: [{ assetId: 1, assetHeight: 1 }], total: 9 },
  });
  await flush();
  expect(calls).toHaveLength(4);
  expect(current).toEqual({ value: [], loading: false, total: 0, error: null });
});

it("recovers from a metadata error on a new network and cancels on unmount", async () => {
  mockDeferredRequests();
  await show({ address: "a" });
  calls[0].resolve({
    assetTransfers: { transfers: [{ assetId: 7, assetHeight: 10 }], total: 1 },
  });
  await flush();
  const error = new Error("unavailable");
  calls[1].reject(error);
  await flush();
  expect(current).toEqual({ value: [], loading: false, total: 0, error });
  useChain.mockReturnValue("westend");
  await show({ address: "a" });
  expect(current.error).toBeNull();
  calls[2].resolve({ assetTransfers: { transfers: [], total: 2 } });
  await flush();
  expect(current.total).toBe(2);
  await show({ address: "a", pageSize: 50 });
  act(() => root.render(null));
  expect(calls[3].options.signal.aborted).toBe(true);
  calls[3].resolve({
    assetTransfers: { transfers: [{ assetId: 7, assetHeight: 10 }], total: 9 },
  });
  await flush();
  expect(calls).toHaveLength(4);
});

it("handles unsupported chains and missing addresses without requesting", async () => {
  useChain.mockReturnValue("unknown-chain");
  await show({ address: "addr-a" });
  await flush();
  expect(request).not.toHaveBeenCalled();
  expect(current.loading).toBe(false);
  expect(current.error?.message).toBe("Chain unknown-chain is not supported.");

  useChain.mockReturnValue("polkadot");
  request.mockClear();
  await show({ address: null });
  await flush();
  expect(request).not.toHaveBeenCalled();
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
  expect(current.value).toEqual([]);
});
