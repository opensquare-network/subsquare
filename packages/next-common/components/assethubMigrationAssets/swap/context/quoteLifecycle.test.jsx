// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import RateRefreshCountdown from "../components/rateRefreshCountdown";
import { SwapQuoteProvider, useSwapQuote } from "./quote";

vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: () => papi,
}));
vi.mock("./swap", () => ({ useSwap: () => swap }));
vi.mock("next-common/components/popupWithSigner/context/feeAsset", () => ({
  useFeeAssetConfig: () => ({}),
}));
vi.mock("next-common/hooks/useGasFeeEstimate", () => ({
  default: () => fee,
}));
vi.mock("next-common/components/_CountDown", () => ({ default: () => null }));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("../utils", () => ({
  getPayBalance: ({ estimatedFee }) => ({ maxAmount: 10000n, estimatedFee }),
  isFeeAssetToken: () => false,
}));

const native = { key: "native", location: { parents: 1 }, decimals: 2 };
const asset = { key: "asset:1", location: { parents: 0 }, decimals: 4 };
const forward = { tokenIn: native, tokenOut: asset };
const reverse = { tokenIn: asset, tokenOut: native };
let papi, swap, root, container, renders, fee;

function connection(read) {
  return {
    apis: { AssetConversionApi: { get_reserves: read } },
    constants: { AssetConversion: { LPFee: vi.fn().mockResolvedValue(3) } },
  };
}

function Probe() {
  const value = useSwapQuote();
  renders.push(value);
  const { quote } = value;
  return (
    <RateRefreshCountdown
      hasRate={quote.unitRate !== null}
      isRefreshing={quote.isRefreshing}
      refreshError={quote.error}
      refreshVersion={quote.refreshVersion}
    />
  );
}

beforeEach(() => {
  fee = { gasFee: 1n, isGasFeeLoading: false };
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  renders = [];
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function show(api, pools = forward, amountIn = 1000n, overrides = {}) {
  papi = api;
  swap = {
    api: {},
    address: "alice",
    balances: {},
    slippageBps: 50,
    swapPath: [],
    pools,
    amountIn,
    ...overrides,
  };
  renders.length = 0;
  await act(async () =>
    root.render(
      <SwapQuoteProvider>
        <Probe />
      </SwapQuoteProvider>,
    ),
  );
  return renders[0];
}

const current = () => renders.at(-1);

it.each([{ address: "bob" }, { api: {} }, { swapPath: [] }])(
  "only retains a pending max fee for the same signer, API and route %#",
  async (change) => {
    const api = connection(vi.fn().mockResolvedValue([10000n, 20000n]));
    await show(api);
    const source = swap;
    fee = { gasFee: null, isGasFeeLoading: true };
    await show(api, forward, 1000n, { ...source, amountIn: 1200n });
    expect(current().payBalance.estimatedFee).toBe(1n);
    const initial = await show(api, forward, 1000n, { ...source, ...change });
    expect(initial.payBalance.estimatedFee).toBeNull();
    expect(current().submitDisabledReason).toMatch(/Estimating/);
  },
);

it("recalculates locally, retains the rate during refresh and blocks submission until recovery", async () => {
  vi.useFakeTimers();
  const pending = Promise.withResolvers();
  const read = vi
    .fn()
    .mockResolvedValueOnce([10000n, 20000n])
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce([10000n, 30000n]);
  const api = connection(read);
  expect((await show(api)).quote.isInitialLoading).toBe(true);
  expect(current()).toMatchObject({
    quote: { unitRate: 200n, quote: 1813n, refreshVersion: 1 },
    minimumReceived: 1803n,
    submitDisabledReason: null,
  });
  await show(api, forward, 0n);
  expect(current().quote).toMatchObject({ unitRate: 200n, quote: null });
  await show(api);
  expect(read).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTime(30000));
  expect(current().quote).toMatchObject({
    quote: 1813n,
    isRefreshing: true,
    loading: true,
  });
  expect(current().submitDisabledReason).toMatch(/Fetching/);
  const error = new Error("offline");
  await act(async () => pending.reject(error));
  expect(current().quote).toMatchObject({
    error,
    isStale: true,
    quote: 1813n,
    refreshVersion: 1,
  });
  expect(current().submitDisabledReason).toMatch(/Unable to refresh/);
  await act(async () => vi.advanceTimersByTime(30000));
  expect(read).toHaveBeenCalledTimes(2);
  await act(async () => container.querySelector("button").click());
  expect(read).toHaveBeenCalledTimes(3);
  expect(current().quote).toMatchObject({
    unitRate: 300n,
    refreshVersion: 2,
    isStale: false,
    error: null,
  });
  expect(current().submitDisabledReason).toBeNull();
  expect(container.querySelector("button").ariaLabel).toContain("30s");
  await act(async () => vi.advanceTimersByTime(29000));
  expect(read).toHaveBeenCalledTimes(3);
  await act(async () => vi.advanceTimersByTime(1000));
  expect(read).toHaveBeenCalledTimes(4);
});

it("blocks submission even when a failed refresh provides no error object", async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce([10000n, 20000n])
    .mockRejectedValueOnce(undefined);
  await show(connection(read));
  await act(async () => current().quote.refresh());
  expect(current().quote).toMatchObject({ quote: 1813n, isStale: true });
  expect(current().submitDisabledReason).toMatch(/Unable to refresh/);
});

