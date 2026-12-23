import { useState } from "react";
import EnactmentBlocks from "../../newProposalPopup/enactmentBlocks";
import { useProposalTrack } from "next-common/context/referendumProposal";

export default function useEnactmentBlocksField(trackId) {
  const [enactment, setEnactment] = useState();
  const track = useProposalTrack(trackId);

  return {
    value: enactment,
    component: <EnactmentBlocks track={track} setEnactment={setEnactment} />,
  };
}
