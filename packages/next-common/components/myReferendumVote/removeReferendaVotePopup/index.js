import React, { useCallback } from "react";
import SimpleTxPopup from "next-common/components/simpleTxPopup";
import { useContextApi } from "next-common/context/api";
import { useReferendaVotes } from "next-common/context/referenda/votes";
import { useUser } from "next-common/context/user";

export default function RemoveReferendaVotePopup({
  trackId,
  referendumIndex,
  onClose,
}) {
  const api = useContextApi();
  const user = useUser();
  const account =
    user?.multisig?.multisigAddress || user?.proxyAddress || user?.address;
  const { refreshAfterTransaction } = useReferendaVotes();

  const getTxFunc = useCallback(async () => {
    return api.tx.convictionVoting.removeVote(trackId, referendumIndex);
  }, [api, trackId, referendumIndex]);

  const onInBlock = useCallback(() => {
    refreshAfterTransaction({ account, vote: null });
  }, [account, refreshAfterTransaction]);

  return (
    <SimpleTxPopup
      title="Remove Vote"
      getTxFunc={getTxFunc}
      onClose={onClose}
      onInBlock={onInBlock}
      noSwitchSigner
    />
  );
}
