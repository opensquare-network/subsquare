// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import useTokenBalance from "./useTokenBalance";
import useWatchTokenBalance from "./useWatchTokenBalance";

vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: vi.fn(),
}));

let root;
let latest;
let first;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  latest = null;
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function Probe({ address, token, watch = false }) {
  latest = (watch ? useWatchTokenBalance : useTokenBalance)({ address, token });
  first ??= latest;
  return null;
}

async function render(props) {
  first = null;
  await act(async () => root.render(<Probe {...props} />));
  return first;
}

function createAccount(balance) {
  return { status: { type: "Liquid" }, balance };
}

function createWatch() {
  let next;
  let failure;
  const unsubscribe = vi.fn();
  const observable = {
    subscribe(onNext, onError) {
      next = onNext;
      failure = onError;
      return { unsubscribe };
    },
    emit(value) {
      next({ value });
    },
    fail(error) {
      failure(error);
    },
  };
  return { observable, unsubscribe };
}

const foreignLocation = { parents: 1 };
describe.each([
  [{ type: "native" }, "System", []],
  [{ type: "asset", assetId: 0 }, "Assets", [0]],
  [
    { type: "foreign", location: foreignLocation },
    "ForeignAssets",
    [foreignLocation],
  ],
])("%s wallet", (token, pallet, keys) => {
  const value = (balance) =>
    token.type === "native"
      ? { data: { free: balance, frozen: 0n } }
      : createAccount(balance);
  it("reads once at best and forwards cancellation", async () => {
    const getValue = vi.fn(async (...args) =>
      value(args.at(-1)?.at === "best" ? 10n : 2n),
    );
    useAssetHubPapi.mockReturnValue({
      query: { [pallet]: { Account: { getValue } } },
    });
    await render({ address: "alice", token });
    expect(latest.balance).toBe(10n);
    expect(getValue).toHaveBeenCalledExactlyOnceWith(...keys, "alice", {
      at: "best",
      signal: expect.any(AbortSignal),
    });
  });
  it("watches best and follows a rollback", async () => {
    const { observable } = createWatch();
    const watchValue = vi.fn(() => observable);
    useAssetHubPapi.mockReturnValue({
      query: { [pallet]: { Account: { watchValue } } },
    });
    await render({ address: "alice", token, watch: true });
    expect(watchValue).toHaveBeenCalledExactlyOnceWith(...keys, "alice", {
      at: "best",
    });
    act(() => observable.emit(value(10n)));
    expect(latest.balance).toBe(10n);
    act(() => observable.emit(value(2n)));
    expect(latest.balance).toBe(2n);
  });
});

describe("useTokenBalance", () => {
  it("hides the previous read during account changes and ignores late A-B-A callbacks", async () => {
    const reads = [
      Promise.withResolvers(),
      Promise.withResolvers(),
      Promise.withResolvers(),
    ];
    const api = {
      query: {
        Assets: {
          Account: {
            getValue: vi
              .fn()
              .mockReturnValueOnce(reads[0].promise)
              .mockReturnValueOnce(reads[1].promise)
              .mockReturnValueOnce(reads[2].promise),
          },
        },
      },
    };
    useAssetHubPapi.mockReturnValue(api);
    const token = { type: "asset", assetId: 42 };

    await render({ address: "alice", token });
    expect(latest).toMatchObject({
      balance: null,
      error: false,
      loading: true,
    });
    await act(async () => reads[0].resolve(createAccount(10n)));
    expect(latest).toMatchObject({ balance: 10n, loading: false });

    await render({ address: "bob", token });
    expect(first).toMatchObject({ balance: null, loading: true });
    const read = api.query.Assets.Account.getValue;
    expect(read.mock.calls[0][2].signal.aborted).toBe(true);
    expect(latest).toMatchObject({
      balance: null,
      error: false,
      loading: true,
    });
    await render({ address: "alice", token });
    expect(latest).toMatchObject({
      balance: null,
      error: false,
      loading: true,
    });

    expect(read.mock.calls[1][2].signal.aborted).toBe(true);
    await act(async () => reads[1].resolve(createAccount(20n)));
    expect(latest.balance).toBeNull();
    await act(async () => reads[2].resolve(createAccount(30n)));
    expect(latest).toMatchObject({ balance: 30n, loading: false });
  });

  it("clears a successful balance when the current read fails", async () => {
    const failedRead = Promise.withResolvers();
    const api = {
      query: {
        System: {
          Account: {
            getValue: vi
              .fn()
              .mockResolvedValueOnce({
                data: { free: 10n, frozen: 0n },
              })
              .mockReturnValueOnce(failedRead.promise),
          },
        },
      },
    };
    useAssetHubPapi.mockReturnValue(api);
    const token = { type: "native" };

    await render({ address: "alice", token });
    expect(latest).toMatchObject({
      balance: 10n,
      error: false,
      loading: false,
    });
    await render({ address: "bob", token });
    expect(latest).toMatchObject({
      balance: null,
      error: false,
      loading: true,
    });
    expect(latest.error).toBe(false);
    await act(async () => failedRead.reject(new Error("offline")));
    expect(latest).toMatchObject({
      balance: null,
      error: true,
      loading: false,
    });
  });
});

