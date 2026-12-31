import BigNumber from "bignumber.js";
import { addressKey, isSameAddress } from "next-common/utils/isSameAddress";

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
  const matches = vote.isStandard
    ? delegations.filter((d) => isSameAddress(d.target, vote.account))
    : [];

  return withDelegations(vote, matches);
}

function withDelegations(vote, directVoterDelegations) {
  if (!vote.isStandard) {
    return {
      ...vote,
      directVoterDelegations: [],
      totalVotes: vote.votes,
      totalDelegatedVotes: 0,
      totalDelegatedCapital: 0,
    };
  }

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
  const byTarget = new Map();

  for (const delegation of delegationVotes) {
    const key = addressKey(delegation.target);
    if (!key) continue;

    if (!byTarget.has(key)) byTarget.set(key, []);
    byTarget.get(key).push(delegation);
  }

  const nested = directVotes.map((vote) => {
    const matches =
      vote.isStandard && byTarget.size
        ? byTarget.get(addressKey(vote.account))
        : null;
    return withDelegations(vote, matches ?? []);
  });

  return groupVotes(nested);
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
