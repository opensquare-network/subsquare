// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  clearVotingForEntries,
  getGov2BeenDelegatedListByAddress as openGov,
} from "next-common/utils/gov2/gov2ReferendumVote";
import { getDemocracyBeenDelegatedListByAddress as democracy } from "next-common/utils/democracy/getDemocracyBeenDelegatedListByAddress";
import { getDemocracyBeenDelegatedListByAddressWithPapi as democracyPapi } from "next-common/utils/democracy/getDemocracyBeenDelegatedListByAddressWithPapi";
import { useAllBeenDelegatedList } from "next-common/utils/hooks/referenda/useAllBeenDelegatedList";
import {
  onDemocracyDelegationInBlock,
  onOpenGovDelegationInBlock,
} from "next-common/utils/delegationInBlock";
import useSubDemocracyDelegatingWithPapi from "next-common/utils/hooks/referenda/useSubDemocracyDelegatingWithPapi";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import useBeenDelegatedWithPapi from "./useBeenDelegatedWithPapi";
import useBeenDelegated from "./useBeenDelegated";

let api, papi, root, current;
const tracks = [{ id: 0 }];
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => papi }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "test" }));
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ tracks }),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/services/nextApi", () => ({ backendApi: {} }));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));

function node(scan, votingOf = vi.fn(async () => undefined)) {
  votingOf.key = (address) => `voting:${address}`;
  votingOf.entries = scan;
  return {
    rpc: {},
    query: {
      convictionVoting: { votingFor: { entriesPaged: scan } },
      democracy: { votingOf },
      Democracy: { VotingOf: { getEntries: scan } },
    },
  };
}

