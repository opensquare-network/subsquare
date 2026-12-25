// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Deferred } from "next-common/utils/deferred";
import { backendApi } from "next-common/services/nextApi";
import myDemocracyVoting from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import useSubMyDemocracyVoting from "./index";
import VotingError from "../votingError";

let api, address, root, store, retry;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

function Reader() {
  retry = useSubMyDemocracyVoting();
  return null;
}

async function show(account, source, copies = 1) {
  address = account;
  api = source;
  await act(async () =>
    root.render(
      <Provider store={store}>
        {copies > 0 && <Reader />}
        {copies > 1 && <Reader />}
      </Provider>,
    ),
  );
}

function node() {
  const stop = vi.fn();
  const votingOf = vi.fn().mockResolvedValue(stop);
  const referendumInfoOf = vi
    .fn()
    .mockResolvedValue({ toJSON: () => ({ ongoing: {} }) });
  return {
    query: { democracy: { votingOf, referendumInfoOf } },
    votingOf,
    stop,
  };
}

const number = (value) => ({ toNumber: () => value });
const prior = [number(5), "70"];
const direct = (balance) => ({
  isDirect: true,
  asDirect: {
    prior,
    delegations: { votes: "20", capital: "10" },
    votes: [[number(0), { isSplit: true, asSplit: { aye: balance, nay: 0 } }]],
  },
});
const delegated = {
  isDelegating: true,
  asDelegating: {
    prior,
    target: "Charlie",
    balance: "80",
    conviction: number(2),
  },
};
const posts = {
  result: {
    items: [{ referendumIndex: 0, title: "Vote", _id: 1, content: "body" }],
  },
};
const current = () => store.getState().myDemocracyVoting.voting;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  store = configureStore({ reducer: { myDemocracyVoting } });
  root = createRoot(document.createElement("div"));
  backendApi.fetch.mockResolvedValue(posts);
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("discards a slow account result even after returning to that account", async () => {
  const source = node();
  const pending = new Deferred();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  await show("Alice", source);
  const old = source.votingOf.mock.calls[0][1](direct(1));
  await show("Bob", source);
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  await source.votingOf.mock.calls[1][1](direct(2));
  expect(current().votes[0].vote.ayeBalance).toBe("2");
  await show("Alice", source);
  expect(current()).toBeNull();
  await source.votingOf.mock.calls[2][1](direct(3));
  pending.resolve(posts);
  await old;
  expect(current().votes[0].vote.ayeBalance).toBe("3");
});

it("applies only the newest snapshot from one subscription", async () => {
  const source = node();
  await show("Alice", source);
  const emit = source.votingOf.mock.calls[0][1];
  const pending = new Deferred();
  source.votingOf.mockReturnValueOnce(pending.promise);
  const old = emit(delegated);
  await emit(direct(10));
  pending.resolve(delegated);
  await old;
  expect(current()).toMatchObject({
    isDirect: true,
    prior: { unlockAt: 5, balance: "70" },
    delegations: { votes: "20", capital: "10" },
  });
});

