import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import VoteSummary from "./summary";
import useVoteBalance from "next-common/hooks/account/useVoteBalance";
import { useVoteExpiredReferenda } from "next-common/hooks/myOnChainData/referenda/voteExpiredReferenda";
import { useUnlockTracks } from "next-common/hooks/myOnChainData/referenda/unlockTracks";
import referendaVotesLengthSelector from "next-common/store/reducers/myOnChainData/referenda/selectors/votesLength";
import myReferendaDelegatedSelector from "next-common/store/reducers/myOnChainData/referenda/selectors/delegated";
import {
  incMyReferendaVotesTrigger,
  isLoadingReferendaSummarySelector,
  referendaSummaryFailedSelector,
  votingStatusSelector,
  myReferendaVotingSelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import dynamicPopup from "next-common/lib/dynamic/popup";
import useRealAddress from "next-common/utils/hooks/useRealAddress";

const ClearExpiredReferendaVotePopup = dynamicPopup(() =>
  import("../clearExpiredReferendaVotePopup"),
);

export default function ReferendaSummary({ retryVotes, retryLocks }) {
  const dispatch = useDispatch();
  const address = useRealAddress();
  const [dialog, setDialog] = useState(null);
  const voting = useSelector(myReferendaVotingSelector);
  const status = useSelector(votingStatusSelector);

  // Locked balance calculated from on-chain voting data
  const voteExpiredReferenda = useVoteExpiredReferenda();
  const tracksToUnlock = useUnlockTracks();
  const votesCount = useSelector(referendaVotesLengthSelector);
  const delegated = useSelector(myReferendaDelegatedSelector);
  const loadingSummary = useSelector(isLoadingReferendaSummarySelector);
  const failed = useSelector(referendaSummaryFailedSelector);
  const { unlockBalance, lockedBalance: locked } = useVoteBalance();

  if (failed) {
    return (
      <button
        type="button"
        className="text-theme500 text14Medium"
        onClick={() => {
          retryVotes();
          retryLocks();
        }}
      >
        {status === "partial"
          ? "Some votes are unavailable."
          : "Failed to load votes or locks."}{" "}
        Retry
      </button>
    );
  }

  let actionComponent = null;
  if (
    !loadingSummary &&
    unlockBalance != null &&
    (voteExpiredReferenda.length > 0 || tracksToUnlock.length > 0)
  ) {
    actionComponent = (
      <div
        className="cursor-pointer text-theme500 text-[12px]"
        onClick={() =>
          setDialog({
            voting,
            ownerAddress: address,
            votes: voteExpiredReferenda,
            unlockTracks: tracksToUnlock,
          })
        }
      >
        {voteExpiredReferenda.length <= 0 ? "Unlock" : "Clear expired votes"}
      </div>
    );
  }

  return (
    <>
      {status === "postsFailed" && (
        <button
          type="button"
          className="text-theme500 text14Medium"
          onClick={retryVotes}
        >
          Failed to load referendum titles. Retry
        </button>
      )}
      <VoteSummary
        isLoading={loadingSummary}
        votesLength={votesCount}
        totalLocked={locked}
        delegated={delegated}
        unLockable={unlockBalance?.toString()}
        actionComponent={actionComponent}
      />
      {dialog &&
        dialog.voting === voting &&
        dialog.ownerAddress === address &&
        actionComponent && (
          <ClearExpiredReferendaVotePopup
            ownerAddress={dialog.ownerAddress}
            votes={dialog.votes}
            unlockTracks={dialog.unlockTracks}
            onClose={() => setDialog(null)}
            onInBlock={() => dispatch(incMyReferendaVotesTrigger())}
          />
        )}
    </>
  );
}
