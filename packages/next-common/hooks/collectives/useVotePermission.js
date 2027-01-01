import { useTrack } from "next-common/context/post/gov2/track";
import { useRankedCollectivePallet } from "next-common/context/collectives/collectives";
import { getMinRankOfClass } from "next-common/context/post/fellowship/useMaxVoters";
import {
  ambassadorProxy,
  fellowshipProxy,
} from "next-common/utils/sendTransaction/collectivesProxy";
import useCollectivesProxy from "./useCollectivesProxy";
import useSubCollectiveRank from "./useSubCollectiveRank";

export default function useVotePermission(signer) {
  const { id } = useTrack();
  const pallet = useRankedCollectivePallet();
  const minRank = getMinRankOfClass(id, pallet);
  const address =
    signer?.realAddress || signer?.proxyAddress || signer?.address;
  const { rank, loading } = useSubCollectiveRank(address, pallet);
  const proxy = useCollectivesProxy(signer);

  if (loading || proxy.loading) {
    return { loading: true, reason: "Checking permissions" };
  }

  if (
    proxy.types &&
    pallet === "fellowshipCollective" &&
    !fellowshipProxy(proxy.types, id)
  ) {
    return { reason: `This proxy cannot vote on Fellowship track #${id}.` };
  }

  if (
    proxy.types &&
    pallet === "ambassadorCollective" &&
    !ambassadorProxy(proxy.types)
  ) {
    return { reason: "This proxy cannot vote on Ambassador referenda." };
  }

  if (!address || rank == null || rank < minRank) {
    return { reason: `Only members with rank >= ${minRank} can vote` };
  }

  return {};
}
