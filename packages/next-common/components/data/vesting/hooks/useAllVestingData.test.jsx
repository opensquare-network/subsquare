// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useAllVestingData from "./useAllVestingData";

let root, current, api, latestHeight;
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => api }));
vi.mock("next-common/hooks/ahm/useAhmLatestHeightSnapshot", () => ({
  default: () => ({ latestHeight, isLoading: latestHeight == null }),
}));

function createApi() {
  const subscriptions = [];
  const getValues = vi.fn();
  const watchEntries = () => ({
    subscribe(next) {
      const subscription = { next, unsubscribe: vi.fn() };
      subscriptions.push(subscription);
      return subscription;
    },
  });
  return {
    query: {
      Vesting: { Vesting: { watchEntries } },
      Balances: { Locks: { getValues } },
    },
    getValues,
    subscriptions,
  };
}

const entry = (account) => ({
  args: [account],
  value: [{ starting_block: 10, per_block: 2n, locked: 100n }],
});
const locks = (amount) => [{ id: "0x76657374696e6720", amount }];
const update = (...entries) => ({ entries, deltas: {} });

function Probe() {
  current = useAllVestingData();
  return null;
}

function render() {
  act(() => root.render(<Probe />));
  return api?.subscriptions.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = createApi();
  latestHeight = 20;
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("ignores entries delivered by an old watch after switching APIs", async () => {
  const oldApi = api;
  const oldWatch = render();
  const entries = Promise.withResolvers();
  const delivery = entries.promise.then(oldWatch.next);
  oldApi.getValues.mockResolvedValue([locks(100n)]);

  api = createApi();
  const watch = render();
  expect(oldWatch.unsubscribe).toHaveBeenCalledOnce();
  api.getValues.mockResolvedValue([locks(90n)]);
  await act(() => watch.next(update(entry("new"))));
  await act(async () => {
    entries.resolve(update(entry("old")));
    await delivery;
  });
  expect(oldApi.getValues).not.toHaveBeenCalled();
  expect(current.data).toMatchObject([{ account: "new", unlockable: "10" }]);
});

it("clears the previous snapshot while the global API is reconnecting", async () => {
  const watch = render();
  api.getValues.mockResolvedValue([locks(100n)]);
  await act(() => watch.next(update(entry("a"))));
  expect(current.data).toHaveLength(1);

  api = null;
  render();
  expect(watch.unsubscribe).toHaveBeenCalledOnce();
  expect(current).toMatchObject({ data: [], isLoading: true });
  await act(() => watch.next(update()));
  expect(current.isLoading).toBe(true);
});

it("isolates pending locks and previously loaded data across height changes", async () => {
  const oldWatch = render();
  const pending = Promise.withResolvers();
  api.getValues.mockResolvedValue([locks(100n)]);
  await act(() => oldWatch.next(update(entry("a"))));
  expect(current.data[0].unlockable).toBe("20");
  api.getValues.mockReturnValueOnce(pending.promise);
  const previous = oldWatch.next(update(entry("b")));

  latestHeight = 30;
  const watch = render();
  expect(oldWatch.unsubscribe).toHaveBeenCalledOnce();
  expect(current).toMatchObject({ data: [], isLoading: true });
  await act(() => watch.next(update(entry("a"))));
  pending.resolve([locks(100n)]);
  await act(() => previous);
  expect(current.data).toMatchObject([{ account: "a", unlockable: "40" }]);
});

it("keeps the latest live update when locks resolve out of order", async () => {
  const { next } = render();
  const slow = Promise.withResolvers();
  api.getValues
    .mockReturnValueOnce(slow.promise)
    .mockResolvedValue([locks(95n)]);
  const previous = next(update(entry("a")));
  await act(() => next(update(entry("b"))));
  slow.resolve([locks(100n)]);
  await act(() => previous);
  expect(current.data).toMatchObject([{ account: "b", unlockable: "15" }]);
});

it("does not settle loading or log a stale failure while new locks are pending", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const oldWatch = render();
  api.getValues.mockReturnValueOnce(first.promise);
  const previous = oldWatch.next(update(entry("a")));
  api = createApi();
  const watch = render();
  api.getValues.mockReturnValueOnce(second.promise);
  const latest = watch.next(update(entry("b")));
  first.reject(new Error("disconnected"));
  await act(() => previous);
  expect(error).not.toHaveBeenCalled();
  expect(current.isLoading).toBe(true);
  second.resolve([locks(90n)]);
  await act(() => latest);
  expect(current.isLoading).toBe(false);
  expect(current.data[0].account).toBe("b");
});

it("treats empty entries as an update and ignores notifications without deltas", async () => {
  const { next } = render();
  const pending = Promise.withResolvers();
  api.getValues.mockReturnValueOnce(pending.promise);
  const previous = next(update(entry("a")));
  await act(() => next({ entries: [], deltas: null }));
  expect(current.isLoading).toBe(true);
  await act(() => next(update()));
  expect(current).toMatchObject({ data: [], isLoading: false });
  pending.resolve([locks(100n)]);
  await act(() => previous);
  expect(current.data).toEqual([]);
  expect(api.getValues).toHaveBeenCalledOnce();
});

it("stops processing pending locks and late emissions on unmount", async () => {
  const { next, unsubscribe } = render();
  const pending = Promise.withResolvers();
  api.getValues.mockReturnValue(pending.promise);
  const previous = next(update(entry("a")));
  act(() => root.render(null));
  expect(unsubscribe).toHaveBeenCalledOnce();
  const amount = vi.fn(() => 100n);
  pending.resolve([locks({ valueOf: amount })]);
  await previous;
  await next(update(entry("late")));
  expect(amount).not.toHaveBeenCalled();
  expect(api.getValues).toHaveBeenCalledOnce();
});

it("normalizes both shapes, sorts, and keeps watching after a current error", async () => {
  const { next } = render();
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = new Error("locks failed");
  api.getValues.mockRejectedValueOnce(failure);
  await act(() => next(update(entry("a"))));
  expect(error).toHaveBeenCalledWith("Error processing vesting data:", failure);
  expect(current).toMatchObject({ data: [], isLoading: false });

  const id = Uint8Array.from(new TextEncoder().encode("vesting "));
  api.getValues.mockResolvedValue([locks(90n), [{ id, amount: 100n }]]);
  const legacy = {
    keyArgs: ["b"],
    value: [{ startingBlock: 10, perBlock: 2n, locked: 100n }],
  };
  await act(() => next(update(entry("a"), legacy)));
  expect(api.getValues).toHaveBeenLastCalledWith([["a"], ["b"]]);
  expect(current.data).toMatchObject([
    { account: "b", unlockable: "20" },
    { account: "a", unlockable: "10" },
  ]);
  act(() => current.onSort("unlockable"));
  expect(current.data.map((item) => item.account)).toEqual(["a", "b"]);
  expect(api.subscriptions).toHaveLength(1);
});
