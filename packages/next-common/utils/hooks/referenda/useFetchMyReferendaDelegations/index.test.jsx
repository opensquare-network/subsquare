// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRefreshMyDelegations } from "./query";
import useLegacy from "./index";
import usePapi from "../useFetchMyReferendaDelegationsWithPapi";

let address, api, root, queries, current, refresh;
const read = vi.fn();
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => api }));
vi.mock("../useFetchProfileReferendaDelegations/addressDelegations", () => ({
  default: (...args) => read(...args),
}));
vi.mock(
  "../useFetchProfileReferendaDelegations/addressDelegationsWithPapi",
  () => ({ default: (...args) => read(...args) }),
);

function Reader({ useRead }) {
  current = useRead();
  refresh = useRefreshMyDelegations();
  return null;
}
function show(useRead, copies = 1) {
  return act(async () =>
    root.render(
      <>
        {Array.from({ length: copies }, (_, i) => (
          <Reader key={i} useRead={useRead} />
        ))}
      </>,
    ),
  );
}
const getRows = () => current.delegations;

const finish = (index, rows) => act(async () => queries[index].resolve(rows));
const fail = (index) =>
  act(async () => queries[index].reject(new Error("offline")));
const advance = (ms) => act(async () => vi.advanceTimersByTimeAsync(ms));
const alice = [{ target: "Alice", trackId: 1 }];
const bob = [{ target: "Bob", trackId: 2 }];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  api = {};
  address = "A";
  queries = [];
  root = createRoot(document.createElement("div"));

  read.mockImplementation(() => {
    const pending = Promise.withResolvers();
    queries.push(pending);
    return pending.promise;
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

for (const [name, useRead] of [
  ["Polkadot.js", useLegacy],
  ["PAPI", usePapi],
]) {
  it(
    name +
      " hides old tracks before the new account loads, retries a failure and accepts an empty result",
    async () => {
      await show(useRead);
      await finish(0, alice);
      expect(getRows()).toEqual(alice);
      address = "B";
      await show(useRead);
      expect(getRows()).toBeNull();
      await fail(1);
      expect(current.failed).toBe(true);
      expect(getRows()).toBeNull();
      await act(async () => {
        current.retry();
      });
      expect(read).toHaveBeenLastCalledWith(api, "B");
      await finish(2, []);
      expect(current.failed).toBe(false);
      expect(getRows()).toEqual([]);
    },
  );
  it(name + " ignores old visits, node results and disconnects", async () => {
    await show(useRead);
    address = "B";
    await show(useRead);
    address = "A";
    await show(useRead);
    await finish(2, alice);
    await finish(1, bob);
    await finish(0, []);
    expect(getRows()).toEqual(alice);
    api = {};
    await show(useRead);
    expect(getRows()).toBeNull();
    address = null;
    await show(useRead);
    await finish(3, bob);
    expect(getRows()).toEqual([]);
  });
  it(
    name +
      " shares active readers and cancels the transaction follow-up on final unmount",
    async () => {
      await show(useRead, 2);
      expect(queries).toHaveLength(1);
      await act(async () => {
        refresh();
      });
      await show(useRead);
      await finish(1, bob);
      expect(getRows()).toEqual(bob);
      await show(useRead, 0);
      await advance(3000);
      expect(queries).toHaveLength(2);
      await show(useRead);
      await advance(3000);
      expect(queries).toHaveLength(3);
    },
  );
  it(
    name + " rejects older responses after the in-block follow-up",
    async () => {
      await show(useRead);
      await act(async () => {
        refresh();
      });
      await advance(2999);
      expect(queries).toHaveLength(2);
      await advance(1);
      await finish(2, bob);
      await finish(1, alice);
      await finish(0, []);
      expect(getRows()).toEqual(bob);
    },
  );
  it(
    name +
      " keeps a successful read when the follow-up fails and cancels retries on account changes",
    async () => {
      await show(useRead);
      await act(async () => {
        refresh();
      });
      await finish(1, alice);
      await advance(3000);
      await fail(2);
      expect(getRows()).toEqual(alice);
      await act(async () => {
        refresh();
      });
      address = "B";
      await show(useRead);
      await advance(3500);
      expect(queries).toHaveLength(5);
      await finish(4, bob);
      await finish(3, alice);
      expect(getRows()).toEqual(bob);
    },
  );
}

it("separates the client adapters and ignores a late transaction from a different account", async () => {
  await show(useLegacy);
  const refreshAlice = refresh;
  await finish(0, alice);
  await show(usePapi);
  expect(getRows()).toBeNull();
  address = "B";
  await show(usePapi);
  await finish(2, bob);
  refreshAlice();
  await advance(3000);
  expect(queries).toHaveLength(3);
  expect(getRows()).toEqual(bob);
  api = null;
  await show(usePapi);
  expect(getRows()).toBeNull();
  expect(queries).toHaveLength(3);
});
