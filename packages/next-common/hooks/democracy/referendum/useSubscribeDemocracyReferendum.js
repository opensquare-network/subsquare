import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { useOnchainData } from "next-common/context/post";
import { useScanHeight } from "next-common/hooks/scanHeight";
import { useChainSettings } from "next-common/context/chain";

export default function useSubscribeDemocracyReferendum(
  index,
  { voteFinished, awaitingExecution },
) {
  const apiPath = usePostApiPath();
  const { indexer, willExecuteAt } = useOnchainData();
  const height = useScanHeight();
  const { assethubMigration } = useChainSettings();
  // Old relay-chain heights cannot be compared with current Asset Hub heights.
  const beforeMigration = indexer?.blockTime < assethubMigration?.timestamp;
  const pending =
    awaitingExecution &&
    !beforeMigration &&
    height != null &&
    height <= Number(willExecuteAt) + 1;
  const url = index == null ? null : `${apiPath}/${index}`;
  useSubscribePost(url, voteFinished && !pending);
}