describe("useWatchTokenBalance", () => {
  it("normalizes all account kinds and hides prior values before a new watch emits", async () => {
    const native = createWatch();
    const asset = createWatch();
    const foreign = createWatch();
    const api = {
      query: {
        System: {
          Account: { watchValue: vi.fn().mockReturnValue(native.observable) },
        },
        Assets: {
          Account: { watchValue: vi.fn().mockReturnValue(asset.observable) },
        },
        ForeignAssets: {
          Account: { watchValue: vi.fn().mockReturnValue(foreign.observable) },
        },
      },
    };
    useAssetHubPapi.mockReturnValue(api);

    await render({ address: "alice", token: { type: "native" }, watch: true });
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () =>
      native.observable.emit({ data: { free: 9n, frozen: 2n } }),
    );
    expect(latest).toMatchObject({ balance: 7n, loading: false });

    await render({
      address: "alice",
      token: { type: "asset", assetId: 42 },
      watch: true,
    });
    expect(first).toMatchObject({ balance: null, loading: true });
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () => asset.observable.emit(createAccount(8n)));
    expect(latest).toMatchObject({ balance: 8n, loading: false });

    await render({
      address: "alice",
      token: { type: "foreign", location: { parents: 1 } },
      watch: true,
    });
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () => foreign.observable.emit(createAccount(6n)));
    expect(latest).toMatchObject({ balance: 6n, loading: false });
  });

  it("unsubscribes old watches and ignores late values and errors", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const original = createWatch();
    const second = createWatch();
    const third = createWatch();
    const api = {
      query: {
        Assets: {
          Account: {
            watchValue: vi
              .fn()
              .mockReturnValueOnce(original.observable)
              .mockReturnValueOnce(second.observable),
          },
        },
      },
    };
    useAssetHubPapi.mockReturnValue(api);
    const token = { type: "asset", assetId: 42 };

    await render({ address: "alice", token, watch: true });
    await act(async () => original.observable.emit(createAccount(10n)));
    expect(latest.balance).toBe(10n);
    await render({ address: "bob", token, watch: true });
    expect(first).toMatchObject({ balance: null, loading: true });
    expect(original.unsubscribe).toHaveBeenCalledOnce();
    expect(latest).toMatchObject({ balance: null, loading: true });

    await act(async () => original.observable.emit(createAccount(99n)));
    expect(latest.balance).toBeNull();
    await act(async () => original.observable.fail(new Error("late")));
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () => second.observable.emit(createAccount(20n)));
    expect(latest).toMatchObject({ balance: 20n, loading: false });

    const nextApi = {
      query: {
        Assets: {
          Account: { watchValue: vi.fn().mockReturnValue(third.observable) },
        },
      },
    };
    useAssetHubPapi.mockReturnValue(nextApi);
    await render({ address: "bob", token, watch: true });
    expect(first).toMatchObject({ balance: null, loading: true });
    expect(second.unsubscribe).toHaveBeenCalledOnce();
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () => second.observable.fail(new Error("late")));
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () => third.observable.emit(createAccount(30n)));
    expect(latest).toMatchObject({ balance: 30n, loading: false });
    expect(log).not.toHaveBeenCalled();
    await act(async () => third.observable.fail(new Error("offline")));
    expect(latest).toMatchObject({
      balance: null,
      loading: false,
      error: true,
    });
    expect(log).toHaveBeenCalledOnce();
    act(() => root.render(null));
    expect(third.unsubscribe).toHaveBeenCalledOnce();
  });

  it("discards late events on returning to the same address and handles zero and a disconnected wallet", async () => {
    const old = createWatch();
    const current = createWatch();
    const watchValue = vi
      .fn()
      .mockReturnValueOnce(old.observable)
      .mockReturnValueOnce(current.observable);
    useAssetHubPapi.mockReturnValue({
      query: { Assets: { Account: { watchValue } } },
    });
    const props = {
      address: "alice",
      token: { type: "asset", assetId: 42 },
      watch: true,
    };
    await render(props);
    act(() => old.observable.emit(createAccount(20n)));
    expect(await render({ ...props, address: null })).toMatchObject({
      balance: null,
      loading: false,
    });
    expect(await render(props)).toMatchObject({ balance: null, loading: true });
    act(() => current.observable.emit(createAccount(0n)));
    act(() => old.observable.emit(createAccount(50n)));
    expect(latest).toMatchObject({ balance: 0n, loading: false, error: false });
    expect(watchValue).toHaveBeenCalledTimes(2);
  });
});
