import React, { useState } from "react";
import { useSelector } from "react-redux";
import BigNumber from "bignumber.js";
import VoteSummary from "./summary";
import useBalanceDemocracLock from "./democracy/useBalanceDemocracLock";
import {
  democracyLockFromOnChainDataSelector,
  democracyVotesLengthSelector,
} from "next-common/store/reducers/myOnChainData/democracy/selectors/myVoting";
import { useDemocracyLockRequired } from "next-common/hooks/myOnChainData/democracy/lockRequired";
import useDemocracyVoteExpiredReferenda from "next-common/hooks/myOnChainData/democracy/expiredReferenda";
import myDemocracyDelegatedSelector from "next-common/store/reducers/myOnChainData/democracy/selectors/delegated";
import { myDemocracyVotingSelector } from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import myDemocracyPriorLockSelector from "next-common/store/reducers/myOnChainData/democracy/selectors/prior";
import dynamicPopup from "next-common/lib/dynamic/popup";

const ClearExpiredDemocracyVotePopup = dynamicPopup(() =>
  import("../clearExpiredDemocracyVotePopup"),
);

export default function DemocracySummary() {
  const [dialog, setDialog] = useState(null);

  const prior = useSelector(myDemocracyPriorLockSelector);

  // Locked balance calculated from on-chain voting data
  const lockFromOnChain = useSelector(democracyLockFromOnChainDataSelector);
  const lockRequired = useDemocracyLockRequired();
  const voteExpiredReferenda = useDemocracyVoteExpiredReferenda();
  const votesCount = useSelector(democracyVotesLengthSelector);
  const delegated = useSelector(myDemocracyDelegatedSelector);
  const democracyVoting = useSelector(myDemocracyVotingSelector);

  // This value indicate the total balance locked by democracy vote
  const { balance, failed, retry } = useBalanceDemocracLock();
  const totalLocked = BigNumber.max(lockFromOnChain, balance ?? 0).toString();
  const unLockable =
    lockRequired == null || balance == null
      ? null
      : BigNumber(totalLocked).minus(lockRequired).toString();

  let actionComponent = null;
  if (democracyVoting && unLockable != null) {
    actionComponent = (
      <div
        className="cursor-pointer text-theme500 text-[12px]"
        onClick={() => setDialog(democracyVoting)}
      >
        {voteExpiredReferenda.length <= 0 ? "Unlock" : "Clear expired votes"}
      </div>
    );
  }

  return (
    <>
      {failed && (
        <div role="alert">
          Failed to load Democracy locks.{" "}
          <button type="button" className="text-theme500" onClick={retry}>
            Retry
          </button>
        </div>
      )}
      <VoteSummary
        votesLength={votesCount}
        totalLocked={totalLocked}
        prior={prior}
        delegated={delegated}
        unLockable={democracyVoting ? unLockable : 0}
        actionComponent={actionComponent}
        isLoading={!democracyVoting || balance == null}
      />
      {dialog && dialog === democracyVoting && unLockable != null && (
        <ClearExpiredDemocracyVotePopup
          votes={voteExpiredReferenda}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
