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
let root, query, renders, subscriptions;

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
  renders.push(useSubscribeMultiAccounts(source, keys));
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
