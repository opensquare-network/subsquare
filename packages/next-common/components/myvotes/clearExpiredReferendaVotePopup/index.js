import VotingBatch from "next-common/components/gov2/votingBatch";
import React, { useCallback } from "react";
import { noop } from "lodash-es";
import PopupLabel from "next-common/components/popup/label";
import RelatedReferenda from "../popupCommon/relatedReferenda";
import { useContextApi } from "next-common/context/api";
import { useCallerAddress } from "next-common/components/popupWithSigner/context";
import AccountBoundTxPopup from "next-common/components/common/tx/accountBoundTxPopup";
import { batchCallbacks } from "next-common/utils/sendTransaction/batchCallbacks";
import { buildVotingBatch } from "next-common/utils/convictionVotingBatch";

import readRemainingActions from "./readRemainingActions";

function ExtraInfo({ relatedReferenda, relatedTracks }) {
  return (
    <>
      <RelatedReferenda relatedReferenda={relatedReferenda} />
      <div>
        <PopupLabel text="Unlock tracks" />
        <div className="text-[12px] font-medium text-textPrimary py-[12px] border-b border-b-neutral300">
          {relatedTracks.length ? (
            relatedTracks.map((trackId) => `#${trackId}`).join(", ")
          ) : (
            <span className="text-textTertiary">None</span>
          )}
        </div>
      </div>
    </>
  );
}

function PopupContent({ votes = [], unlockTracks = [], onInBlock = noop }) {
  const api = useContextApi();
  const realAddress = useCallerAddress();

  const build = useCallback(async () => {
    const remaining = await readRemainingActions(
      api,
      realAddress,
      votes,
      unlockTracks,
    );
    const removals = remaining.votes.map(({ trackId, referendumIndex }) =>
      api.tx.convictionVoting.removeVote(trackId, referendumIndex),
    );
    const unlocks = remaining.unlockTracks.map((trackId) =>
      api.tx.convictionVoting.unlock(trackId, realAddress),
    );
    return {
      ...remaining,
      txs: await buildVotingBatch(api, realAddress, removals, unlocks),
    };
  }, [api, realAddress, votes, unlockTracks]);

  return (
    <VotingBatch
      title="Confirm"
      build={build}
      emptyMessage="No expired votes or tracks remain to unlock."
      {...batchCallbacks(onInBlock)}
    >
      {(remaining) => (
        <ExtraInfo
          relatedReferenda={[
            ...new Set(remaining.votes.map((v) => v.referendumIndex)),
          ].sort((a, b) => a - b)}
          relatedTracks={remaining.unlockTracks}
        />
      )}
    </VotingBatch>
  );
}

export default function ClearExpiredReferendaVotePopup({
  ownerAddress,
  votes = [],
  unlockTracks = [],
  onClose,
  onInBlock = noop,
}) {
  return (
    <AccountBoundTxPopup
      ownerAddress={ownerAddress}
      title="Clear Expired Votes"
      onClose={onClose}
    >
      <PopupContent
        votes={votes}
        unlockTracks={unlockTracks}
        onInBlock={onInBlock}
      />
    </AccountBoundTxPopup>
  );
}
