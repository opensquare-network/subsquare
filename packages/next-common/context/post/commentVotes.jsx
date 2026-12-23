import React from "react";
import { createSelector } from "@reduxjs/toolkit";
import { useSelector } from "react-redux";
import { memoize } from "lodash-es";
import {
  AddressVotesProvider,
  emptyVotesLookup,
} from "next-common/hooks/useAddressVotesData";
import * as openGov from "next-common/store/reducers/referenda/votes/selectors";
import * as democracy from "next-common/store/reducers/democracy/votes/selectors";
import { fellowshipVotesSelector } from "next-common/store/reducers/fellowship/votes";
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
  openGov.allVotesSelector,
  openGov.nestedVotesSelector,
  openGov.allNestedVotesSelector,
  referendumLookup,
);
const democracyLookup = createSelector(
  democracy.allVotesSelector,
  democracy.nestedVotesSelector,
  referendumLookup,
);
const fellowshipLookup = createSelector(
  fellowshipVotesSelector,
  ({ allAye, allNay }) => ({
    ...emptyVotesLookup,
    getProposerVote: firstVoteByAddress("address", allAye, allNay),
  }),
);

const selectors = {
  openGov: openGovLookup,
  democracy: democracyLookup,
  fellowship: fellowshipLookup,
};

function SelectedVotes({ selector, children }) {
  const lookup = useSelector(selector);
  return <AddressVotesProvider value={lookup}>{children}</AddressVotesProvider>;
}

export default function CommentVotesProvider({ children }) {
  const { voteTagKind } = useCommentBehavior();
  const selector = selectors[voteTagKind];
  if (!selector) {
    return (
      <AddressVotesProvider value={emptyVotesLookup}>
        {children}
      </AddressVotesProvider>
    );
  }
  return <SelectedVotes selector={selector}>{children}</SelectedVotes>;
}
