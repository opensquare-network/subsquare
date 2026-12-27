import VotingBatch from "next-common/components/gov2/votingBatch";
import React, { useCallback } from "react";
import { onOpenGovDelegationInBlock } from "next-common/utils/delegationInBlock";
import { noop } from "lodash-es";
import { batchCallbacks } from "next-common/utils/sendTransaction/batchCallbacks";
import AccountBoundTxPopup from "next-common/components/common/tx/accountBoundTxPopup";
import { useContextApi } from "next-common/context/api";
import { useCallerAddress } from "next-common/components/popupWithSigner/context";
import {
  buildVotingBatch,
  filterConvictionVotingTracks,
} from "next-common/utils/convictionVotingBatch";

export default function UndelegateAllPopup({
  ownerAddress,
  trackIds,
  onClose,
  onInBlock = noop,
}) {
  return (
    <AccountBoundTxPopup
      title="Undelegate All"
      onClose={onClose}
      ownerAddress={ownerAddress}
    >
      <PopupContent trackIds={trackIds} onInBlock={onInBlock} />
    </AccountBoundTxPopup>
  );
}

function PopupContent({ trackIds, onInBlock }) {
  const api = useContextApi();
  const signerAddress = useCallerAddress();
  const build = useCallback(async () => {
    const remaining = await filterConvictionVotingTracks(
      api,
      signerAddress,
      trackIds,
      (voting) => voting.isDelegating,
    );
    const calls = remaining.map((id) => api.tx.convictionVoting.undelegate(id));
    return {
      trackIds: remaining,
      txs: await buildVotingBatch(api, signerAddress, calls),
    };
  }, [api, signerAddress, trackIds]);

  return (
    <VotingBatch
      title="Confirm"
      build={build}
      emptyMessage="No selected tracks are still delegated."
      {...batchCallbacks(onOpenGovDelegationInBlock(onInBlock))}
    />
  );
}