function entry(account, target = "A") {
  const key = Object.assign(new Uint8Array([1]), {
    args: [account, { toNumber: () => 0 }],
  });
  return [
    key,
    {
      isDelegating: true,
      asDelegating: {
        conviction: { toNumber: () => 1 },
        toJSON: () => ({ target, balance: "5", conviction: "Locked1x" }),
      },
    },
  ];
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  root = createRoot(document.createElement("div"));
  clearVotingForEntries();
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(Object.entries({ openGov, democracy, democracyPapi }))(
  "%s shares scans across addresses, isolates APIs and expires on later reads",
  async (_, read) => {
    const scan = vi.fn(async () => []);
    const other = vi.fn(async () => []);
    api = node(scan);
    await Promise.all([read(api, "A"), read(api, "B")]);
    await read(api, "A");
    expect.soft(scan).toHaveBeenCalledOnce();
    await read(node(other), "A");
    expect(other).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(61000);
    expect(scan).toHaveBeenCalledOnce();
    await read(api, "B");
    expect(scan).toHaveBeenCalledTimes(2);
  },
);

it("pins all pages to one best hash and retries a failed scan on a fresh head", async () => {
  const scan = vi
    .fn()
    .mockRejectedValueOnce(new Error("pruned"))
    .mockResolvedValueOnce([entry("X")])
    .mockResolvedValueOnce([]);
  const getHeader = vi
    .fn()
    .mockResolvedValueOnce({ hash: "old" })
    .mockResolvedValueOnce({ hash: "new" });
  api = {
    ...node(vi.fn(async () => [])),
    rpc: { chain: { getHeader } },
    at: vi.fn(async () => node(scan)),
  };
  await expect(openGov(api, "A")).rejects.toThrow("pruned");
  expect(await openGov(api, "A", 0)).toMatchObject([
    { delegator: "X", votes: "5.0" },
  ]);
  expect(await openGov(api, "A", 1)).toEqual([]);
  expect(api.at.mock.calls).toEqual([["old"], ["new"]]);
  expect(scan.mock.calls[2][0].startKey).toBe("0x01");
});

function OpenGov() {
  current = useAllBeenDelegatedList("A");
  return null;
}
const render = (element) => act(async () => root.render(element));

const focus = () => window.dispatchEvent(new Event("focus"));
const visibility = () => document.dispatchEvent(new Event("visibilitychange"));

it("shares a stale foreground scan across mounted lists when only the delegator changes", async () => {
  const pending = Promise.withResolvers();
  const scan = vi
    .fn()
    .mockResolvedValueOnce([entry("old")])
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue([entry("latest")]);
  api = node(scan);
  const lists = {};
  function List({ id }) {
    lists[id] = useBeenDelegated("A").beenDelegatedList;
    return null;
  }
  await render([<List key="a" id="a" />, <List key="b" id="b" />]);
  await act(async () => focus());
  vi.advanceTimersByTime(600_000);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  await act(async () => {
    visibility();
    focus();
  });
  expect(scan).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
  await act(async () => visibility());
  await act(async () => focus());
  expect(scan).toHaveBeenCalledTimes(2);
  expect(lists.a[0].delegator).toBe("old");
  await act(async () => pending.resolve([entry("new")]));
  expect(lists.a[0].delegator).toBe("new");
  expect(lists.b[0].delegator).toBe("new");
  vi.advanceTimersByTime(61_000);
  await act(async () => focus());
  expect(lists.a[0].delegator).toBe("latest");
  await render(null);
  vi.advanceTimersByTime(61_000);
  await act(async () => focus());
  expect(scan).toHaveBeenCalledTimes(3);
});

it("reopening a stale all-track list refreshes existing views and keeps detail rows during refresh", async () => {
  const pending = Promise.withResolvers();
  const scan = vi
    .fn()
    .mockResolvedValueOnce([entry("first")])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([entry("second")])
    .mockResolvedValueOnce([])
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue([]);
  api = node(scan);
  let detail;
  function Detail() {
    detail = useAllBeenDelegatedList("A");
    return null;
  }
  await render(<OpenGov />);
  vi.advanceTimersByTime(61_000);
  await render(
    <>
      <OpenGov />
      <Detail />
    </>,
  );
  expect(detail.beenDelegatedList[0].beenDelegated[0].delegator).toBe("second");
  expect(current.beenDelegatedList).toEqual(detail.beenDelegatedList);
  await act(async () => {
    current.refresh();
    detail.refresh();
  });
  expect(current.beenDelegatedList[0].beenDelegated[0].delegator).toBe(
    "second",
  );
  await act(async () => pending.resolve([entry("third")]));
  expect(detail.beenDelegatedList[0].beenDelegated[0].delegator).toBe("third");
  expect(scan).toHaveBeenCalledTimes(6);
});

it("refreshes mounted OpenGov lists and discards a late pre-refresh scan", async () => {
  const old = Promise.withResolvers();
  const scan = vi
    .fn()
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce([entry("new")])
    .mockResolvedValue([]);
  api = node(scan);
  await render(<OpenGov />);
  await act(async () => current.refresh());
  await act(async () => old.resolve([entry("old")]));
  expect(current.beenDelegatedList[0].beenDelegated[0].delegator).toBe("new");
  expect(await openGov(api, "A")).toMatchObject([{ delegator: "new" }]);
  await act(async () => onOpenGovDelegationInBlock()());
  expect(current.beenDelegatedList).toEqual([]);
});

it("shares a pending foreground refresh with a click and keeps the last good list on failure", async () => {
  const pending = Promise.withResolvers();
  const scan = vi
    .fn()
    .mockResolvedValueOnce([entry("first")])
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue([entry("second")]);
  api = node(scan);
  await render(<Legacy />);
  vi.advanceTimersByTime(61_000);
  await act(async () => {
    focus();
    current.refresh();
  });
  expect(scan).toHaveBeenCalledTimes(2);
  const error = new Error("offline");
  await act(async () => pending.reject(error));
  expect(current.error).toBe(error);
  expect(current.beenDelegatedList).toMatchObject([{ delegator: "first" }]);
  await act(async () => current.refresh());
  expect(current.beenDelegatedList[0].delegator).toBe("second");
});

function Papi({ address }) {
  const { delegating } = useSubDemocracyDelegatingWithPapi(address);
  current = { ...useBeenDelegatedWithPapi(address), delegating };
  return null;
}

it("shares best VotingOf, handles rollback, and ignores old addresses without per-block scans", async () => {
  const unsubscribe = vi.fn();
  const observers = [];
  const watchValue = vi.fn(() => ({
    subscribe(observer) {
      observers.push(observer);
      return { unsubscribe };
    },
  }));
  const getEntries = vi.fn(async () => []);
  papi = node(getEntries);
  Object.assign(papi.query.Democracy.VotingOf, {
    watchValue,
    getValue: vi.fn(async () => ({ type: "Direct" })),
  });
  await render(<Papi address="A" />);
  expect(watchValue).toHaveBeenCalledExactlyOnceWith("A", { at: "best" });
  expect(getEntries).toHaveBeenCalledExactlyOnceWith({ at: "best" });
  const value = {
    type: "Delegating",
    value: { target: "X", delegations: { votes: 3n } },
  };
  act(() => observers[0].next({ value }));
  expect(current.delegations.votes).toBe(3n);
  expect(current.delegating.target).toBe("X");
  act(() =>
    observers[0].next({
      value: { type: "Direct", value: { delegations: { votes: 3n } } },
    }),
  );
  expect(current.delegating).toBeNull();
  expect(getEntries).toHaveBeenCalledOnce();
  await act(async () =>
    observers[0].next({
      value: { type: "Direct", value: { delegations: { votes: 0n } } },
    }),
  );
  expect(getEntries).toHaveBeenCalledTimes(2);
  await render(<Papi address="B" />);
  vi.runOnlyPendingTimers();
  expect(unsubscribe).toHaveBeenCalledOnce();
  act(() => observers[0].next({ value }));
  expect(current.delegations).toBeFalsy();
  expect(getEntries).toHaveBeenCalledTimes(2);
  await act(async () => current.refresh());
  expect(getEntries).toHaveBeenCalledTimes(3);
});

it("invalidates both Democracy clients on inclusion and forwards the callback", async () => {
  const scan = vi.fn(async () => []);
  api = node(scan);
  papi = node(scan);
  const read = () =>
    Promise.all([democracy(api, "A"), democracyPapi(papi, "A")]);
  await read();
  const callback = vi.fn(read);
  await onDemocracyDelegationInBlock(callback)("included");
  expect(callback).toHaveBeenCalledExactlyOnceWith("included");
  expect(scan).toHaveBeenCalledTimes(4);
});

it("keeps historical Democracy reads pinned without appending best", async () => {
  const getEntries = vi.fn(async () => []);
  const getValue = vi.fn(async () => ({
    type: "Direct",
    value: { delegations: { votes: 1n } },
  }));
  const raw = node(getEntries);
  raw.query.Democracy.VotingOf.getValue = getValue;
  papi = new BlockPapi(raw, "fixed");
  await render(<Papi address="A" />);
  vi.advanceTimersByTime(61_000);
  await act(async () => {
    focus();
    visibility();
    current.refresh?.();
  });
  expect(getEntries).toHaveBeenCalledExactlyOnceWith({ at: "fixed" });
  expect(getValue).toHaveBeenCalledExactlyOnceWith("A", { at: "fixed" });
  expect(current.delegations.votes).toBe(1n);
});

it("rechecks a stale PAPI list on focus without a change to VotingOf totals", async () => {
  const rows = (account) => [
    {
      keyArgs: [account],
      value: {
        type: "Delegating",
        value: { target: "A", balance: 5n, conviction: { type: "Locked1x" } },
      },
    },
  ];
  const scan = vi
    .fn()
    .mockResolvedValueOnce(rows("old"))
    .mockResolvedValue(rows("new"));
  papi = node(scan);
  let publish;
  papi.query.Democracy.VotingOf.watchValue = () => ({
    subscribe(observer) {
      publish = () =>
        observer.next({
          value: {
            type: "Direct",
            value: { delegations: { votes: 5n, capital: 5n } },
          },
        });
      return { unsubscribe: vi.fn() };
    },
  });
  await render(<Papi address="A" />);
  act(() => publish());
  vi.advanceTimersByTime(61_000);
  act(() => publish());
  expect(scan).toHaveBeenCalledOnce();
  await act(async () => focus());
  expect(current.beenDelegatedList[0].delegator).toBe("new");
  expect(scan).toHaveBeenCalledTimes(2);
});

function Legacy() {
  current = useBeenDelegated("A");
  return null;
}

it("leaves block-bound Polkadot.js lists alone on focus, refresh and reopen", async () => {
  const scan = vi.fn(async () => [entry("fixed")]);
  api = { query: node(scan).query };
  await render(<Legacy />);
  vi.advanceTimersByTime(61_000);
  await act(async () => {
    focus();
    current.refresh?.();
  });
  await render(null);
  await render(<Legacy />);
  expect(scan).toHaveBeenCalledOnce();
});

it("discards an old Democracy node's late list and reads the new node at one hash", async () => {
  const old = Promise.withResolvers();
  api = node(() => old.promise);
  await render(<Legacy />);
  const scan = vi.fn(async () => [entry("new")]);
  api = {
    ...node(vi.fn(async () => [])),
    rpc: { chain: { getHeader: async () => ({ hash: "best" }) } },
    at: vi.fn(async () => node(scan)),
  };
  await render(<Legacy />);
  await act(async () => old.resolve([entry("old")]));
  expect(current.beenDelegatedList).toMatchObject([
    { delegator: "new", conviction: 1 },
  ]);
  expect(api.at).toHaveBeenCalledWith("best");
});
