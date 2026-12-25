import React, { useContext } from "react";
import { createSelector } from "@reduxjs/toolkit";
import { memoize } from "lodash-es";
import {
  AddressVotesProvider,
  emptyVotesLookup,
} from "next-common/hooks/useAddressVotesData";
import { ReferendaVotesContext } from "next-common/context/referenda/votesContext";
import { useDemocracyReferendumVotes } from "next-common/context/democracy/referenda/votesContext";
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

const votesLookup = createSelector(
  (votes) => votes.allVotes,
  (votes) => votes.nestedVotes,
  (votes) => votes.allNestedVotes,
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

function SelectedVotes({ voteTagKind, children }) {
  // Keep the comment subtree mounted when the source changes so ongoing
  // balance and identity lookups can finish without starting over.
  const openGov = useContext(ReferendaVotesContext);
  const democracy = useDemocracyReferendumVotes();
  const votes = voteTagKind === "openGov" ? openGov : democracy;
  const lookup = votes ? votesLookup(votes) : emptyVotesLookup;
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