it("drops the quote when the pool disappears and keeps the fee", async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce([10000n, 20000n])
    .mockResolvedValueOnce(undefined);
  await show(connection(read));
  await act(async () => current().quote.refresh());
  expect(current().quote).toMatchObject({
    quote: null,
    lpFee: 3,
    unitRate: null,
    error: null,
  });
  expect(current().submitDisabledReason).toMatch(/No quote/);
});

it("hides the previous node's quote on the very first render, even for identical tokens", async () => {
  const first = connection(vi.fn().mockResolvedValue([10000n, 20000n]));
  await show(first);
  const pending = Promise.withResolvers();
  const next = connection(vi.fn().mockReturnValue(pending.promise));
  const initial = await show(next);
  expect(initial.quote).toMatchObject({
    quote: null,
    unitRate: null,
    isInitialLoading: true,
  });
  expect(initial.submitDisabledReason).toMatch(/Fetching/);
  const error = new Error("new node offline");
  await act(async () => pending.reject(error));
  expect(current().quote).toMatchObject({ error, quote: null, isStale: false });
  expect((await show(null)).quote).toMatchObject({
    error: null,
    loading: false,
    quote: null,
  });
});

it("isolates each visit to the pair and ignores late results in both directions", async () => {
  const old = Promise.withResolvers();
  const reversed = Promise.withResolvers();
  const latest = Promise.withResolvers();
  const read = vi
    .fn()
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(reversed.promise)
    .mockReturnValueOnce(latest.promise);
  const api = connection(read);
  await show(api);
  await show(api, reverse);
  await show(api);
  expect(read.mock.calls[1].slice(0, 2)).toEqual([
    asset.location,
    native.location,
  ]);
  await act(async () => latest.resolve([10000n, 30000n]));
  await act(async () => {
    old.resolve([10000n, 10000n]);
    reversed.reject(new Error("late"));
  });
  expect(current().quote).toMatchObject({
    unitRate: 300n,
    error: null,
    refreshVersion: 1,
  });
  const flipped = await show(api, reverse);
  expect(flipped.quote).toMatchObject({
    quote: null,
    unitRate: null,
    isInitialLoading: true,
  });
});

it("aborts both PAPI reads when the pair becomes incomplete or unmounts", async () => {
  const read = vi.fn().mockReturnValue(new Promise(() => {}));
  const api = connection(read);
  await show(api);
  await show(api, { tokenIn: native, tokenOut: null });
  expect(current().quote).toMatchObject({ loading: false, quote: null });
  expect(read).toHaveBeenCalledOnce();
  await show(api);
  act(() => root.render(null));
  for (const [index, args] of read.mock.calls.entries()) {
    const { signal } = args[2];
    expect(
      api.constants.AssetConversion.LPFee.mock.calls[index][0].signal,
    ).toBe(signal);
    expect(signal.aborted).toBe(true);
  }
});
