import PostListMyReferendaStandardDelegatingVoteMark from "./referenda/delegating";
import PostListMyReferendaSplitVoteMark from "./referenda/split";
import PostListMyReferendaStandardCastingVoteMark from "./referenda/casting";

export default function PostListMyDemocracyReferendaVoteMark({
  vote,
  isDelegating,
  delegations,
}) {
  if (vote.isSplit) return <PostListMyReferendaSplitVoteMark vote={vote} />;
  if (isDelegating)
    return <PostListMyReferendaStandardDelegatingVoteMark vote={vote} />;
  return (
    <PostListMyReferendaStandardCastingVoteMark
      vote={vote}
      delegations={delegations}
    />
  );
}
