// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import myReferendaVoting, {
  incMyReferendaVotesTrigger,
  referendaSummaryFailedSelector,
  isLoadingClassLocksSelector,
  isLoadingReferendaVotingSelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import useFetchMyReferendaVoting from "./useFetchMyReferendaVoting";
import useSubClassLocks from "./useSubClassLocks";
import { getOpenGovReferendaPosts } from "next-common/utils/posts";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/utils/posts", () => ({
  getOpenGovReferendaPosts: vi.fn(),
}));

let retryVotes, retryLocks;
let root, store, api, entries, subscribe, stop;
const number = (value) => ({ toNumber: () => value });
const key = (id) => ({ args: [null, number(id)] });
const locks = (id) => [[number(id), 123]];
const split = {
  isSplitAbstain: true,
  asSplitAbstain: { aye: 7, nay: 0, abstain: 1 },
};
const cast = (id) => [
  [
    key(id),
    {
      isCasting: true,
      asCasting: {
        votes: [[number(id), split]],
        delegations: { votes: 12, capital: 3 },
        prior: [number(30), 6],
      },
    },
  ],
];

function Votes() {
  retryVotes = useFetchMyReferendaVoting();
  return null;
}

function Locks() {
  retryLocks = useSubClassLocks();
  return null;
}

function show(address, count = 1) {
  useRealAddress.mockReturnValue(address);
  return act(async () =>
    root.render(
      <Provider store={store}>
        {Array.from({ length: count }, (_, i) => (
          <React.Fragment key={i}>
            <Votes />
            <Locks />
          </React.Fragment>
        ))}
      </Provider>,
    ),
  );
}

