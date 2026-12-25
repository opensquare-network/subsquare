// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import referendaVotes, {
  clearVotes,
} from "next-common/store/reducers/referenda/votes";
import {
  useFetchVotesFromServer,
  useUpdateVotesFromServer,
} from "./useVotesFromServer";
import {
  ReferendaVotesProvider,
  useReferendaVotes,
} from "next-common/context/referenda/votes";

let root, container, store, finished, graphql, retry, update, context;
const query = vi.fn();
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  defaultBlockTime: 6000,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({ default: () => finished }),
);
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 100, subsquareGraphql: { domain: "test" } }),
}));
vi.mock("next-common/utils/env/referendaVotes", () => ({
  hasReferendaVotesGraphQL: () => graphql,
}));
vi.mock("next-common/utils", () => ({
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}));
vi.mock("@apollo/client", () => ({
  gql: String.raw,
  ApolloClient: class {
    query = query;
  },
  InMemoryCache: class {},
}));

const first = [{ votes: "1" }];
const second = [{ votes: "2" }];
const state = () => store.getState().referendaVotes;

function Sidebar({ index }) {
  context = useReferendaVotes();
  const { fetch, failed } = useFetchVotesFromServer(index);
  retry = fetch;
  return failed ? "failed" : null;
}

function Popup({ index }) {
  ({ update } = useUpdateVotesFromServer(index));
  return null;
}

async function show(index, { both = true, popup = false } = {}) {
  await act(async () =>
    root.render(
      <Provider store={store}>
        <ReferendaVotesProvider referendumIndex={index}>
          {both && <Sidebar index={index} />}
          <Sidebar index={index} />
          {popup && <Popup index={index} />}
        </ReferendaVotesProvider>
      </Provider>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  finished = undefined;
  graphql = false;
  container = document.createElement("div");
  root = createRoot(container);
  store = configureStore({ reducer: { referendaVotes } });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it.each(["backend", "graphql"])(
  "stores the same expanded, filtered and sorted votes from %s",
  async (source) => {
    graphql = source === "graphql";
    const direct = {
      account: "alice",
      isStandard: true,
      aye: false,
      votes: "0",
      delegations: { votes: "12", capital: "6" },
    };
    const delegation = {
      account: "bob",
      isDelegating: true,
      target: "alice",
      aye: false,
      votes: "12",
      balance: "6",
      conviction: 2,
    };
    const split = { referendumIndex: 0, account: "carol", isSplit: true };
    const abstain = {
      referendumIndex: 0,
      account: "dave",
      isSplitAbstain: true,
    };
    const rawVotes = [
      direct,
      { votes: "0" },
      {
        ...split,
        ayeBalance: "30",
        ayeVotes: "3",
        nayBalance: "100",
        nayVotes: "10",
      },
      {
        ...abstain,
        ayeBalance: "0",
        ayeVotes: "0",
        nayBalance: "20",
        nayVotes: "2",
        abstainBalance: "80",
        abstainVotes: "8",
      },
      delegation,
    ];
    if (graphql) {
      query.mockResolvedValue({ data: { referendaVotes: rawVotes } });
    } else {
      backendApi.fetch.mockResolvedValue({ result: rawVotes });
    }

    await show(0);

    if (graphql) {
      expect(query).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          variables: { referendumIndex: 0 },
          fetchPolicy: "no-cache",
        }),
      );
      expect(backendApi.fetch).not.toHaveBeenCalled();
    } else {
      expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
        "gov2/referenda/0/votes",
      );
      expect(query).not.toHaveBeenCalled();
    }
    const common = { conviction: 0, isDelegating: false };
    expect(context.allVotes).toBe(state().allVotes);
    expect(context.flatVotes.allNay.map((v) => v.votes)).toEqual([
      "12",
      "10",
      "2",
      "0",
    ]);
    expect(context.nestedVotes.allNay.map((v) => v.totalVotes)).toEqual([
      "10",
      "2",
      "12",
    ]);
    expect(context.allNestedVotes.map((v) => v.account)).toEqual([
      "carol",
      "carol",
      "dave",
      "alice",
      "dave",
    ]);
    expect(state().allVotes).toStrictEqual([
      delegation,
      { ...split, ...common, aye: false, balance: "100", votes: "10" },
      { ...abstain, ...common, isAbstain: true, balance: "80", votes: "8" },
      { ...split, ...common, aye: true, balance: "30", votes: "3" },
      { ...abstain, ...common, aye: false, balance: "20", votes: "2" },
      direct,
    ]);
  },
);

