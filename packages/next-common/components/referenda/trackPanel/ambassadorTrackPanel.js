import { memo, useMemo } from "react";
import { usePageProps } from "next-common/context/page";
import TrackPanel from "./trackPanel";
import { createTrackItems } from "./utils";

const ambassadorTrackPath = "/ambassador/tracks";
const emptyTrackPanelData = { categories: [], isFlattened: true };

export function getAmbassadorTrackPanelData(tracks) {
  if (!tracks) {
    return emptyTrackPanelData;
  }

  return {
    categories: [
      {
        category: "ambassador",
        items: createTrackItems(tracks, ambassadorTrackPath),
      },
    ],
    isFlattened: true,
  };
}

function AmbassadorTrackPanel(props) {
  const { ambassadorTracks } = usePageProps();
  const data = useMemo(
    () => getAmbassadorTrackPanelData(ambassadorTracks),
    [ambassadorTracks],
  );

  return <TrackPanel {...props} {...data} />;
}

export default memo(AmbassadorTrackPanel);
