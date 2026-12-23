import { createContext, useContext } from "react";
import { useChain } from "next-common/context/chain";
import {
  useCollectivesSection,
  useReferendaFellowshipPallet,
} from "next-common/context/collectives/collectives";
import { usePageProps } from "next-common/context/page";
import { isCollectivesChain } from "next-common/utils/chain";
import Chains from "next-common/utils/consts/chains";
import findTrack from "next-common/utils/gov2/findTrack";
import pallets from "next-common/utils/referendum/pallets";

const ProposalContext = createContext(null);

// Treasury auto-selection follows the chain even if the proposal section differs.
function useTreasuryTracks() {
  const chain = useChain();
  const { tracks, fellowshipTracks } = usePageProps();
  return isCollectivesChain(chain) ? fellowshipTracks : tracks;
}

export function OpenGovProposalProvider({ children }) {
  const chain = useChain();
  const { tracks, tracksDetail, period } = usePageProps();
  const treasuryTracks = useTreasuryTracks();
  const value = {
    tracks,
    trackDetails: tracksDetail,
    period,
    defaultTrackId: [Chains.polkadot, Chains.kusama].includes(chain)
      ? 2 // Wish for Change
      : tracks?.[0]?.id,
    treasuryTracks,
    pallet: pallets.openGov,
    originType: "Origins",
    referendaUrl: "/referenda",
  };
  return (
    <ProposalContext.Provider value={value}>
      {children}
    </ProposalContext.Provider>
  );
}

export function CollectivesProposalProvider({ children }) {
  const section = useCollectivesSection();
  const pallet = useReferendaFellowshipPallet();
  const treasuryTracks = useTreasuryTracks();
  const {
    fellowshipTracks,
    fellowshipTracksDetail,
    ambassadorTracks,
    ambassadorTracksDetail,
    period,
  } = usePageProps();
  const ambassador = section === "ambassador";
  const value = {
    tracks: ambassador ? ambassadorTracks : fellowshipTracks,
    trackDetails: ambassador ? ambassadorTracksDetail : fellowshipTracksDetail,
    period,
    defaultTrackId: ambassador ? ambassadorTracks?.[0]?.id : 3,
    treasuryTracks,
    pallet,
    originType: ambassador ? "AmbassadorOrigins" : "FellowshipOrigins",
    referendaUrl: `/${section}/referenda`,
  };
  return (
    <ProposalContext.Provider value={value}>
      {children}
    </ProposalContext.Provider>
  );
}

export function useReferendumProposal() {
  const proposal = useContext(ProposalContext);
  if (!proposal) {
    throw new Error("Missing referendum proposal provider");
  }
  return proposal;
}

export function useProposalTrack(trackId) {
  const { trackDetails } = useReferendumProposal();
  return findTrack(trackDetails, trackId);
}

export function useSubmissionDeposit(api) {
  const { pallet } = useReferendumProposal();
  return api?.consts?.[pallet]?.submissionDeposit;
}