it("stops late handles after switching nodes and ignores callbacks after disconnect", async () => {
  const first = node();
  const second = node();
  const handle = new Deferred();
  first.votingOf.mockReturnValueOnce(handle.promise);
  await show("Alice", first);
  await first.votingOf.mock.calls[0][1](direct(1));
  await show("Alice", second);
  expect(current()).toBeNull();
  await act(async () => handle.resolve(first.stop));
  expect(first.stop).toHaveBeenCalledTimes(1);
  await second.votingOf.mock.calls[0][1](direct(2));
  await show(null, null);
  await second.votingOf.mock.calls[0][1](direct(3));
  expect(current()).toBeNull();
  expect(second.stop).toHaveBeenCalledTimes(1);
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it("shares a subscription until the last reader leaves, including a delayed handle", async () => {
  const source = node();
  const handle = new Deferred();
  source.votingOf.mockReturnValue(handle.promise);
  await show("Alice", source, 2);
  expect(source.votingOf).toHaveBeenCalledTimes(1);
  await source.votingOf.mock.calls[0][1](direct(1));
  await show("Alice", source);
  expect(current().isDirect).toBe(true);
  await show("Alice", source, 0);
  await act(async () => handle.resolve(source.stop));
  expect(source.stop).toHaveBeenCalledTimes(1);
  expect(current()).toBeNull();
});

it("reuses the target's enriched votes and fetches posts only once", async () => {
  const source = node();
  await show("Alice", source);
  source.votingOf.mockResolvedValueOnce(direct(40));
  await source.votingOf.mock.calls[0][1](delegated);
  expect(source.votingOf).toHaveBeenLastCalledWith("Charlie");
  expect(current()).toMatchObject({
    isDelegating: true,
    target: "Charlie",
    balance: "80",
    conviction: 2,
    delegatedVotes: [
      {
        referendumIndex: 0,
        vote: { isSplit: true, ayeBalance: "40", nayBalance: "0" },
        referendumInfo: { ongoing: {} },
      },
    ],
  });
  expect(current().delegatedVotes[0].post).toEqual({
    referendumIndex: 0,
    title: "Vote",
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);
});

it("recovers after a failed enrichment and cleans up after a rejected subscription", async () => {
  const source = node();
  vi.spyOn(console, "error").mockImplementation(() => {});
  source.votingOf.mockRejectedValueOnce(new Error("offline"));
  await show("Alice", source);
  await source.votingOf.mock.calls[0][1](direct(1));
  expect(current()).toBeNull();
  await show("Bob", source);
  const emit = source.votingOf.mock.calls[1][1];
  await emit(direct(1));
  backendApi.fetch.mockRejectedValueOnce(new Error("unavailable"));
  await emit(direct(2));
  // New chain data remains authoritative even if its title is unavailable.
  expect(current().votes[0].vote.ayeBalance).toBe("2");
  expect(status()).toBe("postsFailed");
  await emit(direct(3));
  expect(current().votes[0].vote.ayeBalance).toBe("3");
});

const status = () => store.getState().myDemocracyVoting.status;
it("retries a rejected subscription once with two readers and ignores its old callback", async () => {
  const source = node();
  source.votingOf.mockRejectedValueOnce(new Error("offline"));
  await show("Alice", source, 2);
  expect(status()).toBe("subscriptionFailed");
  const old = source.votingOf.mock.calls[0][1];
  await act(async () => {
    retry();
    retry();
  });
  expect(source.votingOf).toHaveBeenCalledTimes(2);
  await source.votingOf.mock.calls[1][1](direct(10));
  await old(direct(1));
  expect(current().votes[0].vote.ayeBalance).toBe("10");
  expect(status()).toBe("ready");
  await show("Alice", source, 0);
  expect(source.stop).toHaveBeenCalledOnce();
});

it("retries only missing details and keeps confirmed cancellations distinct", async () => {
  const source = node();
  const query = source.query.democracy.referendumInfoOf;
  query
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ toJSON: () => null });
  const voting = direct(12);
  voting.asDirect.votes.push([number(2), voting.asDirect.votes[0][1]]);
  await show("Alice", source);
  await source.votingOf.mock.calls[0][1](voting);
  expect(status()).toBe("detailsFailed");
  expect(current().votes[0].referendumInfo).toBeNull();
  expect(current().votes[1].referendumInfo).toBeUndefined();
  expect(current().votes[1].post.title).toBe("Vote");
  await retry();
  expect(status()).toBe("ready");
  expect(query.mock.calls.map(([index]) => index)).toEqual([0, 2, 0]);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(source.votingOf).toHaveBeenCalledOnce();
});

it("keeps delegated votes on a post error and retries without repeating chain reads", async () => {
  const source = node();
  backendApi.fetch.mockResolvedValueOnce({ error: { status: 503 } });
  await show("Alice", source);
  source.votingOf.mockResolvedValueOnce(direct(4));
  await source.votingOf.mock.calls[0][1](delegated);
  expect(status()).toBe("postsFailed");
  expect(current().delegatedVotes[0].vote.ayeBalance).toBe("4");
  await retry();
  expect(current().delegatedVotes[0].post.title).toBe("Vote");
  expect(source.votingOf).toHaveBeenCalledTimes(2);
  expect(source.query.democracy.referendumInfoOf).toHaveBeenCalledOnce();
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it("settles an empty account without requesting details", async () => {
  const source = node();
  await show("Alice", source);
  const empty = direct(0);
  empty.asDirect.votes = [];
  await source.votingOf.mock.calls[0][1](empty);
  expect(status()).toBe("ready");
  expect(current().votes).toEqual([]);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("discards a slow retry when the subscription emits a newer snapshot", async () => {
  const source = node();
  await show("Alice", source);
  const emit = source.votingOf.mock.calls[0][1];
  backendApi.fetch.mockRejectedValueOnce(new Error("timeout"));
  await emit(direct(4));
  const old = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(old.promise);
  const first = retry();
  await emit(direct(9));
  old.resolve(posts);
  await first;
  expect(current().votes[0].vote.ayeBalance).toBe("9");
  expect(status()).toBe("ready");
});

it("retries the target lookup on the existing subscription", async () => {
  const source = node();
  await show("Alice", source);
  source.votingOf
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(direct(6));
  await source.votingOf.mock.calls[0][1](delegated);
  expect(status()).toBe("detailsFailed");
  await retry();
  expect(current().delegatedVotes[0].vote.ayeBalance).toBe("6");
  expect(source.votingOf.mock.calls.map((args) => args[0])).toEqual([
    "Alice",
    "Charlie",
    "Charlie",
  ]);
});

it("replaces an error with a working subscription from the retry button", async () => {
  const source = node();
  source.votingOf.mockRejectedValueOnce(new Error("offline"));
  const host = document.createElement("div");
  act(() => root.unmount());
  root = createRoot(host);
  address = "Alice";
  api = source;
  function Notice() {
    const refresh = useSubMyDemocracyVoting();
    return <VotingError retry={refresh} />;
  }
  await act(async () =>
    root.render(
      <Provider store={store}>
        <Notice />
      </Provider>,
    ),
  );
  expect(host.textContent).toContain("Failed to subscribe");
  await act(async () => host.querySelector("button").click());
  expect(host.textContent).toBe("");
  await act(async () => source.votingOf.mock.calls[1][1](direct(5)));
  expect(status()).toBe("ready");
});

it("can recover when voting storage becomes available on the current API", async () => {
  const source = node();
  delete source.query.democracy.votingOf;
  await show("Alice", source);
  expect(status()).toBe("subscriptionFailed");
  source.query.democracy.votingOf = source.votingOf;
  await retry();
  await source.votingOf.mock.calls[0][1](direct(0));
  expect(status()).toBe("ready");
});