function snapshot() {
  const state = store.getState();
  const { voting, priors, classLocks } = state.myReferendaVoting;
  return {
    voting,
    priors,
    classLocks,
    loadingVotes: isLoadingReferendaVotingSelector(state),
    loadingLocks: isLoadingClassLocksSelector(state),
  };
}
const idle = {
  voting: [],
  priors: [],
  classLocks: [],
  loadingVotes: false,
  loadingLocks: false,
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  store = configureStore({ reducer: { myReferendaVoting } });
  getOpenGovReferendaPosts.mockImplementation(async (ids) =>
    ids.map((referendumIndex) => ({ referendumIndex })),
  );
  entries = vi.fn().mockResolvedValue(cast(2));
  stop = vi.fn();
  subscribe = vi.fn(async (_, emit) => {
    emit(locks(2));
    return stop;
  });
  api = {
    query: {
      convictionVoting: {
        votingFor: Object.assign(vi.fn(), { entries }),
        classLocksFor: subscribe,
      },
      referenda: {
        referendumInfoFor: async () => ({ toJSON: () => ({ ongoing: true }) }),
      },
    },
  };
  useContextApi.mockReturnValue(api);
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("preserves direct votes, standard delegated votes, priors, incoming delegations and lock amounts", async () => {
  entries.mockResolvedValue([
    ...cast(2),
    [
      key(4),
      {
        isDelegating: true,
        asDelegating: {
          balance: 50,
          conviction: number(3),
          target: "Alice",
          prior: [number(60), 0],
        },
      },
    ],
  ]);
  const target = api.query.convictionVoting.votingFor;
  target.mockResolvedValue({
    isCasting: true,
    asCasting: {
      votes: [
        [number(8), split],
        [
          number(9),
          { isStandard: true, asStandard: { vote: { isAye: false } } },
        ],
      ],
    },
  });
  await show("Bob");
  expect(target).toHaveBeenCalledExactlyOnceWith("Alice", 4);
  expect(snapshot()).toMatchObject({
    voting: [
      {
        isCasting: true,
        trackId: 2,
        delegations: { votes: "12", capital: "3" },
        votes: [
          {
            referendumIndex: 2,
            vote: { ayeBalance: "7", nayBalance: "0", abstainBalance: "1" },
            post: { referendumIndex: 2 },
            referendumInfo: { ongoing: true },
          },
        ],
      },
      {
        isDelegating: true,
        trackId: 4,
        votes: [],
        delegatedVotes: [
          {
            referendumIndex: 9,
            vote: { balance: "50", conviction: 3, aye: false },
          },
        ],
      },
    ],
    priors: [
      { trackId: 2, unlockAt: 30, balance: "6" },
      { trackId: 4, unlockAt: 60, balance: "0" },
    ],
    classLocks: [{ trackId: 2, locked: "123" }],
    loadingVotes: false,
    loadingLocks: false,
  });
});

it("keeps Bob's complete result when Alice finishes last", async () => {
  const old = Promise.withResolvers();
  entries.mockReturnValueOnce(old.promise);
  await show("Alice");
  await show("Bob");
  const bob = snapshot();
  await act(async () => old.resolve(cast(1)));
  expect(snapshot()).toEqual(bob);
  subscribe.mock.calls[0][1](locks(1));
  expect(snapshot()).toEqual(bob);
});

it.each(["account", "API", "refresh"])(
  "clears prior Redux results and ignores old notifications on %s changes",
  async (change) => {
    await show("Alice");
    entries.mockReturnValueOnce(new Promise(() => {}));
    subscribe.mockReturnValueOnce(new Promise(() => {}));
    if (change === "API") useContextApi.mockReturnValue({ ...api });
    if (change === "refresh")
      await act(async () => {
        store.dispatch(incMyReferendaVotesTrigger());
      });
    else await show(change === "account" ? "Bob" : "Alice");
    subscribe.mock.calls[0][1](locks(1));
    expect(snapshot()).toEqual({
      ...idle,
      loadingVotes: true,
      loadingLocks: true,
    });
    expect(stop).toHaveBeenCalledOnce();
  },
);

it("rejects older refreshes even on return to the original account", async () => {
  const old = Promise.withResolvers(),
    current = Promise.withResolvers();
  entries.mockReturnValueOnce(old.promise);
  await show("Alice");
  await show("Bob");
  await show("Alice");
  entries.mockReturnValueOnce(current.promise);
  await act(async () => {
    store.dispatch(incMyReferendaVotesTrigger());
  });
  await act(async () => old.resolve(cast(3)));
  expect(snapshot().loadingVotes).toBe(true);
  await act(async () => current.resolve(cast(4)));
  expect(snapshot().priors[0].trackId).toBe(4);
});

it.each(["address", "API", "pallet"])(
  "resets on missing %s and starts again after reconnect",
  async (missing) => {
    await show("Alice");
    if (missing === "API") useContextApi.mockReturnValue(null);
    if (missing === "pallet") useContextApi.mockReturnValue({ query: {} });
    await show(missing === "address" ? null : "Alice");
    expect(snapshot()).toEqual(idle);
    useContextApi.mockReturnValue(api);
    await show("Alice");
    expect(entries).toHaveBeenCalledTimes(2);
    expect(snapshot().classLocks).toHaveLength(1);
  },
);

it("releases late handles once and discards votes and callbacks after unmount", async () => {
  const read = Promise.withResolvers(),
    handle = Promise.withResolvers();
  entries.mockReturnValueOnce(read.promise);
  subscribe.mockReturnValueOnce(handle.promise);
  await show("Alice");
  await show("Alice", 0);
  await act(async () => {
    read.resolve(cast(1));
    handle.resolve(stop);
  });
  subscribe.mock.calls[0][1](locks(1));
  expect(stop).toHaveBeenCalledOnce();
  expect(snapshot()).toEqual(idle);
});

it("does not finish the new loading state when the old subscription resolves", async () => {
  const handle = Promise.withResolvers();
  subscribe.mockReturnValueOnce(handle.promise).mockResolvedValueOnce(vi.fn());
  await show("Alice");
  await show("Bob");
  await act(async () => handle.resolve(stop));
  expect(snapshot().loadingLocks).toBe(true);
  subscribe.mock.calls[1][1]([]);
  expect(snapshot().loadingLocks).toBe(false);
  expect(stop).toHaveBeenCalledOnce();
});

it("shares one request and subscription until the last carousel copy leaves", async () => {
  const read = Promise.withResolvers();
  entries.mockReturnValue(read.promise);
  await show("Alice", 3);
  await show("Alice", 1);
  expect(entries).toHaveBeenCalledOnce();
  expect(subscribe).toHaveBeenCalledOnce();
  expect(stop).not.toHaveBeenCalled();
  await act(async () => read.resolve(cast(5)));
  expect(snapshot().voting[0].trackId).toBe(5);
  await show("Alice", 0);
  expect(stop).toHaveBeenCalledOnce();
  expect(snapshot()).toEqual(idle);
});

it("handles rejected RPCs, ignores failed callbacks and retries on refresh", async () => {
  await show("Alice");
  entries.mockRejectedValueOnce(new Error("offline"));
  subscribe.mockRejectedValueOnce(new Error("offline"));
  await show("Bob");
  subscribe.mock.calls[1][1](locks(3));
  expect(snapshot()).toEqual(idle);
  expect(referendaSummaryFailedSelector(store.getState())).toBe(true);
  await act(async () => {
    store.dispatch(incMyReferendaVotesTrigger());
  });
  expect(snapshot().voting).toHaveLength(1);
  expect(snapshot().classLocks).toHaveLength(1);
  expect(referendaSummaryFailedSelector(store.getState())).toBe(false);
});

it("ignores a late failure and stops an obsolete handle across two refreshes", async () => {
  await show("Alice", 2);
  const read = Promise.withResolvers();
  const handle = Promise.withResolvers();
  entries.mockReturnValueOnce(read.promise);
  subscribe.mockReturnValueOnce(handle.promise);
  const refresh = () =>
    act(async () => {
      store.dispatch(incMyReferendaVotesTrigger());
    });
  await refresh();
  await refresh();
  expect(entries).toHaveBeenCalledTimes(3);
  const current = snapshot();
  const lateStop = vi.fn();
  await act(async () => {
    read.reject(new Error("late"));
    handle.resolve(lateStop);
    subscribe.mock.calls[1][1](locks(7));
  });
  expect(lateStop).toHaveBeenCalledOnce();
  expect(snapshot()).toEqual(current);
  expect(referendaSummaryFailedSelector(store.getState())).toBe(false);
});

it("clears only the locks when a voting reader remains mounted", async () => {
  await show("Alice");
  const { voting } = snapshot();
  await act(async () =>
    root.render(
      <Provider store={store}>
        <React.Fragment key={0}>
          <Votes />
        </React.Fragment>
      </Provider>,
    ),
  );
  expect(stop).toHaveBeenCalledOnce();
  expect(snapshot().classLocks).toEqual([]);
  expect(snapshot().voting).toBe(voting);
  expect(entries).toHaveBeenCalledOnce();
});

it("releases a failed subscription once and ignores further callbacks", async () => {
  await show("Alice");
  const emit = subscribe.mock.calls[0][1];
  emit([[]]);
  emit(locks(9));
  expect(snapshot().classLocks).toEqual([]);
  expect(snapshot().loadingLocks).toBe(false);
  expect(referendaSummaryFailedSelector(store.getState())).toBe(true);
  await show(null);
  expect(stop).toHaveBeenCalledOnce();
});

const delegation = [
  key(3),
  {
    isDelegating: true,
    asDelegating: {
      balance: 10,
      conviction: number(2),
      target: "Charlie",
      prior: [number(5), 0],
    },
  },
];
const status = () => store.getState().myReferendaVoting.votingStatus;
it("retains direct tracks and retries only a failed delegation", async () => {
  entries.mockResolvedValue([...cast(0), ...cast(1), delegation]);
  const target = api.query.convictionVoting.votingFor;
  target.mockRejectedValueOnce(Error("unavailable")).mockResolvedValueOnce({
    isCasting: true,
    asCasting: {
      votes: [
        [
          number(7),
          { isStandard: true, asStandard: { vote: { isAye: true } } },
        ],
      ],
    },
  });
  await show("Alice", 3);
  expect(snapshot().voting.map((t) => t.trackId)).toEqual([0, 1, 3]);
  expect(snapshot().priors).toHaveLength(3);
  expect(referendaSummaryFailedSelector(store.getState())).toBe(true);
  expect(getOpenGovReferendaPosts.mock.calls.map(([ids]) => ids)).toEqual([
    [0, 1],
  ]);
  await act(async () => {
    retryVotes();
    retryVotes();
  });
  expect(status()).toBe("ready");
  expect(snapshot().voting[2].delegatedVotes[0].referendumIndex).toBe(7);
  expect(getOpenGovReferendaPosts.mock.calls.map(([ids]) => ids)).toEqual([
    [0, 1],
    [7],
  ]);
  expect(target).toHaveBeenCalledTimes(2);
  expect(entries).toHaveBeenCalledOnce();
  expect(subscribe).toHaveBeenCalledOnce();
});
it("keeps cancellations distinct from unavailable outcomes and retries only missing details", async () => {
  entries.mockResolvedValue([...cast(0), ...cast(2)]);
  const info = vi
    .fn()
    .mockResolvedValueOnce({ toJSON: () => null })
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValue({ toJSON: () => ({ ongoing: {} }) });
  api.query.referenda.referendumInfoFor = info;
  await show("Alice");
  expect(snapshot().voting[0].votes[0].referendumInfo).toBeNull();
  expect(snapshot().voting[1].votes[0].referendumInfo).toBeUndefined();
  expect(status()).toBe("partial");
  await act(async () => retryVotes());
  expect(status()).toBe("ready");
  expect(info.mock.calls.map(([id]) => id)).toEqual([0, 2, 2]);
  expect(getOpenGovReferendaPosts).toHaveBeenCalledOnce();
});
it("retries a failed title batch without invalidating the lock summary or rereading votes", async () => {
  entries.mockResolvedValue([...cast(0), ...cast(1)]);
  const info = vi.fn(api.query.referenda.referendumInfoFor);
  api.query.referenda.referendumInfoFor = info;
  getOpenGovReferendaPosts.mockRejectedValueOnce(Error("503"));
  await show("Alice");
  expect(status()).toBe("postsFailed");
  expect(referendaSummaryFailedSelector(store.getState())).toBe(false);
  expect(snapshot().voting).toHaveLength(2);
  await act(async () => retryVotes());
  expect(status()).toBe("ready");
  expect(snapshot().voting[1].votes[0].post.referendumIndex).toBe(1);
  expect(info).toHaveBeenCalledTimes(2);
  expect(entries).toHaveBeenCalledOnce();
  expect(getOpenGovReferendaPosts).toHaveBeenCalledTimes(2);
});
it("ignores a slow partial retry after switching account", async () => {
  const pending = Promise.withResolvers();
  api.query.referenda.referendumInfoFor = vi
    .fn()
    .mockRejectedValueOnce(Error("offline"))
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue({ toJSON: () => null });
  await show("Alice");
  await act(async () => {
    retryVotes();
  });
  entries.mockResolvedValue(cast(7));
  await show("Bob");
  await act(async () => pending.resolve({ toJSON: () => null }));
  expect(status()).toBe("ready");
  expect(snapshot().voting[0].trackId).toBe(7);
});
it("restarts only a rejected lock subscription and ignores its callbacks", async () => {
  subscribe.mockRejectedValueOnce(Error("offline"));
  await show("Alice");
  expect(referendaSummaryFailedSelector(store.getState())).toBe(true);
  await act(async () => retryLocks());
  subscribe.mock.calls[0][1](locks(4));
  expect(snapshot().classLocks[0].trackId).toBe(2);
  expect(entries).toHaveBeenCalledOnce();
  expect(subscribe).toHaveBeenCalledTimes(2);
});

it("batches titles across tracks and retries only the missing batch", async () => {
  const tracks = Array.from({ length: 51 }, (_, id) => cast(id)[0]);
  entries.mockResolvedValue(tracks);
  getOpenGovReferendaPosts
    .mockResolvedValueOnce([])
    .mockRejectedValueOnce(Error("timeout"));
  const info = vi.fn(api.query.referenda.referendumInfoFor);
  api.query.referenda.referendumInfoFor = info;
  await show("Alice");
  expect(status()).toBe("postsFailed");
  expect(
    getOpenGovReferendaPosts.mock.calls.map(([ids]) => ids.length),
  ).toEqual([50, 1]);
  await act(async () => retryVotes());
  expect(status()).toBe("ready");
  expect(getOpenGovReferendaPosts.mock.lastCall[0]).toEqual([50]);
  expect(snapshot().voting[50].votes[0].post.referendumIndex).toBe(50);
  expect(info).toHaveBeenCalledTimes(51);
});
it("retries the initial account lookup without restarting a healthy lock subscription", async () => {
  entries.mockRejectedValueOnce(Error("offline"));
  await show("Alice");
  expect(status()).toBe("error");
  await act(async () => retryVotes());
  expect(status()).toBe("ready");
  expect(subscribe).toHaveBeenCalledOnce();
  expect(entries).toHaveBeenCalledTimes(2);
});
