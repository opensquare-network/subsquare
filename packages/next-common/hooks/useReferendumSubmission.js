import { useCallback } from "react";
import { useRouter } from "next/router";
import {
  useProposalTrack,
  useReferendumProposal,
} from "next-common/context/referendumProposal";
import { upperFirstCamelCase } from "next-common/utils";
import { getEventData } from "next-common/utils/sendTransaction";

function getProposalOrigin(track, originType, explicitOriginOnly) {
  const origins = track?.origins;
  const origin = Array.isArray(origins) ? origins[0] : origins;
  if (origin || explicitOriginOnly) {
    return origin;
  }
  if (track?.name === "root") {
    return { system: "Root" };
  }
  return { [originType]: upperFirstCamelCase(track?.name) };
}

export default function useReferendumSubmission(
  trackId,
  { explicitOriginOnly = false } = {},
) {
  const { pallet, originType } = useReferendumProposal();
  const track = useProposalTrack(trackId);
  const proposalOrigin = getProposalOrigin(
    track,
    originType,
    explicitOriginOnly,
  );
  const onInBlock = useReferendumSubmitted();
  return { track, proposalOrigin, pallet, onInBlock };
}

export function useReferendumSubmitted() {
  const { pallet, referendaUrl } = useReferendumProposal();
  const router = useRouter();
  return useCallback(
    ({ events }) => {
      const data = getEventData(events, pallet, "Submitted");
      if (data) {
        const [referendumIndex] = data;
        router.push(`${referendaUrl}/${referendumIndex}`);
      }
    },
    [pallet, referendaUrl, router],
  );
}
