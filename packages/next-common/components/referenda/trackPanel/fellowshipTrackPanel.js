import { memo, useMemo } from "react";
import { useChain } from "next-common/context/chain";
import { usePageProps } from "next-common/context/page";
import Chains from "next-common/utils/consts/chains";
import {
  fellowshipCategoryIconMap,
  fellowshipTrackCategoryMap,
} from "./consts";
import TrackPanel from "./trackPanel";
import { categorizeTracks, createTrackItems, toTrackCategories } from "./utils";

const fellowshipTrackPath = "/fellowship/tracks";
const emptyTrackPanelData = { categories: [], isFlattened: false };

export function getFellowshipTrackPanelData(tracks, chain) {
  if (!tracks) {
    return emptyTrackPanelData;
  }

  if (chain !== Chains.collectives) {
    return {
      categories: [
        {
          category: "others",
          items: createTrackItems(tracks, fellowshipTrackPath),
        },
      ],
      isFlattened: true,
    };
  }

  const categorizedTracks = categorizeTracks(
    tracks,
    fellowshipTrackCategoryMap,
    fellowshipTrackPath,
  );
  return {
    categories: toTrackCategories(categorizedTracks),
    isFlattened: false,
  };
}

function FellowshipTrackPanel(props) {
  const chain = useChain();
  const { fellowshipTracks } = usePageProps();
  const data = useMemo(
    () => getFellowshipTrackPanelData(fellowshipTracks, chain),
    [fellowshipTracks, chain],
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
