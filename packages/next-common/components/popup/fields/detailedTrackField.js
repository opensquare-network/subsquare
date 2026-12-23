import React from "react";
import { noop } from "lodash-es";
import CommonDetailedTrack from "./commonDetailedTrack";
import { useReferendumProposal } from "next-common/context/referendumProposal";

export default function DetailedTrack({ trackId, setTrackId = noop }) {
  const { tracks, trackDetails } = useReferendumProposal();

  return (
    <CommonDetailedTrack
      title={"Track"}
      trackId={trackId}
      setTrackId={setTrackId}
      trackList={trackDetails || tracks}
    />
  );
}
