import BigNumber from "bignumber.js";
import { isSameAddress } from "next-common/utils/isSameAddress";

export function groupVotes(allVotes) {
  const votes = allVotes || [];
  return {
    allAye: votes.filter((v) => v.aye),
    allNay: votes.filter((v) => v.aye === false),
    allAbstain: votes.filter((v) => v.isAbstain),
  };
}

export function flattenGroups({ allAye, allNay, allAbstain }) {
  return [...allAye, ...allNay, ...allAbstain];
}

function splitByDelegation(votes) {
  return {
    delegationVotes: votes.filter((v) => v.isDelegating),
    directVotes: votes.filter((v) => !v.isDelegating),
  };
}

export function normalizedNestedVote(vote, delegations) {
  if (!vote.isStandard) {
    return {
      ...vote,
      directVoterDelegations: [],
      totalVotes: vote.votes,
      totalDelegatedVotes: 0,
      totalDelegatedCapital: 0,
    };
  }

  const directVoterDelegations = delegations.filter((d) =>
    isSameAddress(d.target, vote.account),
  );
  const totalDelegatedVotes = directVoterDelegations.reduce(
    (sum, d) => BigNumber(sum).plus(d.votes).toString(),
    0,
  );
  const totalDelegatedCapital = directVoterDelegations.reduce(
    (sum, d) => BigNumber(sum).plus(d.balance).toString(),
    0,
  );

  return {
    ...vote,
    directVoterDelegations,
    totalVotes: BigNumber(vote.votes).plus(totalDelegatedVotes).toString(),
    totalDelegatedVotes,
    totalDelegatedCapital,
  };
}

export function getNestedVotes(allVotes) {
  const { delegationVotes, directVotes } = splitByDelegation(allVotes || []);
  return groupVotes(
    directVotes.map((vote) => normalizedNestedVote(vote, delegationVotes)),
  );
}

export function getVotesData(votes) {
  const { delegationVotes, directVotes } = splitByDelegation(votes || []);
  const delegatedCapitalValue = BigNumber.sum(
    ...delegationVotes.map((v) => v.balance),
    0,
  );
  const delegatedVotesValue = BigNumber.sum(
    ...delegationVotes.map((v) => v.votes),
    0,
  );
  const directCapitalValue = BigNumber.sum(
    ...directVotes.map((v) => v.balance),
    0,
  );
  const directVotesValue = BigNumber.sum(...directVotes.map((v) => v.votes), 0);

  return {
    delegationVotes,
    directVotes,
    delegationCapitalValue: delegatedCapitalValue.toString(),
    delegationVotesValue: delegatedVotesValue.toString(),
    directCapitalValue: directCapitalValue.toString(),
    directVotesValue: directVotesValue.toString(),
    totalCapitalValue: directCapitalValue
      .plus(delegatedCapitalValue)
      .toString(),
    totalVotesValue: directVotesValue.plus(delegatedVotesValue).toString(),
  };
}
