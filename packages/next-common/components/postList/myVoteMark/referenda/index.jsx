import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { useReferendaListVotes } from "next-common/context/referenda/listVotes";
import PostListMyReferendaStandardCastingVoteMark from "./casting";
import PostListMyReferendaStandardDelegatingVoteMark from "./delegating";
import PostListMyReferendaSplitVoteMark from "./split";

function DelegatedMark({ load, index }) {
  const result = useAsyncQuery(load);
  const vote = result?.value?.get(index);
  return vote ? (
    <PostListMyReferendaStandardDelegatingVoteMark vote={vote} />
  ) : null;
}

export default function PostListMyReferendaVoteMark({ data }) {
  const track = useReferendaListVotes()?.tracks?.get(data.track);
  if (!track) return null;
  if (track.loadTarget) {
    return (
      <DelegatedMark load={track.loadTarget} index={data.referendumIndex} />
    );
  }
  const vote = track.direct.get(data.referendumIndex);
  if (!vote) return null;
  if (vote.isSplit || vote.isSplitAbstain) {
    return <PostListMyReferendaSplitVoteMark vote={vote} />;
  }
  return (
    <PostListMyReferendaStandardCastingVoteMark
      vote={vote}
      delegations={track.delegations}
    />
  );
}
