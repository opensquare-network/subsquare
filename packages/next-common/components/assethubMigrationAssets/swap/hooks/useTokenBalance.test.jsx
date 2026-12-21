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

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  latest = null;
});

afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function Probe({ address, token, watch = false }) {
  latest = (watch ? useWatchTokenBalance : useTokenBalance)({ address, token });
  return null;
}

async function render(props) {
  await act(async () => root.render(<Probe {...props} />));
  return latest;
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

    await act(async () => reads[0].resolve(createAccount(11n)));
    expect(latest.balance).toBeNull();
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
    const first = createWatch();
    const second = createWatch();
    const third = createWatch();
    const api = {
      query: {
        Assets: {
          Account: {
            watchValue: vi
              .fn()
              .mockReturnValueOnce(first.observable)
              .mockReturnValueOnce(second.observable),
          },
        },
      },
    };
    useAssetHubPapi.mockReturnValue(api);
    const token = { type: "asset", assetId: 42 };

    await render({ address: "alice", token, watch: true });
    await act(async () => first.observable.emit(createAccount(10n)));
    expect(latest.balance).toBe(10n);
    await render({ address: "bob", token, watch: true });
    expect(first.unsubscribe).toHaveBeenCalledOnce();
    expect(latest).toMatchObject({ balance: null, loading: true });

    await act(async () => first.observable.emit(createAccount(99n)));
    expect(latest.balance).toBeNull();
    await act(async () => first.observable.fail(new Error("late")));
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
    expect(second.unsubscribe).toHaveBeenCalledOnce();
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () => second.observable.fail(new Error("late")));
    expect(latest).toMatchObject({ balance: null, loading: true });
    await act(async () => third.observable.emit(createAccount(30n)));
    expect(latest).toMatchObject({ balance: 30n, loading: false });
    await act(async () => third.observable.fail(new Error("offline")));
    expect(latest).toMatchObject({
      balance: null,
      loading: false,
      error: true,
    });
  });
});
