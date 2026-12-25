import { name } from "../consts";
import { createSelector } from "@reduxjs/toolkit";
import {
  flattenGroups,
  getNestedVotes,
  groupVotes,
} from "next-common/utils/gov2/votes/derive";
export { normalizedNestedVote } from "next-common/utils/gov2/votes/derive";

export const allVotesSelector = (state) => state[name].allVotes;
export const votesLoadingSelector = (state) => state[name].loading;
export const votesLoadFailedSelector = (state) => state[name].failed;
export const votesUnavailableSelector = (state) =>
  votesLoadFailedSelector(state) && allVotesSelector(state) == null;

export const showVotesNumberSelector = createSelector(
  allVotesSelector,
  (allVotes) => {
    return !!allVotes;
  },
);

export const flattenVotesSelector = createSelector(
  allVotesSelector,
  groupVotes,
);

export const allAyeSelector = createSelector(
  flattenVotesSelector,
  (groups) => groups.allAye,
);

export const allAyeDelegationVotesSelector = createSelector(
  allAyeSelector,
  (votes) => {
    return votes.filter((v) => v.isDelegating);
  },
);

export const allAyeDirectVotesSelector = createSelector(
  allAyeSelector,
  (votes) => {
    return votes.filter((v) => !v.isDelegating);
  },
);

export const allNaySelector = createSelector(
  flattenVotesSelector,
  (groups) => groups.allNay,
);

export const allNayDelegationVotesSelector = createSelector(
  allNaySelector,
  (votes) => {
    return votes.filter((v) => v.isDelegating);
  },
);

export const allNayDirectVotesSelector = createSelector(
  allNaySelector,
  (votes) => {
    return votes.filter((v) => !v.isDelegating);
  },
);

export const allAbstainSelector = createSelector(
  flattenVotesSelector,
  (groups) => groups.allAbstain,
);

export const allAbstainDelegationVotesSelector = createSelector(
  allAbstainSelector,
  (votes) => {
    return votes.filter((v) => v.isDelegating);
  },
);

export const allAbstainDirectVotesSelector = createSelector(
  allAbstainSelector,
  (votes) => {
    return votes.filter((v) => !v.isDelegating);
  },
);

export const allDirectVotesSelector = createSelector(
  allVotesSelector,
  (allVotes) => {
    return (allVotes || []).filter((v) => !v.isDelegating);
  },
);

export const allDelegationVotesSelector = createSelector(
  allVotesSelector,
  (allVotes) => {
    return (allVotes || []).filter((v) => v.isDelegating);
  },
);

export const nestedVotesSelector = createSelector(
  allVotesSelector,
  getNestedVotes,
);

export const allNestedVotesSelector = createSelector(
  nestedVotesSelector,
  flattenGroups,
);
