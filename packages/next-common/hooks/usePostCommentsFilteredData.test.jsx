// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import fetchBatchIdentities from "next-common/components/data/common/fetchBatchIdentities";
import { getAddressVotingBalance } from "next-common/utils/democracy/getAddressVotingBalance";
import { usePostCommentsFilteredData } from "./usePostCommentsFilteredData";

let commentsData, root, items;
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
vi.mock("./useAddressVotesData", () => ({
  useGetAddressVotesDataFn: () => noVote,
}));
vi.mock("./useIsDVAddress", () => ({ useIsDVAddressFn: () => noVote }));
vi.mock("./usePostCommentsMerging", () => ({
  usePostCommentsMerging: () => [false, noVote],
}));
vi.mock("next-common/utils/address", () => ({ normalizeAddress: (a) => a }));
vi.mock("next-common/components/comment/filter/utils", () => ({
  useCommittedCommentFilterParams: () => [
    { show_on_chain_identities_only: true },
  ],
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
