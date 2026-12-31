// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { ReferendaVotesProvider, useReferendaVotes } from "./votes";

let root, container, finished, graphql, update, context;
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

function Sidebar() {
  context = useReferendaVotes();
  return context.failed ? "failed" : null;
}

function Popup() {
  update = useReferendaVotes().refreshAfterTransaction;
  return null;
}

async function show(index, { both = true, popup = false } = {}) {
  await act(async () =>
    root.render(
      <ReferendaVotesProvider referendumIndex={index}>
        {both && <Sidebar />}
        <Sidebar />
        {popup && <Popup />}
      </ReferendaVotesProvider>,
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
    expect(context.allVotes).toStrictEqual([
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
  expect(context.allVotes).toEqual(first);
});

it("starts loading before a sidebar mounts", async () => {
  backendApi.fetch.mockResolvedValue({ result: first });
  await act(async () =>
    root.render(<ReferendaVotesProvider referendumIndex={0} />),
  );
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  await show(0);
  expect(context.allVotes).toEqual(first);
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
        <ReferendaVotesProvider referendumIndex={1}>
          <Sidebar key={layout} />
        </ReferendaVotesProvider>,
      ),
    );
  }
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("failed");
  await act(async () => {
    await context.retry();
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(context.allVotes).toEqual(second);
});

it("shares one read across both sidebars even if the first unmounts", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(pending.promise);
  await show(0);
  await show(0, { both: false });
  await act(async () => pending.resolve({ result: first }));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(context).toMatchObject({ allVotes: first, loading: false });
});

it("distinguishes failure from an empty result and recovers both sidebars on retry", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  backendApi.fetch.mockResolvedValue({ error: { message: "offline" } });
  await show(1);
  expect(context).toMatchObject({ allVotes: null, loading: false });
  expect(container.textContent).toBe("failedfailed");
  backendApi.fetch.mockResolvedValue({ result: [] });
  await act(async () => {
    await context.retry();
  });
  expect(context.allVotes).toEqual([]);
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
    expect(context.allVotes).toBeNull();
    expect(container.textContent).toBe("failedfailed");
    finished = 100;
    backendApi.fetch.mockResolvedValue({ result: second });
    await show(1);
    expect(query).toHaveBeenCalledOnce();
    expect(backendApi.fetch).toHaveBeenCalledOnce();
    expect(context.allVotes).toEqual(second);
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
  expect(context.allVotes).toEqual(second);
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
  expect(context.allVotes).toEqual(second);
});

it("clears previous votes on navigation and ignores stale failures during a new read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const stale = Promise.withResolvers();
  const current = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: [{ votes: "1", aye: false }] })
    .mockReturnValueOnce(stale.promise)
    .mockReturnValueOnce(current.promise);
  await show(1);
  expect(context.allNestedVotes).toHaveLength(1);
  await show(2);
  expect(context.allVotes).toBeNull();
  expect(context.allNestedVotes).toEqual([]);
  expect(context.flatVotes.allNay).toEqual([]);
  await show(1);
  await act(async () => stale.reject(new Error("offline")));
  expect(context).toMatchObject({
    allVotes: null,
    loading: true,
    failed: false,
  });
  await act(async () => current.resolve({ result: second }));
  expect(context.allVotes).toEqual(second);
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
  expect(context.allVotes).toEqual(second);
  await act(async () => vi.advanceTimersByTimeAsync(900));
  expect(backendApi.fetch).toHaveBeenCalledTimes(11);
  expect(context.loading).toBe(false);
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
  expect(context).toMatchObject({
    allVotes: first,
    loading: false,
    failed: true,
  });
  await show(2);
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  expect(context).toMatchObject({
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
  expect(context).toMatchObject({ allVotes: first, failed: true });
  await act(async () => root.render(null));
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  await show(1);
  expect(context).toMatchObject({
    allVotes: null,
    loading: true,
    failed: false,
  });
  await act(async () => vi.advanceTimersByTimeAsync(1000));
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  await act(async () => pending.resolve({ result: second }));
  expect(context.allVotes).toEqual(second);
});

