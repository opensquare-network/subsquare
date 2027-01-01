// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import myDemocracyVoting from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import { backendApi } from "next-common/services/nextApi";
import Page from "../../../../next/pages/democracy/referenda";

let api, address, root, host, store;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/services/list", () => ({
  fetchListWithOverviewSummary: vi.fn(),
}));
vi.mock("next-common/lib", () => ({ withCommonProps: (f) => f }));
vi.mock("next-common/utils/post", () => ({ getTitle: () => "" }));
vi.mock("next-common/components/layout/democracyLayout/referenda", () => ({
  default: ({ children }) => children,
}));
vi.mock("../../listTitleBar", () => ({ default: () => null }));
vi.mock("../../pagination/index.js", () => ({ default: () => null }));
vi.mock("../../emptyList", () => ({
  MaybeEmptyReferenda: ({ children }) => children,
}));
vi.mock("../styled", () => ({
  ListWrapper: "div",
  Wrapper: "div",
  Footer: "div",
  FooterWrapper: "div",
  HeadWrapper: "div",
  ContentWrapper: "div",
}));
vi.mock("../common", () => ({
  PostItemBanner: () => null,
  PostItemTitle: () => null,
  PostItemUser: () => null,
  PostItemTime: () => null,
  PostItemCommentCount: () => null,
  PostItemMalicious: () => null,
  PostItemAISummary: () => null,
  PostItemProposalMethod: () => null,
  PostItemVotesSummaryImpl: () => null,
}));
vi.mock("../../styled/layout/divider", () => ({ default: () => null }));
vi.mock("../../tags/state/democracy", () => ({
  DemocracyReferendumTag: () => null,
}));
vi.mock("../../styled/flex", () => ({ default: "div" }));
vi.mock("next-common/utils/democracy/result", () => ({
  getDemocracyStateArgs: () => null,
}));
vi.mock("../../democracy/referendum/referendumElapse.js", () => ({
  default: () => null,
}));
vi.mock("../myVoteMark/referenda/split", () => ({
  default: ({ vote }) => "split:" + vote.ayeBalance + "/" + vote.nayBalance,
}));
vi.mock("../myVoteMark/referenda/casting", () => ({
  default: ({ vote, delegations }) =>
    "direct:" + [vote.aye, vote.balance, delegations.votes].join("/"),
}));
vi.mock("../myVoteMark/referenda/delegating", () => ({
  default: ({ vote }) =>
    "delegated:" + [vote.aye, vote.balance, vote.conviction].join("/"),
}));

const number = (value) => ({ toNumber: () => value });
const prior = [number(0), "0"];
const direct = (balance = 5) => ({
  isDirect: true,
  asDirect: {
    prior,
    delegations: { votes: 20, capital: 10 },
    votes: [
      [number(0), { isSplit: true, asSplit: { aye: balance, nay: 3 } }],
      ...[1, 2, 3].map((i) => [
        number(i),
        {
          isStandard: true,
          asStandard: {
            balance,
            vote: { isAye: false, conviction: number(1) },
          },
        },
      ]),
    ],
  },
});
const delegated = {
  isDelegating: true,
  asDelegating: {
    prior,
    target: "Charlie",
    balance: 80,
    conviction: number(2),
  },
};
const started = (i) => ({ referendumIndex: i, state: "Started" });
const ended = { referendumIndex: 2, state: "Executed" };
function node() {
  const stop = vi.fn();
  const votingOf = vi.fn().mockResolvedValue(stop);
  const referendumInfoOf = vi
    .fn()
    .mockResolvedValue({ toJSON: () => ({ ongoing: {} }) });
  return {
    query: { democracy: { votingOf, referendumInfoOf } },
    stop,
    votingOf,
    referendumInfoOf,
  };
}
async function show(...items) {
  await act(async () =>
    root.render(
      <Provider store={store}>
        <Page posts={{ items, total: items.length }} />
      </Provider>,
    ),
  );
}
const emit = (data, call = 0) =>
  act(async () => api.votingOf.mock.calls[call][1](data));
