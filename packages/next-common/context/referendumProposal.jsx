import { createContext, useContext } from "react";
import { useContextApi } from "next-common/context/api";
import { getProposalTracks } from "next-common/utils/gov2/proposalTracks";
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
  const api = useContextApi();
  const collectives = isCollectivesChain(chain);
  const pallet = collectives ? pallets.fellowship : pallets.openGov;

  return getProposalTracks(
    collectives ? fellowshipTracks : tracks,
    api?.consts?.[pallet]?.tracks,
  );
}

export function OpenGovProposalProvider({ children }) {
  const chain = useChain();
  const { tracks: summary, tracksDetail, period } = usePageProps();
  const api = useContextApi();
  const runtimeTracks = api?.consts?.[pallets.openGov]?.tracks;
  const tracks = getProposalTracks(summary, runtimeTracks);
  const trackDetails = getProposalTracks(tracksDetail, runtimeTracks);
  const treasuryTracks = useTreasuryTracks();

  const value = {
    tracks,
    trackDetails,
    period,
    defaultTrackId: [Chains.polkadot, Chains.kusama].includes(chain)
      ? 2 // Wish for Change
      : (trackDetails ?? tracks)?.[0]?.id,
    treasuryTracks,
    pallet: pallets.openGov,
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
  const api = useContextApi();
  const runtimeTracks = api?.consts?.[pallet]?.tracks;
  const tracks = getProposalTracks(
    ambassador ? ambassadorTracks : fellowshipTracks,
    runtimeTracks,
  );
  const trackDetails = getProposalTracks(
    ambassador ? ambassadorTracksDetail : fellowshipTracksDetail,
    runtimeTracks,
  );

  const value = {
    tracks,
    trackDetails,
    period,
    defaultTrackId: ambassador ? (trackDetails ?? tracks)?.[0]?.id : 3,
    treasuryTracks,
    pallet,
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
