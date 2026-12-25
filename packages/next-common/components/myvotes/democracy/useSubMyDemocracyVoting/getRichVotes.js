import normalizeDemocracyVote from "../normalize";
import getReferendaPosts from "./posts";
import { omit } from "lodash-es";

// Cache only within a single votingOf notification. A new notification can
// change the votes, the target and the outcome of any referendum.
export default function createVoteRead(api, voting) {
  let direct = voting.isDirect ? voting.asDirect : null;
  const details = new Map();
  let posts;

  async function readDetail(index) {
    if (details.has(index)) return;
    try {
      const info = await api.query.democracy.referendumInfoOf(index);
      // A confirmed cancellation is null. A failed read has no entry.
      const value = info.toJSON();
      if (value === null || value?.ongoing || value?.finished) {
        details.set(index, value);
      }
    } catch {
      // Leave this index pending for the next retry.
    }
  }

  async function readPosts(indexes) {
    if (posts) return;
    try {
      const items = await getReferendaPosts(indexes);
      posts = new Map(
        items.map((item) => [
          item.referendumIndex,
          omit(item, ["_id", "content"]),
        ]),
      );
    } catch {
      // Missing titles do not invalidate confirmed chain data.
    }
  }

  return async function read() {
    if (!direct) {
      const target = await api.query.democracy.votingOf(
        voting.asDelegating.target.toString(),
      );
      if (target.isDelegating) return { votes: [], status: "ready" };
      direct = target.asDirect;
    }
    const votes = direct.votes.map(([index, vote]) => ({
      referendumIndex: index.toNumber(),
      vote: normalizeDemocracyVote(vote),
    }));
    const indexes = votes.map((v) => v.referendumIndex);
    await Promise.all([readPosts(indexes), ...indexes.map(readDetail)]);
    const missing = indexes.some((index) => !details.has(index));
    return {
      status: missing ? "detailsFailed" : posts ? "ready" : "postsFailed",
      votes: votes
        .map((v) => ({
          ...v,
          referendumInfo: details.get(v.referendumIndex),
          post: posts?.get(v.referendumIndex),
        }))
        .sort((a, b) => b.referendumIndex - a.referendumIndex),
    };
  };
}
