import { memo, useMemo } from "react";
import TrackPanel from "./trackPanel";
import { createTrackItems } from "./utils";

const ambassadorTrackPath = "/ambassador/tracks";
const emptyTrackPanelData = { categories: [], isFlattened: true };

export function getAmbassadorTrackPanelData(tracks, trackDetails) {
  if (!tracks) {
    return emptyTrackPanelData;
  }

  return {
    categories: [
      {
        category: "ambassador",
        items: createTrackItems(tracks, ambassadorTrackPath, trackDetails),
      },
    ],
    isFlattened: true,
  };
}

function AmbassadorTrackPanel({ tracks, trackDetails, ...props }) {
  const data = useMemo(
    () => getAmbassadorTrackPanelData(tracks, trackDetails),
    [tracks, trackDetails],
  );

  return <TrackPanel {...props} {...data} />;
}

export default memo(AmbassadorTrackPanel);
