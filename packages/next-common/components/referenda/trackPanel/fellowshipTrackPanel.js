import { memo, useMemo } from "react";
import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import {
  fellowshipCategoryIconMap,
  fellowshipTrackCategoryMap,
} from "./consts";
import TrackPanel from "./trackPanel";
import { categorizeTracks, createTrackItems, toTrackCategories } from "./utils";

const fellowshipTrackPath = "/fellowship/tracks";
const emptyTrackPanelData = { categories: [], isFlattened: false };

export function getFellowshipTrackPanelData(tracks, chain, trackDetails) {
  if (!tracks) {
    return emptyTrackPanelData;
  }

  if (chain !== Chains.collectives) {
    return {
      categories: [
        {
          category: "others",
          items: createTrackItems(tracks, fellowshipTrackPath, trackDetails),
        },
      ],
      isFlattened: true,
    };
  }

  const categorizedTracks = categorizeTracks(
    tracks,
    fellowshipTrackCategoryMap,
    fellowshipTrackPath,
    trackDetails,
  );
  return {
    categories: toTrackCategories(categorizedTracks),
    isFlattened: false,
  };
}

function FellowshipTrackPanel({ tracks, trackDetails, ...props }) {
  const chain = useChain();
  const data = useMemo(
    () => getFellowshipTrackPanelData(tracks, chain, trackDetails),
    [tracks, chain, trackDetails],
  );

  return (
    <TrackPanel
      {...props}
      {...data}
      categoryIconMap={fellowshipCategoryIconMap}
    />
  );
}

export default memo(FellowshipTrackPanel);
