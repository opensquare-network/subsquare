import React from "react";
import { noop } from "lodash-es";
import CommonDetailedTrack from "./commonDetailedTrack";
import ErrorInfoPanel from "next-common/components/summary/styled/errorInfoPanel";
import { getProposalOrigin } from "next-common/utils/gov2/proposalTracks";
import findTrack from "next-common/utils/gov2/findTrack";
import { useReferendumProposal } from "next-common/context/referendumProposal";

export default function DetailedTrack({ trackId, setTrackId = noop }) {
  const { tracks, trackDetails } = useReferendumProposal();

  const track = findTrack(trackDetails, trackId);
  const options = trackDetails ?? tracks ?? [];
  let error;
  if (!options.length) {
    error = "No proposal tracks are available.";
  } else if (!trackDetails) {
    error = "Could not load track details. Refresh the page to try again.";
  } else if (trackId != null && !track) {
    error =
      "This track is unavailable for new proposals. Select another track.";
  } else if (track && !getProposalOrigin(track)) {
    error = "The origin for this track is unavailable. Select another track.";
  }

  return (
    <>
      <CommonDetailedTrack
        title={"Track"}
        trackId={trackId}
        setTrackId={setTrackId}
        trackList={options}
      />
      {error && <ErrorInfoPanel>{error}</ErrorInfoPanel>}
    </>
  );
}
