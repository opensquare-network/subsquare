import { useDemocracyReferendumVotes } from "next-common/context/democracy/referenda/votesContext";
import VotesBubble from "../../charts/votesBubble";
import { useVotesBubbleView } from "next-common/components/detail/detailMultiTabs/votesBubbleViewTabs";

export default function DemocracyReferendaVotesBubble() {
  const { flatVotes, nestedVotes, loading } = useDemocracyReferendumVotes();
  const [viewMode] = useVotesBubbleView();
  const flattened = viewMode === "flattened";
  const { allAye, allNay } = flattened ? flatVotes : nestedVotes;
  return (
    <VotesBubble
      allAye={allAye}
      allNay={allNay}
      sizeField={flattened ? "votes" : "totalVotes"}
      loading={loading}
    />
  );
}
