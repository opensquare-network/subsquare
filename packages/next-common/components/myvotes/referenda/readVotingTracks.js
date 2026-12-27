import normalizePrior from "../utils/normalizePrior";
import normalizeReferendaVote from "./normalizeVote";

// A delegation locks the owner's balance regardless of the votes of the target.
export default async function readVotingTracks(api, address) {
  const entries = await api.query.convictionVoting.votingFor.entries(address);
  return entries.map(([key, voting]) =>
    normalizeVotingTrack(voting, key.args[1].toNumber()),
  );
}

export function normalizeVotingTrack(voting, trackId) {
  if (voting.isDelegating) {
    const { balance, conviction, target, prior } = voting.asDelegating;
    return {
      trackId,
      isDelegating: true,
      balance: balance.toString(),
      conviction: conviction.toNumber(),
      target: target.toString(),
      prior: normalizePrior(prior),
      votes: [],
    };
  }
  const { votes, delegations, prior } = voting.asCasting;
  return {
    trackId,
    isCasting: true,
    votes: votes.map(([index, vote]) => ({
      trackId,
      referendumIndex: index.toNumber(),
      vote: normalizeReferendaVote(vote),
    })),
    delegations: {
      votes: delegations.votes.toString(),
      capital: delegations.capital.toString(),
    },
    prior: normalizePrior(prior),
  };
}
