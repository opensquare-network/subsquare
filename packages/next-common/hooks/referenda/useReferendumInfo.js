import { useOnchainData } from "next-common/context/post";
import { useSubscribedReferendumInfo } from "next-common/context/referenda/info";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";

export function useReferendumInfo() {
  const onchain = useOnchainData();
  return useSubscribedReferendumInfo() || onchain.info;
}

export function useDecisionDeposit() {
  const info = useReferendumInfo();
  return info?.decisionDeposit;
}

export function useReferendumTally() {
  const onchain = useOnchainData();
  const subscribedInfo = useSubscribedReferendumInfo();
  const votingFinishHeight = useReferendumVotingFinishHeight();

  if (!votingFinishHeight && subscribedInfo) {
    return subscribedInfo.tally;
  }
  return onchain.tally || onchain.info.tally;
}
