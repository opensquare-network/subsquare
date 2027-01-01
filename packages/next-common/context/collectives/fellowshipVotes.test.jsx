// @vitest-environment jsdom
import React, { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import { backendApi } from "next-common/services/nextApi";
import { CommentBehaviorProvider } from "next-common/context/post/commentBehavior";
import CommentVotesProvider from "next-common/context/post/commentVotes";
import { useAddressVotesData } from "next-common/hooks/useAddressVotesData";
import Aye from "next-common/components/pages/components/fellowship/referendum/sidebar/tally/aye";
import Nay from "next-common/components/pages/components/fellowship/referendum/sidebar/tally/nay";
import EligibleVoters from "next-common/components/pages/components/fellowship/referendum/sidebar/tally/eligibleVoters";
import { MyVote } from "next-common/components/collectives/referenda/myCollectiveVote";
import FellowshipVotesProvider, {
  useFellowshipVotesContext,
} from "./fellowshipVotes";

let api, apiError, index, timeline, root, container, context, pallet, trackId;
const alice = encodeAddress(new Uint8Array(32).fill(1), 0);
const account = encodeAddress(alice, 42);
const bob = encodeAddress(new Uint8Array(32).fill(2));
const final = { name: "Rejected", indexer: { blockHeight: 42 } };
const aye = { referendumIndex: 0, account, isAye: true, votes: 7 };
const empty = { allAye: [], allNay: [] };

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));
vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ referendumIndex: index }),
  useTimelineData: () => timeline,
}));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: () => api,
  useConditionalContextApiError: () => apiError,
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => alice,
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useRankedCollectivePallet: () => pallet,
}));
vi.mock("next-common/context/post/gov2/track", () => ({
  useTrack: () => ({ id: trackId }),
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCardDetail: "section",
}));
vi.mock("next-common/components/myvotes/styled", () => ({ Title: "b" }));
vi.mock("next-common/components/common/withAddress", () => ({
  default: "section",
}));
vi.mock("next-common/components/profile/votingHistory/common", () => ({
  Aye: () => "Yes",
  Nay: () => "No",
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => value,
}));
vi.mock("next-common/components/referenda/tally/styled", () => ({
  BorderedRow: "div",
  Header: "b",
  Value: "span",
}));
vi.mock("next-common/components/democracy/referendum/votesCount", () => ({
  default: ({ children }) => `(${children})`,
}));
vi.mock("next-common/assets/imgs/icons/aye.svg", () => ({
  default: () => null,
}));
vi.mock("next-common/assets/imgs/icons/nay.svg", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/pages/components/gov2/sidebar/tally/styled",
  () => ({ Button: "button" }),
);
vi.mock("next-common/lib/dynamic/popup", async () => {
  const { default: Popup } = await import(
    "next-common/components/pages/components/fellowship/referendum/sidebar/tally/eligibleVoters/popup"
  );
  return { default: () => Popup };
});
vi.mock("next-common/components/popup/wrapper/Popup", () => ({
  default: ({ children, onClose }) => (
    <aside>
      {children}
      <button onClick={onClose}>Close</button>
    </aside>
  ),
}));
vi.mock("next-common/components/popup/noDataStatusBox", () => ({
  default: ({ text }) => text,
}));
vi.mock("next-common/components/styled/containers/greyPanel", () => ({
  GreyPanel: "div",
}));
vi.mock(
  "next-common/components/pages/components/fellowship/referendum/sidebar/tally/eligibleVoters/voted",
  () => ({
    default: ({ votedMembers, isLoading }) =>
      isLoading ? "loading" : `voted:${votedMembers.map((m) => m.votes)}`,
  }),
);
vi.mock(
  "next-common/components/pages/components/fellowship/referendum/sidebar/tally/eligibleVoters/unVoted",
  () => ({
    default: ({ unVotedMembers }) =>
      `remaining:${unVotedMembers.map((m) => m.votes)}`,
  }),
);

