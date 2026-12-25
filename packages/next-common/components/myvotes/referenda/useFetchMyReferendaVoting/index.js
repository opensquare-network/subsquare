import { chunk } from "lodash-es";
import createReferendaHook from "../createReferendaHook";
import readVotingTracks from "../readVotingTracks";
import { normalizeDelegatedVotes } from "../normalizeVote";
import queryReferendumInfo from "../queryReferendumInfo";
import { setVotingState } from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { getOpenGovReferendaPosts } from "next-common/utils/posts";

// Keep successful reads only for the lifetime of this account, API and refresh.
async function queryVotesAndReferendaInfo({
  api,
  address,
  publish,
  isCurrent,
  fail,
}) {
  const tracks = await readVotingTracks(api, address);
  const priors = tracks.map(({ trackId, prior }) => ({ trackId, ...prior }));
  const delegated = new Map();
  const details = new Map();
  const posts = new Map();

  async function readTarget({ trackId, target, balance, conviction }) {
    if (delegated.has(trackId)) return;
    const data = await api.query.convictionVoting.votingFor(target, trackId);
    const votes = data.isCasting
      ? normalizeDelegatedVotes(
          trackId,
          data.asCasting.votes,
          balance,
          conviction,
        )
      : [];
    delegated.set(trackId, votes);
  }

  async function readDetail(id) {
    if (details.has(id)) return;
    const { referendumInfo } = await queryReferendumInfo(api, id);
    details.set(id, referendumInfo);
  }

  async function readPosts(ids) {
    const items = await getOpenGovReferendaPosts(
      ids,
      {},
      { throwOnError: true },
    );
    const byIndex = new Map(items.map((item) => [item.referendumIndex, item]));
    // A successful response can omit unindexed referenda.
    for (const id of ids) posts.set(id, byIndex.get(id));
  }

  function enrich(vote) {
    return {
      ...vote,
      referendumInfo: details.get(vote.referendumIndex),
      post: posts.get(vote.referendumIndex),
    };
  }

  async function load() {
    if (!isCurrent()) return;
    const targets = tracks.filter((track) => track.isDelegating);
    await Promise.allSettled(targets.map(readTarget));
    if (!isCurrent()) return;
    const votesOf = (track) =>
      track.isDelegating ? delegated.get(track.trackId) ?? [] : track.votes;
    const indexes = [
      ...new Set(
        tracks.flatMap((track) => votesOf(track).map((v) => v.referendumIndex)),
      ),
    ];
    // Bound the query string when an account has votes across many tracks.
    const batches = chunk(
      indexes.filter((id) => !posts.has(id)),
      50,
    );
    await Promise.allSettled([
      ...indexes.map(readDetail),
      ...batches.map(readPosts),
    ]);
    if (!isCurrent()) return;
    const voting = tracks.map((track) =>
      track.isDelegating
        ? { ...track, delegatedVotes: votesOf(track).map(enrich) }
        : { ...track, votes: track.votes.map(enrich) },
    );
    const missing =
      targets.some((t) => !delegated.has(t.trackId)) ||
      indexes.some((id) => !details.has(id));
    const status = missing
      ? "partial"
      : indexes.some((id) => !posts.has(id))
      ? "postsFailed"
      : "ready";
    publish(
      { status, voting, priors },
      status === "ready" ? null : () => load().catch(fail),
    );
  }
  await load();
}

export default createReferendaHook(setVotingState, queryVotesAndReferendaInfo);
