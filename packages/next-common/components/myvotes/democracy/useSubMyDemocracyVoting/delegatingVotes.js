import normalizePrior from "../../utils/normalizePrior";

export default function getDelegatingVotesInfo(delegating, delegatedVotes) {
  return {
    isDelegating: true,
    balance: delegating.balance.toString(),
    target: delegating.target.toString(),
    conviction: delegating.conviction.toNumber(),
    prior: normalizePrior(delegating.prior),
    delegatedVotes,
  };
}
