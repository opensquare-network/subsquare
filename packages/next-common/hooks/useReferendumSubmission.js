import { useCallback } from "react";
import { useRouter } from "next/router";
import {
  useProposalTrack,
  useReferendumProposal,
} from "next-common/context/referendumProposal";
import { getProposalOrigin } from "next-common/utils/gov2/proposalTracks";
import { getEventData } from "next-common/utils/sendTransaction";

export default function useReferendumSubmission(trackId) {
  const { pallet } = useReferendumProposal();
  const track = useProposalTrack(trackId);
  const proposalOrigin = getProposalOrigin(track);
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
