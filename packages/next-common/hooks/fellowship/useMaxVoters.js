import { useOnchainData } from "../../context/post";
import { useTrack } from "next-common/context/post/gov2/track";
import { useRankedCollectivePallet } from "next-common/context/collectives/collectives";
import { getMinRankOfClass } from "next-common/context/post/fellowship/useMaxVoters";
import useConditionalSubStorage from "next-common/hooks/common/useConditionalSubStorage";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";

export default function useMaxVoters() {
  const onchain = useOnchainData();
  const scanTally = onchain.tally || onchain.info?.tally;
  const finished = useReferendumVotingFinishHeight() != null;
  const { id: trackId } = useTrack();
  const pallet = useRankedCollectivePallet();
  const rank = getMinRankOfClass(trackId, pallet);
  const { result } = useConditionalSubStorage(pallet, "memberCount", [rank], {
    skip: finished,
  });

  return result?.toString() ?? scanTally?.electorate ?? 0;
}
