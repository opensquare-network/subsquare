import React, { useContext } from "react";
import { createSelector } from "@reduxjs/toolkit";
import { useSelector } from "react-redux";
import { memoize } from "lodash-es";
import {
  AddressVotesProvider,
  emptyVotesLookup,
} from "next-common/hooks/useAddressVotesData";
import { ReferendaVotesContext } from "next-common/context/referenda/votesContext";
import * as democracy from "next-common/store/reducers/democracy/votes/selectors";
import { useFellowshipVotesContext } from "next-common/context/collectives/fellowshipVotesContext";
import { isSameAddress } from "next-common/utils/isSameAddress";
import { useCommentBehavior } from "./commentBehavior";

function firstVoteByAddress(key, ...groups) {
  const index = new Map();
  for (const votes of groups) {
    for (const vote of votes || []) {
      const address = vote[key];
      if (address && !index.has(address)) index.set(address, vote);
    }
  }
  return (address) => index.get(address);
}

function referendumLookup(allVotes, nestedVotes, preferredVotes) {
  return {
    getVote: firstVoteByAddress("account", preferredVotes, allVotes),
    nestedVotes,
    // Only split tooltips need every matching vote, including other SS58 formats.
    getSplitVotes: memoize((address) =>
      (allVotes || []).filter((vote) => isSameAddress(vote.account, address)),
    ),
  };
}

const openGovLookup = createSelector(
  (votes) => votes.allVotes,
  (votes) => votes.nestedVotes,
  (votes) => votes.allNestedVotes,
  referendumLookup,
);
const democracyLookup = createSelector(
  democracy.allVotesSelector,
  democracy.nestedVotesSelector,
  referendumLookup,
);
const fellowshipLookup = createSelector(
  (votes) => votes.allAye,
  (votes) => votes.allNay,
  (allAye, allNay) => ({
    ...emptyVotesLookup,
    getProposerVote: firstVoteByAddress("address", allAye, allNay),
  }),
);

function FellowshipCommentVotes({ children }) {
  const { votes } = useFellowshipVotesContext();
  return (
    <AddressVotesProvider value={fellowshipLookup(votes)}>
      {children}
    </AddressVotesProvider>
  );
}

const noVotes = () => emptyVotesLookup;

function SelectedVotes({ voteTagKind, children }) {
  // Keep the comment subtree mounted when the source changes so ongoing
  // balance and identity lookups can finish without starting over.
  const votes = useContext(ReferendaVotesContext);
  const selected = useSelector(
    voteTagKind === "democracy" ? democracyLookup : noVotes,
  );
  const lookup =
    voteTagKind === "openGov" && votes ? openGovLookup(votes) : selected;
  return <AddressVotesProvider value={lookup}>{children}</AddressVotesProvider>;
}

export default function CommentVotesProvider({ children }) {
  const { voteTagKind } = useCommentBehavior();
  if (voteTagKind === "fellowship") {
    return <FellowshipCommentVotes>{children}</FellowshipCommentVotes>;
  }
  if (voteTagKind !== "openGov" && voteTagKind !== "democracy") {
    return (
      <AddressVotesProvider value={emptyVotesLookup}>
        {children}
      </AddressVotesProvider>
    );
  }
  return <SelectedVotes voteTagKind={voteTagKind}>{children}</SelectedVotes>;
}