it("reads finished votes from the backend without polling after a transaction", async () => {
  finished = 0;
  graphql = true;
  backendApi.fetch.mockResolvedValue({ result: first });
  await show(1, { popup: true });
  await act(async () => {
    void update();
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(query).not.toHaveBeenCalled();
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(state().allVotes).toEqual(first);
});

it("starts loading before a sidebar mounts", async () => {
  backendApi.fetch.mockResolvedValue({ result: first });
  await act(async () =>
    root.render(
      <Provider store={store}>
        <ReferendaVotesProvider referendumIndex={0} />
      </Provider>,
    ),
  );
  expect(state().allVotes).toEqual(first);
  await show(0);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("keeps the error across layout changes until an explicit retry", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  backendApi.fetch
    .mockResolvedValueOnce({ error: { message: "offline" } })
    .mockResolvedValue({ result: second });
  for (const layout of ["desktop", "mobile"]) {
    await act(async () =>
      root.render(
        <Provider store={store}>
          <ReferendaVotesProvider referendumIndex={1}>
            <Sidebar key={layout} index={1} />
          </ReferendaVotesProvider>
        </Provider>,
      ),
    );
  }
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("failed");
  await act(async () => {
    await retry();
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(state().allVotes).toEqual(second);
});

it("shares one read across both sidebars even if the first unmounts", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(pending.promise);
  await show(0);
  await show(0, { both: false });
  await act(async () => pending.resolve({ result: first }));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(state()).toMatchObject({ allVotes: first, loading: false });
});

it("distinguishes failure from an empty result and recovers both sidebars on retry", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  backendApi.fetch.mockResolvedValue({ error: { message: "offline" } });
  await show(1);
  expect(state()).toMatchObject({ allVotes: null, loading: false });
  expect(container.textContent).toBe("failedfailed");
  backendApi.fetch.mockResolvedValue({ result: [] });
  await act(async () => {
    await retry();
  });
  expect(state().allVotes).toEqual([]);
  expect(container.textContent).toBe("");
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it.each([
  { data: { referendaVotes: null } },
  { data: { referendaVotes: [] }, errors: [{ message: "offline" }] },
])(
  "rejects incomplete GraphQL data and switches to the backend at completion (%j)",
  async (response) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    graphql = true;
    query.mockResolvedValue(response);
    await show(1);
    expect(state().allVotes).toBeNull();
    expect(container.textContent).toBe("failedfailed");
    finished = 100;
    backendApi.fetch.mockResolvedValue({ result: second });
    await show(1);
    expect(query).toHaveBeenCalledOnce();
    expect(backendApi.fetch).toHaveBeenCalledOnce();
    expect(state().allVotes).toEqual(second);
    expect(container.textContent).toBe("");
  },
);

it("ignores an active vote response after the same referendum finishes", async () => {
  const late = Promise.withResolvers();
  graphql = true;
  query.mockReturnValueOnce(late.promise);
  await show(1, { popup: true });
  const oldUpdate = update;
  finished = 100;
  backendApi.fetch.mockResolvedValue({ result: second });
  await show(1);
  await act(async () => {
    void oldUpdate();
    late.resolve({ data: { referendaVotes: first } });
    await vi.advanceTimersByTimeAsync(1000);
  });
  expect(state().allVotes).toEqual(second);
  expect(query).toHaveBeenCalledOnce();
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("ignores a late response for the previous referendum", async () => {
  const late = Promise.withResolvers();
  backendApi.fetch.mockImplementation((path) =>
    path.includes("/1/") ? late.promise : { result: second },
  );
  await show(1);
  await show(2);
  await act(async () => late.resolve({ result: first }));
  expect(state().allVotes).toEqual(second);
});

it("clears previous votes on navigation and ignores stale failures during a new read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const stale = Promise.withResolvers();
  const current = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: first })
    .mockReturnValueOnce(stale.promise)
    .mockReturnValueOnce(current.promise);
  await show(1);
  await show(2);
  expect(state().allVotes).toBeNull();
  expect(context.allNestedVotes).toEqual([]);
  expect(context.flatVotes.allNay).toEqual([]);
  await show(1);
  await act(async () => stale.reject(new Error("offline")));
  expect(state()).toMatchObject({
    allVotes: null,
    loading: true,
    failed: false,
  });
  await act(async () => current.resolve({ result: second }));
  expect(state().allVotes).toEqual(second);
});

it("forces ten fresh transaction reads after popup close and supersedes a pending initial read", async () => {
  const late = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(late.promise)
    .mockResolvedValue({ result: second });
  await show(1, { popup: true });
  await act(async () => {
    void update();
  });
  await show(1);
  await act(async () => late.resolve({ result: first }));
  expect(state().allVotes).toEqual(second);
  await act(async () => vi.advanceTimersByTimeAsync(900));
  expect(backendApi.fetch).toHaveBeenCalledTimes(11);
  expect(state().loading).toBe(false);
});

it("keeps votes on a rejected refresh and stops polling when the referendum changes", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  backendApi.fetch
    .mockResolvedValueOnce({ result: first })
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ result: second });
  await show(1, { popup: true });
  await act(async () => {
    void update();
  });
  expect(state()).toMatchObject({
    allVotes: first,
    loading: false,
    failed: true,
  });
  await show(2);
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  expect(state()).toMatchObject({
    allVotes: second,
    loading: false,
    failed: false,
  });
});

it("clears the previous votes and refresh error on detail cleanup", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  backendApi.fetch
    .mockResolvedValueOnce({ result: first })
    .mockRejectedValueOnce(new Error("offline"));
  await show(1, { popup: true });
  await act(async () => {
    void update();
  });
  expect(state()).toMatchObject({ allVotes: first, failed: true });
  await act(async () => {
    await store.dispatch(clearVotes());
  });
  expect(state()).toMatchObject({ allVotes: null, failed: false });
});