const retry = () => act(async () => host.querySelector("button").click());
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  host = document.createElement("div");
  root = createRoot(host);
  address = "Alice";
  api = node();
  store = configureStore({ reducer: { myDemocracyVoting } });
  backendApi.fetch.mockResolvedValue({ result: { items: [] } });
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
it("skips an empty page, finished referenda and disconnected accounts", async () => {
  await show(ended);
  await show();
  await show({ state: "Started" });
  expect(api.votingOf).not.toHaveBeenCalled();
  address = null;
  await show(started(0));
  expect(api.votingOf).not.toHaveBeenCalled();
});
it("shares one subscription across rows and pages without loading My Votes details or posts", async () => {
  await show(started(0), ended, started(1), started(9));
  await emit(direct());
  expect(host.textContent).toBe("split:5/3direct:false/5/20");
  expect(api.referendumInfoOf).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(store.getState().myDemocracyVoting.status).toBe("idle");
  await show(started(3));
  expect(host.textContent).toBe("direct:false/5/20");
  await emit(direct(12));
  expect(host.textContent).toBe("direct:false/12/20");
  expect(api.votingOf).toHaveBeenCalledOnce();
  await show(ended);
  vi.runOnlyPendingTimers();
  expect(api.stop).toHaveBeenCalledOnce();
  await emit(direct(13));
  expect(host.textContent).toBe("");
});
it("reads the target once per delegated update and uses the delegator's balance and conviction", async () => {
  await show(started(1), started(3));
  api.votingOf.mockResolvedValueOnce(direct());
  await emit(delegated);
  expect(host.textContent).toBe("delegated:false/80/2".repeat(2));
  await show(started(0));
  expect(host.textContent).toBe("split:5/3");
  expect(api.votingOf.mock.calls.map(([a]) => a)).toEqual(["Alice", "Charlie"]);
  api.votingOf.mockResolvedValueOnce(delegated);
  await emit({ ...delegated });
  expect(host.textContent).toBe("");
  expect(api.votingOf).toHaveBeenCalledTimes(3);
  expect(api.referendumInfoOf).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
});
it("retries a failed subscription and then only the failed target lookup", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  api.votingOf.mockRejectedValueOnce(new Error("offline"));
  await show(started(1));
  expect(host.textContent).toContain("Failed to subscribe");
  await emit(direct(3));
  expect(host.textContent).toContain("Failed to subscribe");
  await retry();
  await emit(direct(4));
  expect(host.textContent).toBe("");
  api.votingOf.mockRejectedValueOnce(new Error("target unavailable"));
  await emit(delegated, 1);
  expect(host.textContent).toContain("Retry");
  api.votingOf.mockResolvedValueOnce(direct());
  await retry();
  expect(host.textContent).toBe("delegated:false/80/2");
  expect(api.votingOf.mock.calls.map(([a]) => a)).toEqual([
    "Alice",
    "Alice",
    "Charlie",
    "Charlie",
  ]);
});
it("ignores an old target response after switching back to direct voting", async () => {
  const pending = Promise.withResolvers();
  await show(started(1));
  api.votingOf.mockReturnValueOnce(pending.promise);
  await emit(delegated);
  await emit(direct(6));
  await act(async () => pending.resolve(direct()));
  expect(host.textContent).toBe("direct:false/6/20");
  expect(api.referendumInfoOf).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("keeps valid marks when another vote has an unknown type", async () => {
  await show(started(0), started(1));
  const data = direct();
  data.asDirect.votes[1][1] = { toJSON: () => ({}) };
  await emit(data);
  expect(host.textContent).toBe("split:5/3");
});

it("discards stale target reads, callbacks and handles across accounts and nodes", async () => {
  const target = Promise.withResolvers(),
    handle = Promise.withResolvers();
  api.votingOf
    .mockReturnValueOnce(handle.promise)
    .mockReturnValueOnce(target.promise);
  await show(started(1));
  await emit(delegated);
  address = "Bob";
  await show(started(1));
  vi.runOnlyPendingTimers();
  await emit(direct(7), 2);
  await act(async () => {
    target.resolve(direct());
    handle.resolve(api.stop);
  });
  await emit(direct(3));
  expect(host.textContent).toBe("direct:false/7/20");
  expect(api.stop).toHaveBeenCalledOnce();
  const old = api;
  api = node();
  await show(started(1));
  expect(host.textContent).toBe("");
  await act(async () => old.votingOf.mock.calls[2][1](direct(3)));
  expect(host.textContent).toBe("");
  await emit(direct(8));
  expect(host.textContent).toBe("direct:false/8/20");
});
