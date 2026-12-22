import createReferendaHook from "../createReferendaHook";
import normalizePrior from "../../utils/normalizePrior";
import normalizeReferendaVote from "../normalizeVote";
import queryReferendumInfo from "../queryReferendumInfo";
import { setVotingState } from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { getOpenGovReferendaPosts } from "next-common/utils/posts";
import getDelegatedVoting from "./delegation";

async function normalizeCastingVoting(api, trackId, votingOf, isCurrent) {
  const casting = votingOf.asCasting;
  const votes = casting.votes.map((voteInfo) => {
    const referendumIndex = voteInfo[0].toNumber();
    const accountVote = voteInfo[1];
    return {
      trackId,
      referendumIndex,
      vote: normalizeReferendaVote(accountVote),
    };
  });

  const delegations = {
    votes: casting.delegations.votes.toString(),
    capital: casting.delegations.capital.toString(),
  };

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
    isCasting: true,
    trackId,
    votes: normalizedVotes,
    delegations,
    prior: normalizePrior(casting.prior),
  };
}

async function queryVotesAndReferendaInfo({
  api,
  address,
  publish,
  isCurrent,
}) {
  const entries = await api.query.convictionVoting.votingFor.entries(address);
  const voting = [];
  const priors = [];
  const delegations = [];
  for (const [storageKey, votingOf] of entries) {
    if (!isCurrent()) return;
    const trackId = storageKey.args[1].toNumber();
    if (votingOf.isDelegating) {
      const delegated = await getDelegatedVoting(
        api,
        trackId,
        votingOf,
        isCurrent,
      );
      if (!isCurrent()) return;
      voting.push({ trackId, ...delegated });
      priors.push({
        trackId,
        ...normalizePrior(votingOf.asDelegating.prior),
      });
    } else if (votingOf.isCasting) {
      const normalized = await normalizeCastingVoting(
        api,
        trackId,
        votingOf,
        isCurrent,
      );
      if (!isCurrent()) return;
      voting.push(normalized);
      priors.push({
        trackId,
        ...normalizePrior(votingOf.asCasting.prior),
      });
      delegations.push({
        trackId,
        ...normalized.delegations,
      });
    }
  }

  publish({ voting, priors, delegations });
}

export default createReferendaHook(setVotingState, queryVotesAndReferendaInfo);
