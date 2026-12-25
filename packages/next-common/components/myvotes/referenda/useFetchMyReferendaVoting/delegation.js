import { normalizeDelegatedVotes } from "../normalizeVote";
import { getOpenGovReferendaPosts } from "next-common/utils/posts";
import normalizePrior from "../../utils/normalizePrior";
import queryReferendumInfo from "../queryReferendumInfo";

export default async function getDelegatedVoting(
  api,
  trackId,
  voting,
  isCurrent,
) {
  const delegating = voting.asDelegating;
  const balance = delegating.balance.toString();
  const conviction = delegating.conviction.toNumber();
  const prior = normalizePrior(delegating.prior);

  const target = delegating.target.toString();
  const targetVoting = await api.query.convictionVoting.votingFor(
    target,
    trackId,
  );
  if (!isCurrent()) return;
  if (!targetVoting.isCasting) {
    return {
      isDelegating: true,
      balance,
      conviction,
      votes: [],
      prior,
    };
  }

  const votes = normalizeDelegatedVotes(
    trackId,
    targetVoting.asCasting.votes,
    balance,
    conviction,
  );

  const promises = [];
  for (const vote of votes) {
    promises.push(queryReferendumInfo(api, vote.referendumIndex));
  }
  const infoArr = await Promise.all(promises);
  if (!isCurrent()) return;

  const indexes = votes.map((v) => v.referendumIndex);
  const posts = await getOpenGovReferendaPosts(indexes);

  const normalizedVotes = votes.map((vote) => {
    const referendumInfo = infoArr.find(
      (info) => info.referendumIndex === vote.referendumIndex,
    );
    const post = posts.find((p) => p.referendumIndex === vote.referendumIndex);
    return {
      ...vote,
      ...(referendumInfo || {}),
      post,
    };
  });

  return {
    isDelegating: true,
    balance,
    conviction,
    trackId,
    delegatedVotes: normalizedVotes,
    votes: [],
    prior,
  };
}
