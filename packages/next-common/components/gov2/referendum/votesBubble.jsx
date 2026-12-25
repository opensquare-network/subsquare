import { useReferendaVotes } from "next-common/context/referenda/votes";
import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import VotesBubble from "../../charts/votesBubble";
import DVBubbleLegend from "../../charts/votesBubble/DVBubbleLegend";
import { useVotesBubbleView } from "next-common/components/detail/detailMultiTabs/votesBubbleViewTabs";

export default function Gov2ReferendaVotesBubble() {
  const { flatVotes, nestedVotes, loading } = useReferendaVotes();
  const chain = useChain();
  const [viewMode] = useVotesBubbleView();
  const flattened = viewMode === "flattened";
  const showDV = !flattened && [Chains.polkadot, Chains.kusama].includes(chain);

  return (
    <VotesBubble
      {...(flattened ? flatVotes : nestedVotes)}
      sizeField={flattened ? "votes" : "totalVotes"}
      loading={loading}
      extraLegend={showDV && <DVBubbleLegend className="mt-6" />}
    />
  );
}
