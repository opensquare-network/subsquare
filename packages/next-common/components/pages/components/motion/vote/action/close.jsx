import { usePost, usePostOnChainData } from "next-common/context/post";
import { useState } from "react";
import SecondaryButton from "next-common/lib/button/secondary";
import useCollectiveProposal from "next-common/utils/hooks/collectives/useProposal";
import useWeight from "next-common/utils/hooks/common/useWeight";
import useCollectiveMembers from "next-common/utils/hooks/collectives/useCollectiveMembers";
import useChainOrScanHeight from "next-common/hooks/height";
import dynamicPopup from "next-common/lib/dynamic/popup";
import { useCollectivePallet } from "next-common/context/collective";
import { useContextApi } from "next-common/context/api";

const CloseMotionPopup = dynamicPopup(() => import("./closeMotionPopup"));

export default function Close() {
  const latestHeight = useChainOrScanHeight();
  const api = useContextApi();
  const onchainData = usePostOnChainData();
  const { end, nays = [], ayes = [], threshold } = onchainData?.voting || {};
  const { hash, motionIndex } = usePost();
  const pallet = useCollectivePallet();
  const { proposal, failed: proposalFailed } = useCollectiveProposal(
    pallet,
    onchainData?.hash,
  );
  const { members, loading: membersLoading } = useCollectiveMembers(pallet);
  const hasFailed = threshold > Math.abs(members?.length - nays.length);
  const close = api?.tx?.[pallet]?.close;
  const needsWeight = close?.meta?.args?.length === 4 && !hasFailed;
  const { state, failed, retry } = useWeight(needsWeight ? proposal : null);
  const { encodedCallLength, weight } = state;
  const [selected, setSelected] = useState(null);
  const canClose = !!(
    close &&
    proposal &&
    !membersLoading &&
    members &&
    (hasFailed || ayes.length >= threshold || latestHeight >= end) &&
    (!needsWeight || weight != null)
  );

  return (
    <>
      <SecondaryButton
        className="w-full"
        disabled={!canClose}
        onClick={() => setSelected(proposal)}
      >
        Close
      </SecondaryButton>
      {proposalFailed && <span role="alert">Failed to load the motion.</span>}
      {failed && (
        <button type="button" onClick={retry}>
          Retry weight estimate
        </button>
      )}
      {canClose && selected === proposal && (
        <CloseMotionPopup
          hash={hash}
          motionIndex={motionIndex}
          weight={weight}
          encodedCallLength={encodedCallLength}
          hasFailed={hasFailed}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