function connect() {
  const voting = vi.fn();
  voting.entries = vi.fn().mockResolvedValue([]);
  const members = { entries: vi.fn().mockResolvedValue([]) };
  api = { query: { fellowshipCollective: { voting, members } } };
  return { voting, members };
}

function entry(poll, address, isAye, votes) {
  return [
    { args: [{ toNumber: () => poll }, address] },
    {
      isSome: votes != null,
      unwrap: () => ({
        isAye,
        [isAye ? "asAye" : "asNay"]: { toNumber: () => votes },
      }),
    },
  ];
}

function member(address, rank) {
  return [
    { args: [address] },
    { isSome: true, unwrap: () => ({ rank: { toNumber: () => rank } }) },
  ];
}

function Comment() {
  context = useFellowshipVotesContext();
  const vote = useAddressVotesData().getProposerVote?.(account);
  return vote ? `proposer:${vote.votes}` : null;
}

function Sidebar({ personal }) {
  return (
    <>
      <Aye value={15} />
      <Nay value={10} />
      <EligibleVoters />
      {personal && <MyVote />}
    </>
  );
}

async function show(
  poll,
  { personal = false, sidebar = true, strict = false } = {},
) {
  index = poll;
  const page = (
    <FellowshipVotesProvider>
      <CommentBehaviorProvider value={{ voteTagKind: "fellowship" }}>
        <CommentVotesProvider>
          <Comment />
          {sidebar && <Sidebar personal={personal} />}
        </CommentVotesProvider>
      </CommentBehaviorProvider>
    </FellowshipVotesProvider>
  );
  await act(async () =>
    root.render(strict ? <StrictMode>{page}</StrictMode> : page),
  );
}

async function click(selector = "button") {
  await act(async () => container.querySelector(selector).click());
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  api = apiError = null;
  pallet = "fellowshipCollective";
  trackId = 2;
  timeline = [];
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("includes rank 3 and excludes rank 2 from Kill Switch eligible voters", async () => {
  trackId = 41;
  const { members } = connect();
  members.entries.mockResolvedValue([member(alice, 2), member(bob, 3)]);

  await show(0);
  await click();

  const popup = container.querySelector("aside");
  expect(popup.textContent).toContain("rank >= 3 can vote");
  expect(popup.textContent).toContain("remaining:1");
});

it("shares the final server read with late sidebars, comments, finished My Vote and the popup", async () => {
  timeline = [final];
  backendApi.fetch.mockResolvedValue({ result: [aye] });
  await show(0, { sidebar: false, strict: true });
  expect(container.textContent).toBe("proposer:7");
  expect(context.votes.allAye).toEqual([
    { ...aye, address: account, pollIndex: 0 },
  ]);

  const { voting, members } = connect();
  members.entries.mockResolvedValue([member(alice, 2), member(bob, 3)]);
  timeline = [{ ...final }];
  await show(0, { personal: true, strict: true });
  expect(container.textContent).toContain("Aye(1)15Nay(0)10");
  expect(container.textContent).toContain("My VoteYes7");
  expect(members.entries).not.toHaveBeenCalled();
  await click();
  expect(container.textContent).toContain("voted:7remaining:3");
  expect(members.entries).toHaveBeenCalledOnce();
  await click("aside button");
  await click();
  expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
    "fellowship/referenda/0/votes",
    {},
    { signal: expect.any(AbortSignal) },
  );
  expect(voting.entries).not.toHaveBeenCalled();
  expect(voting).not.toHaveBeenCalled();
});

