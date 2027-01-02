import {
  proposerRequired,
  useSignerProposer,
} from "next-common/hooks/fellowship/useFellowshipProposer";
import { isNil } from "lodash-es";
import { useContextApi } from "next-common/context/api";
import {
  useCoreFellowshipPallet,
  useRankedCollectivePallet,
  useReferendaFellowshipPallet,
} from "next-common/context/collectives/collectives";
import { useCallback } from "react";
import { usePageProps } from "next-common/context/page";
import { backendApi } from "next-common/services/nextApi";
import { fellowshipTracksApi } from "next-common/services/url";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import {
  getProposalOrigin,
  getProposalTracks,
} from "next-common/utils/gov2/proposalTracks";

// Member actions can also be opened outside the referenda pages.
let pendingTracks;

function fetchFellowshipTracks() {
  if (!pendingTracks) {
    pendingTracks = backendApi
      .fetch(fellowshipTracksApi)
      .then(({ result }) => result)
      .finally(() => {
        pendingTracks = null;
      });
  }

  return pendingTracks;
}

export function useFellowshipProposalSubmissionTxFunc({
  rank,
  who,
  action,
  trackName,
  enactment,
  checkDecisionDeposit = false,
  checkVoteAye = false,
  voteAye = true,
} = {}) {
  const api = useContextApi();

  const corePallet = useCoreFellowshipPallet();
  const referendaPallet = useReferendaFellowshipPallet();
  const collectivePallet = useRankedCollectivePallet();

  const { fellowshipTracksDetail } = usePageProps();
  const load = trackName && !fellowshipTracksDetail;
  const response = useAsyncQuery(load ? fetchFellowshipTracks : null);
  const tracks = getProposalTracks(
    fellowshipTracksDetail ?? response?.value,
    api?.consts?.[referendaPallet]?.tracks,
  );
  const track = tracks?.find((item) => item.origin === trackName);
  const origin = getProposalOrigin(track);
  const available = trackName && origin?.FellowshipOrigins === trackName;

  const { enabled, canSubmit, canVote } = useSignerProposer(track?.id);
  let trackError;
  if (load && !response) {
    trackError = "Loading Fellowship tracks…";
  } else if (!available) {
    trackError = "This Fellowship track is unavailable for new proposals.";
  } else if (enabled && !canSubmit) {
    trackError = proposerRequired;
  } else if (enabled && checkVoteAye && !canVote) {
    trackError = "Your rank does not allow voting on this track.";
  }

  const getTxFunc = useCallback(async () => {
    if (trackError || !api || !action || !who || isNil(rank)) {
      return;
    }

    const proposal = api.tx[corePallet][action](who, rank);
    const submitTx = api.tx[referendaPallet].submit(
      origin,
      { Inline: proposal.method.toHex() },
      enactment,
    );

    if (checkDecisionDeposit || checkVoteAye) {
      const referendumCount = await api.query[
        referendaPallet
      ].referendumCount();
      const targetReferendumIndex = referendumCount.toNumber();

      const optionsTxs = [
        checkDecisionDeposit &&
          api.tx[referendaPallet].placeDecisionDeposit(targetReferendumIndex),
        checkVoteAye &&
          api.tx[collectivePallet].vote(targetReferendumIndex, voteAye),
      ].filter(Boolean);

      return api.tx.utility.batch([submitTx, ...optionsTxs]);
    }

    return submitTx;
  }, [
    api,
    corePallet,
    action,
    who,
    rank,
    referendaPallet,
    origin,
    trackError,
    enactment,
    checkDecisionDeposit,
    checkVoteAye,
    voteAye,
    collectivePallet,
  ]);

  return { getTxFunc, trackError };
}
