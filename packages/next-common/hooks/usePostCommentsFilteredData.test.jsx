// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CommentBehaviorProvider } from "next-common/context/post/commentBehavior";
import CommentVotesProvider from "next-common/context/post/commentVotes";
import { ReferendaVotesContext } from "next-common/context/referenda/votesContext";
import fetchBatchIdentities from "next-common/components/data/common/fetchBatchIdentities";
import { getAddressVotingBalance } from "next-common/utils/democracy/getAddressVotingBalance";
import { usePostCommentsFilteredData } from "./usePostCommentsFilteredData";

let commentsData, root, items, filterParams;
const api = {};
const noVote = () => null;
vi.mock("./usePostComments", () => ({
  usePostCommentsData: () => ({ commentsData }),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({}),
}));
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));
vi.mock("./useIsDVAddress", () => ({ useIsDVAddressFn: () => noVote }));
vi.mock("./usePostCommentsMerging", () => ({
  usePostCommentsMerging: () => [false, noVote],
}));
vi.mock("next-common/utils/address", () => ({ normalizeAddress: (a) => a }));
vi.mock("next-common/components/comment/filter/utils", () => ({
  useCommittedCommentFilterParams: () => [filterParams],
}));
vi.mock("next-common/components/comment/filter/sorter", () => ({
  defaultSortBy: "oldest",
}));
vi.mock("next-common/utils/democracy/getAddressVotingBalance", () => ({
  getAddressVotingBalance: vi.fn(),
}));
vi.mock("next-common/components/data/common/fetchBatchIdentities", () => ({
  default: vi.fn(),
}));

function Probe() {
  items = usePostCommentsFilteredData().commentsData.items;
  return null;
}
async function render(address) {
  commentsData = { items: [{ id: address, author: { address } }] };
  await act(async () => root.render(<Probe />));
}
beforeEach(() => {
  filterParams = { show_on_chain_identities_only: true };
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("ignores slow identity and balance lookups after a new comment list arrives", async () => {
  const balance = Promise.withResolvers();
  const identities = Promise.withResolvers();
  getAddressVotingBalance
    .mockReturnValueOnce(balance.promise)
    .mockResolvedValueOnce(7);
  fetchBatchIdentities
    .mockReturnValueOnce(identities.promise)
    .mockResolvedValueOnce({ bob: "Bob" });
  await render("alice");
  await render("bob");
  expect(getAddressVotingBalance).toHaveBeenLastCalledWith(api, "bob");
  expect(items).toMatchObject([{ id: "bob", balance: 7 }]);
  await act(async () => balance.resolve(3));
  expect(items).toMatchObject([{ id: "bob", balance: 7 }]);
  await act(async () => identities.resolve({ alice: "Alice" }));
  expect(items).toMatchObject([{ id: "bob", balance: 7 }]);
  expect(commentsData.items[0]).not.toHaveProperty("balance");
});

it("switches voter filtering and ranking without waiting for or repeating balance reads", async () => {
  filterParams = { show_voters_only: true, comments_sort_by: "most_votes" };
  commentsData = {
    items: ["alice", "bob"].map((address) => ({
      id: address,
      author: { address },
    })),
  };
  const pending = Promise.withResolvers();
  getAddressVotingBalance.mockReturnValue(pending.promise);
  fetchBatchIdentities.mockResolvedValue({});
  const openGov = { allVotes: [{ account: "alice", votes: 5 }] };
  const initial = {
    democracyVotes: {
      allVotes: [
        { account: "alice", votes: 2 },
        { account: "bob", votes: 7 },
      ],
    },
  };
  const store = configureStore({
    reducer: (state = initial, action) =>
      action.type === "clear"
        ? { ...state, democracyVotes: { allVotes: null } }
        : state,
  });
  function show(voteTagKind) {
    return act(async () =>
      root.render(
        <Provider store={store}>
          <CommentBehaviorProvider value={{ voteTagKind }}>
            <ReferendaVotesContext.Provider value={openGov}>
              <CommentVotesProvider>
                <Probe />
              </CommentVotesProvider>
            </ReferendaVotesContext.Provider>
          </CommentBehaviorProvider>
        </Provider>,
      ),
    );
  }
  await show("openGov");
  expect(items).toMatchObject([{ id: "alice", totalVotes: 5 }]);
  await show("democracy");
  expect(items).toMatchObject([
    { id: "bob", totalVotes: 7 },
    { id: "alice", totalVotes: 2 },
  ]);
  await act(async () => store.dispatch({ type: "clear" }));
  expect(items).toEqual([]);
  await act(async () => pending.resolve(42));
  expect(items).toEqual([]);
  expect(getAddressVotingBalance).toHaveBeenCalledTimes(2);
  expect(commentsData.items[0]).not.toHaveProperty("totalVotes");
});
