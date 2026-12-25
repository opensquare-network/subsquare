// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useSubscribeMultiAccounts from "./useSubscribeMultiAccounts";

const alice = [
  [1, "alice"],
  [2, "alice"],
];
const bob = [
  [1, "bob"],
  [2, "bob"],
];
let root, query, renders, subscriptions, result;

function createQuery() {
  return {
    multi: vi.fn((keys, update) => {
      const unsubscribe = vi.fn();
      subscriptions.push({ keys, update, unsubscribe });
      return Promise.resolve(unsubscribe);
    }),
  };
}

function Accounts({ source, keys }) {
  result = useSubscribeMultiAccounts(source, keys);
  renders.push(result.accounts);
  return null;
}

async function show(keys, source = query) {
  renders = [];
  await act(async () => root.render(<Accounts source={source} keys={keys} />));
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  query = createQuery();
  subscriptions = [];
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("skips missing inputs and returns an empty list for zero keys", async () => {
  expect(await show(null)).toBeUndefined();
  expect(await show(alice, null)).toBeUndefined();
  expect(await show([])).toEqual([]);
  expect(subscriptions).toHaveLength(0);
});

it("retains omitted slots within one subscription and accepts Option.None updates", async () => {
  await show(alice);
  const { update } = subscriptions[0];
  const none = { isNone: true };
  act(() => {
    update([11, 22]);
    update([null, 33]);
    update([none]);
  });
  expect(await show(alice)).toEqual([none, 33]);
  expect(query.multi).toHaveBeenCalledExactlyOnceWith(alice, update);
});

it("ignores old callbacks and releases each established subscription once", async () => {
  await show(alice);
  await show(bob);
  const [first, second] = subscriptions;
  act(() => second.update([1, 2]));
  act(() => first.update([3, 4]));
  expect(renders.at(-1)).toEqual([1, 2]);
  act(() => root.render(null));
  expect(first.unsubscribe).toHaveBeenCalledOnce();
  expect(second.unsubscribe).toHaveBeenCalledOnce();
});

it("releases an unsubscribe handle that arrives after unmount", async () => {
  const pending = Promise.withResolvers();
  const unsubscribe = vi.fn();
  query.multi.mockReturnValueOnce(pending.promise);
  await show(alice);
  act(() => root.render(null));
  await act(async () => pending.resolve(unsubscribe));
  expect(unsubscribe).toHaveBeenCalledOnce();
});

it("keeps the replacement subscription alive during Strict Mode effect replay", async () => {
  renders = [];
  await act(async () =>
    root.render(
      <React.StrictMode>
        <Accounts source={query} keys={alice} />
      </React.StrictMode>,
    ),
  );
  const [old, current] = subscriptions;
  expect(old.unsubscribe).toHaveBeenCalledOnce();
  expect(current.unsubscribe).not.toHaveBeenCalled();
  act(() => {
    current.update([1, 2]);
    old.update([3, 4]);
  });
  expect(renders.at(-1)).toEqual([1, 2]);
  act(() => root.render(null));
  expect(old.unsubscribe).toHaveBeenCalledOnce();
  expect(current.unsubscribe).toHaveBeenCalledOnce();
});

it("ignores an obsolete subscription rejection", async () => {
  const pending = Promise.withResolvers();
  query.multi.mockReturnValueOnce(pending.promise);
  await show(alice);
  await show(bob);
  act(() => subscriptions[0].update([4, 5]));
  await act(async () => {
    pending.reject(new Error("old node"));
  });
  expect(renders.at(-1)).toEqual([4, 5]);
});

it.each([
  ["address", bob],
  ["key order", [...alice].reverse()],
  ["disconnected keys", null],
])(
  "hides previous balances on the first render after changing %s",
  async (_, keys) => {
    await show(alice);
    act(() => subscriptions[0].update([11, 22]));
    await show(keys);
    expect(renders[0]).toBeUndefined();
  },
);

it("returns an empty result immediately when the last key disappears", async () => {
  await show(alice);
  act(() => subscriptions[0].update([11, 22]));
  await show([]);
  expect(renders[0]).toEqual([]);
  expect(query.multi).toHaveBeenCalledOnce();
});

it("scopes balances to the current query even when keys are unchanged", async () => {
  await show(alice);
  act(() => subscriptions[0].update([11, 22]));
  await show(alice, createQuery());
  expect(renders[0]).toBeUndefined();
  act(() => subscriptions[1].update([null, 3]));
  expect(renders.at(-1)).toEqual([undefined, 3]);
  await show(alice, null);
  expect(renders[0]).toBeUndefined();
});

it("starts with no previous slots when returning to A before B emits", async () => {
  await show(alice);
  act(() => subscriptions[0].update([11, 22]));
  await show(bob);
  await show(alice);
  expect(renders[0]).toBeUndefined();
  act(() => subscriptions[2].update([44]));
  expect(renders.at(-1)).toEqual([44, undefined]);
});

it("settles a synchronous subscription failure and recovers with another query", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  query.multi.mockImplementationOnce(() => {
    throw new Error("unavailable");
  });
  expect(await show(alice)).toBeUndefined();
  expect(result.failed).toBe(true);
  await show(alice, createQuery());
  act(() => subscriptions[0].update([1, 2]));
  expect(renders.at(-1)).toEqual([1, 2]);
});

it("rejects late data from a failed attempt and releases the replacement", async () => {
  query.multi.mockRejectedValueOnce(new Error("offline"));
  await show(alice);
  const stale = query.multi.mock.calls[0][1];
  expect(result.failed).toBe(true);
  await act(async () => result.retry());
  expect(result.failed).toBe(false);
  expect(result.accounts).toBeUndefined();
  act(() => subscriptions[0].update([1, 2]));
  act(() => stale([3, 4]));
  expect(result.accounts).toEqual([1, 2]);
  await show(null);
  expect(subscriptions[0].unsubscribe).toHaveBeenCalledOnce();
});