const standard = {
  isStandard: true,
  aye: true,
  conviction: 1,
  balance: "42",
};
const alice = { account: "alice", ...standard, votes: "42" };
const cast = { account: "alice", vote: standard };

it.each(["backend", "graphql"])(
  "stops after the first matching %s vote and keeps unchanged groups during indexing",
  async (source) => {
    graphql = source === "graphql";
    const fetch = graphql ? query : backendApi.fetch;
    const response = (row) =>
      graphql ? { data: { referendaVotes: [row] } } : { result: [row] };
    const old = { ...alice, aye: false };
    fetch
      .mockResolvedValueOnce(response(old))
      .mockResolvedValueOnce(response({ ...old }))
      .mockResolvedValue(response(alice));

    await show(0, { popup: true });
    const initial = context;
    await act(async () => {
      void update(cast);
      void update(cast);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(context).toBe(initial);

    await act(async () => vi.advanceTimersByTimeAsync(1200));
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(context.allVotes).toEqual([alice]);
  },
);

it("requires a successful removal read even if the previous vote was hidden", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const hidden = { ...alice, votes: "0", balance: "0" };
  backendApi.fetch
    .mockResolvedValueOnce({ result: [hidden] })
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ result: [{ ...hidden }] })
    .mockResolvedValue({ result: [] });

  await show(1, { popup: true });
  expect(context.allVotes).toEqual([]);
  await act(async () => {
    void update({ account: "alice", vote: null });
  });
  expect(context.failed).toBe(true);

  await act(async () => vi.advanceTimersByTimeAsync(100));
  expect(context.failed).toBe(false);
  await act(async () => vi.advanceTimersByTimeAsync(1200));
  expect(backendApi.fetch).toHaveBeenCalledTimes(4);
});

it("does not confirm a removal against an empty snapshot before the vote was indexed", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: [] })
    .mockResolvedValueOnce({ result: [] })
    .mockResolvedValueOnce({ result: [alice] })
    .mockResolvedValue({ result: [] });
  await show(1, { popup: true });
  await act(async () => {
    void update({ account: "alice", vote: null });
    await vi.advanceTimersByTimeAsync(1200);
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(4);
  expect(context.allVotes).toEqual([]);
});

it("shares one refresh loop across signers and replaces the previous intent for the same account", async () => {
  const pending = Promise.withResolvers();
  const changed = { ...alice, aye: false };
  const bob = { ...alice, account: "bob" };
  backendApi.fetch
    .mockResolvedValueOnce({ result: [] })
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: [bob] })
    .mockResolvedValue({ result: [bob, changed] });

  await show(1, { popup: true });
  await act(async () => {
    void update(cast);
  });
  await act(async () => {
    void update({ ...cast, account: "bob" });
    void update({ ...cast, vote: { ...standard, aye: false } });
    pending.resolve({ result: [changed] });
    await vi.advanceTimersByTimeAsync(1200);
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(4);
  expect(context.allVotes).toEqual([bob, changed]);
});

it("stops after ten attempts when the index never reflects the new conviction", async () => {
  backendApi.fetch.mockResolvedValue({ result: [alice] });
  await show(1, { popup: true });
  const initial = context;

  await act(async () => {
    void update({ ...cast, vote: { ...standard, conviction: 3 } });
    await vi.advanceTimersByTimeAsync(2000);
  });

  expect(backendApi.fetch).toHaveBeenCalledTimes(11);
  expect(context).toBe(initial);
});

it("stops immediately when the first read already contains the submitted vote", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: [] })
    .mockResolvedValue({ result: [alice] });
  await show(1, { popup: true });

  await act(async () => {
    void update(cast);
    await vi.advanceTimersByTimeAsync(2000);
  });

  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(context.allVotes).toEqual([alice]);
});
