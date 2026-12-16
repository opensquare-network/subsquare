import { useCollectivePallet } from "next-common/context/collective";
import { useOnchainData } from "next-common/context/post";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import { useMemo } from "react";
import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";
import isMotionEnded from "next-common/utils/motion/isMotionEnded";

export function useVotesFromDb() {
  const onchainData = useOnchainData();
  const chain = useChain();

  return useMemo(() => {
    const { ayes, nays } = onchainData.voting ?? {};
    if (isMotionEnded(onchainData) && (ayes || nays)) {
      return [
        ...(ayes ?? []).map((voter) => [voter, true]),
        ...(nays ?? []).map((voter) => [voter, false]),
      ];
    }

    const singleApprovalMotion = onchainData.threshold === 1;
    if (singleApprovalMotion) {
      const author = onchainData.authors?.[0] ?? onchainData.proposer;
      return author ? [[author, true]] : [];
    }

    const timeline = onchainData.timeline || [];
    const rawVoters = timeline
      .filter((item) => item?.method === "Voted" && item.args?.voter)
      .map((item) => [item.args.voter, item.args.approve]);

    // special data, in kusama before motion 345, proposer has a default aye vote
    if (
      (Chains.kusama === chain && onchainData.index < 345) ||
      (Chains.polkadot === chain && onchainData.index <= 107)
    ) {
      const proposed = timeline.find((item) => item?.method === "Proposed");
      const proposer = proposed?.args?.proposer ?? onchainData.proposer;
      if (proposer) rawVoters.unshift([proposer, true]);
    }
    return Array.from(new Map(rawVoters));
  }, [onchainData, chain]);
}

export function useCollectiveMotionOnChainVotes() {
  const pallet = useCollectivePallet();
  const onchainData = useOnchainData();
  const { hash } = onchainData;
  const api = useConditionalContextApi();

  const { loading, result } = useSubStorage(pallet, "voting", [hash], { api });

  return {
    loading,
    data: result?.toJSON(),
  };
}

export default function useCollectiveMotionVotes() {
  const onchain = useCollectiveMotionOnChainVotes();
  const dbVotes = useVotesFromDb();
  const { ayes = [], nays = [] } = onchain?.data || {};

  return useMemo(() => {
    const votes = new Map(dbVotes);
    for (const voter of ayes) votes.set(voter, true);
    for (const voter of nays) votes.set(voter, false);
    return Array.from(votes);
  }, [dbVotes, ayes, nays]);
}