it("waits for the selected API, filters voting entries and ignores stale reads after an API or finality change", async () => {
  await show(0);
  expect(context).toMatchObject({ votes: empty, isLoading: true });
  expect(container.textContent).toContain("Aye15Nay10");
  const old = Promise.withResolvers();
  const first = connect();
  first.voting.entries.mockReturnValue(old.promise);
  await show(0);
  await click();
  expect(first.members.entries).not.toHaveBeenCalled();
  const current = connect();
  current.voting.entries.mockResolvedValue([
    entry(0, account, true, 5),
    entry(0, bob, false, 4),
    entry(1, bob, true, 9),
    entry(0, alice, true, null),
  ]);
  await show(0);
  expect(context.votes).toEqual({
    allAye: [{ address: account, pollIndex: 0, isAye: true, votes: 5 }],
    allNay: [{ address: bob, pollIndex: 0, isAye: false, votes: 4 }],
  });
  expect(current.voting.entries).toHaveBeenCalledExactlyOnceWith(0);
  expect(backendApi.fetch).not.toHaveBeenCalled();
  timeline = [final];
  const response = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(response.promise);
  await show(0);
  await act(async () => old.resolve([entry(0, account, true, 99)]));
  expect(context).toMatchObject({ votes: empty, isLoading: true });
  expect(container.textContent).not.toContain("proposer:");
  await act(async () => response.resolve({ result: [aye] }));
  expect(container.textContent).toContain("proposer:7");
});

it("keeps the live address subscription until voting finishes, including approval before execution", async () => {
  const { voting } = connect();
  const stop = vi.fn();
  voting.mockResolvedValue(stop);
  await show(0, { personal: true });
  expect(voting).toHaveBeenCalledExactlyOnceWith(
    0,
    alice,
    expect.any(Function),
  );
  const publish = voting.mock.calls[0][2];
  act(() => publish(entry(0, alice, false, 4)[1]));
  expect(container.textContent).toContain("My VoteNo4");
  timeline = [{ name: "Approved", indexer: { blockHeight: 41 } }];
  const historical = connect();
  historical.voting.entries.mockResolvedValue([entry(0, account, true, 3)]);
  await show(0, { personal: true });
  expect(stop).toHaveBeenCalledOnce();
  expect(historical.voting).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(container.textContent).toContain("My VoteYes3");
});

it("clears a previous poll and settles only the current rejection", async () => {
  timeline = [final];
  const old = Promise.withResolvers();
  const current = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: [aye] })
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(current.promise);
  await show(null);
  expect(backendApi.fetch).not.toHaveBeenCalled();
  await show(0, { personal: true });
  await show(1, { personal: true });
  await show(0, { personal: true });
  await act(async () => old.reject(new Error("old")));
  expect(context).toMatchObject({
    votes: empty,
    isLoading: true,
    failed: false,
  });
  expect(container.textContent).not.toContain("My Vote");
  await act(async () => current.reject(new Error("offline")));
  expect(context).toMatchObject({
    votes: empty,
    isLoading: false,
    failed: true,
  });
  await click();
  expect(container.textContent).toContain("Votes are unavailable");
});

it("never shows stale popup members on a new poll or a rejected chain read", async () => {
  const { voting, members } = connect();
  const old = Promise.withResolvers();
  members.entries
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce([member(bob, 2)]);
  await show(1);
  await click();
  await show(2);
  await act(async () => old.resolve([member(alice, 5)]));
  expect(container.textContent).toContain("remaining:1");
  voting.entries.mockRejectedValueOnce(new Error("offline"));
  await show(3);
  expect(context).toMatchObject({
    votes: empty,
    isLoading: false,
    failed: true,
  });
  expect(container.textContent).toContain("Votes are unavailable");
  expect(members.entries).toHaveBeenCalledTimes(2);
});

it("reads Ambassador votes and members from its own pallet even for a finished poll", async () => {
  timeline = [final];
  pallet = "ambassadorCollective";
  const { voting, members } = connect();
  const ambassador = {
    voting: {
      entries: vi.fn().mockResolvedValue([entry(0, account, true, 7)]),
    },
    members: { entries: vi.fn().mockResolvedValue([member(alice, 2)]) },
  };
  api.query.ambassadorCollective = ambassador;
  await show(0, { personal: true });
  expect(container.textContent).toContain("My VoteYes7");
  expect(ambassador.members.entries).not.toHaveBeenCalled();
  await click();
  expect(container.textContent).toContain("voted:7");
  expect(ambassador.voting.entries).toHaveBeenCalledExactlyOnceWith(0);
  expect(ambassador.members.entries).toHaveBeenCalledOnce();
  expect(voting.entries).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(members.entries).not.toHaveBeenCalled();
});
