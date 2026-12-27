import React, { useCallback, useEffect, useState } from "react";
import { onOpenGovDelegationInBlock } from "next-common/utils/delegationInBlock";
import { chunk, noop } from "lodash-es";
import { batchCallbacks } from "next-common/utils/sendTransaction/batchCallbacks";
import AccountBoundTxPopup from "next-common/components/common/tx/accountBoundTxPopup";
import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import AdvanceSettings from "next-common/components/summary/newProposalQuickStart/common/advanceSettings";
import EstimatedGas from "next-common/components/estimatedGas";
import { useContextApi } from "next-common/context/api";
import { useCallerAddress } from "next-common/components/popupWithSigner/context";
import {
  DEFAULT_CONVICTION_VOTING_CALLS_PER_TX,
  filterConvictionVotingTracks,
  getConvictionVotingCallsPerTx,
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
  const [callsPerTx, setCallsPerTx] = useState(
    DEFAULT_CONVICTION_VOTING_CALLS_PER_TX,
  );

  useEffect(() => {
    let cancelled = false;
    if (
      !api?.tx?.convictionVoting?.undelegate ||
      !signerAddress ||
      !trackIds?.length
    ) {
      return;
    }

    getConvictionVotingCallsPerTx({
      api,
      address: signerAddress,
      sampleCall: api.tx.convictionVoting.undelegate(trackIds[0]),
    }).then((size) => {
      if (!cancelled) {
        setCallsPerTx(size);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [api, signerAddress, trackIds]);

  const txCount = Math.ceil((trackIds?.length || 0) / callsPerTx);

  const getTxFunc = useCallback(async () => {
    // A repeated undelegation would interrupt the remaining calls.
    const trackIdsToUndelegate = await filterConvictionVotingTracks(
      api,
      signerAddress,
      trackIds,
      (voting) => voting.isDelegating,
    );
    if (trackIdsToUndelegate.length === 0) {
      throw new Error("No selected tracks are still delegated.");
    }

    const txs = chunk(trackIdsToUndelegate, callsPerTx).map((ids) => {
      const calls = ids.map((trackId) =>
        api.tx.convictionVoting.undelegate(trackId),
      );
      return calls.length === 1 ? calls[0] : api.tx.utility.batch(calls);
    });

    return txs.length === 1 ? txs[0] : txs;
  }, [api, signerAddress, trackIds, callsPerTx]);

  return (
    <>
      {txCount > 1 && (
        <div className="text12Medium text-textTertiary">
          The batch is too large for one transaction, so it will be split into{" "}
          {txCount} transactions. Please sign them one by one.
        </div>
      )}
      <AdvanceSettings>
        <EstimatedGas getTxFunc={getTxFunc} />
      </AdvanceSettings>
      <TxSubmissionButton
        title="Confirm"
        getTxFunc={getTxFunc}
        {...batchCallbacks(onOpenGovDelegationInBlock(onInBlock))}
      />
    </>
  );
}
