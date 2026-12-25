import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DemocracyVotesContext } from "next-common/context/democracy/referenda/votesContext";
import { deriveVotes } from "next-common/utils/democracy/votes/derive";
import { memoize } from "lodash-es";
import { ReferendaVotesContext } from "next-common/context/referenda/votesContext";
import {
  FellowshipVotesContext,
  emptyFellowshipVotes,
} from "next-common/context/collectives/fellowshipVotesContext";
import {
  getNestedVotes,
  flattenGroups,
} from "next-common/utils/gov2/votes/derive";
import { encodeAddress } from "@polkadot/util-crypto";
import { CommentBehaviorProvider } from "next-common/context/post/commentBehavior";
import CommentVotesProvider from "next-common/context/post/commentVotes";
import VoteTag from "next-common/components/comment/voteTag";
import { useGetAddressVotesDataFn } from "./useAddressVotesData";

let tooltip, author;
const democracyData = memoize(deriveVotes);
vi.mock("next-common/utils", async () => ({
  ...(await import("next-common/utils/isSameAddress")),
  cn: () => "tag",
}));
vi.mock("next-common/components/comment/context", () => ({
  useComment: () => ({ author, proposer: "bob" }),
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ content, children }) => {
    tooltip = content;
    return children;
  },
}));
vi.mock(
  "next-common/components/comment/voteTag/referendaVoteTag/standardVoteTooltipContent",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/comment/voteTag/referendaVoteTag/splitVoteTooltipContent",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/comment/voteTag/referendaVoteTag/splitAbstainTooltipContent",
  () => ({ default: () => null }),
);

const contextVotes = memoize((allVotes) => {
  const nestedVotes = getNestedVotes(allVotes);
  return { allVotes, nestedVotes, allNestedVotes: flattenGroups(nestedVotes) };
});

function lookup(
  voteTagKind,
  { openGov, fellowship = emptyFellowshipVotes, democracyVotes },
  address = "alice",
) {
  author = { address };
  tooltip = null;
  let getVote;
  function Probe() {
    getVote = useGetAddressVotesDataFn();
    return null;
  }
  const markup = renderToStaticMarkup(
    <CommentBehaviorProvider value={{ voteTagKind }}>
      <ReferendaVotesContext.Provider
        value={openGov && contextVotes(openGov.allVotes)}
      >
        <FellowshipVotesContext.Provider value={{ votes: fellowship }}>
          <DemocracyVotesContext.Provider
            value={democracyVotes && democracyData(democracyVotes.allVotes)}
          >
            <CommentVotesProvider>
              <Probe />
              <VoteTag />
              <VoteTag />
            </CommentVotesProvider>
          </DemocracyVotesContext.Provider>
        </FellowshipVotesContext.Provider>
      </ReferendaVotesContext.Provider>
    </CommentBehaviorProvider>,
  );
  return { getVote, markup };
}

const direct = { account: "alice", aye: true, isStandard: true, votes: 7 };
const delegation = {
  account: "bob",
  target: "alice",
  isDelegating: true,
  votes: 3,
  balance: 3,
};
const duplicate = { ...direct, votes: 4 };

it("prefers the first nested OpenGov vote and falls back to the first raw vote", () => {
  const { getVote, markup } = lookup("openGov", {
    openGov: {
      allVotes: [
        direct,
        duplicate,
        delegation,
        { ...delegation, target: "someone" },
      ],
    },
  });
  expect(getVote("alice")).toMatchObject({ votes: 7, totalVotes: "10" });
  expect(markup).toContain("Aye");
  expect(tooltip.props.vote).toBe(getVote("alice"));
  expect(getVote("bob")).toBe(delegation);
  expect(getVote("unknown")).toBeUndefined();
});

it("uses the first raw Democracy vote even when both sources have votes", () => {
  const { getVote } = lookup("democracy", {
    openGov: { allVotes: [direct] },
    democracyVotes: { allVotes: [duplicate, direct, delegation] },
  });
  expect(getVote("alice")).toBe(duplicate);
  expect(tooltip.props.vote).toBe(duplicate);
  expect(tooltip.props.nestedVotes.allAye[0].totalVotes).toBe("7");
});

it.each([
  ["openGov", "openGov"],
  ["democracy", "democracyVotes"],
])(
  "shares and replaces the %s index when its votes change or clear",
  (kind, source) => {
    const allVotes = [direct];
    const { getVote } = lookup(kind, { [source]: { allVotes } });
    expect(lookup(kind, { [source]: { allVotes } }).getVote).toBe(getVote);
    expect(
      lookup(kind, { [source]: { allVotes: [duplicate] } }).getVote("alice")
        .votes,
    ).toBe(4);
    for (const empty of [null, []]) {
      const cleared = lookup(kind, { [source]: { allVotes: empty } });
      expect(cleared.getVote("alice")).toBeUndefined();
      expect(cleared.markup).toBe("");
    }
  },
);

it("keeps split parts in input order and limits split abstain to OpenGov", () => {
  const key = new Uint8Array(32).fill(1);
  const address = encodeAddress(key, 0);
  const parts = [
    { account: address, aye: false, isSplit: true },
    { account: encodeAddress(key, 42), aye: true, isSplit: true },
  ];
  const allVotes = [parts[0], delegation, parts[1]];
  const { getVote, markup } = lookup(
    "democracy",
    { democracyVotes: { allVotes } },
    address,
  );
  expect(markup).toContain("Split");
  expect(getVote(encodeAddress(key, 2))).toBeUndefined();
  expect(tooltip.props.votes).toEqual(parts);
  const abstain = [{ account: "alice", isSplitAbstain: true, isAbstain: true }];
  expect(
    lookup("openGov", { openGov: { allVotes: abstain } }).markup,
  ).toContain("SplitAbstain");
  expect(
    lookup("democracy", { democracyVotes: { allVotes: abstain } }).markup,
  ).toBe("");
});

it("uses the Fellowship proposer for tags only, with aye before nay", () => {
  const votes = {
    allAye: [{ address: "bob", isAye: true, votes: 3 }],
    allNay: [
      { address: "bob", isAye: false },
      { address: "alice", isAye: false },
    ],
  };
  const { getVote, markup } = lookup("fellowship", {
    fellowship: votes,
  });
  expect(getVote("alice")).toBeNull();
  expect(markup).toContain("Aye");
  expect(tooltip).toBe("Votes: 3");
  expect(
    lookup("fellowship", { fellowship: { ...votes, allAye: [] } }).markup,
  ).toContain("Nay");
  expect(lookup("fellowship", {}).markup).toBe("");
});

it("does not subscribe or show a vote for Ambassador and other discussions", () => {
  const { getVote, markup } = lookup(null, {
    fellowship: { allAye: [{ address: "bob", isAye: true }], allNay: [] },
  });
  expect(getVote("alice")).toBeNull();
  expect(markup).toBe("");
});
