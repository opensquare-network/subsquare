import { memo, useMemo } from "react";
import { usePageProps } from "next-common/context/page";
import {
  gov2CategoryIconMap,
  gov2TrackCategoryMap,
  otherCategoryMaxCount,
} from "./consts";
import TrackPanel from "./trackPanel";
import {
  categorizeTracks,
  isOnlyOthersCategory,
  isOthersExceedMax,
  toTrackCategories,
} from "./utils";

const referendaTrackPath = "/referenda/tracks";
const emptyTrackPanelData = { categories: [], isFlattened: false };

export function getReferendaTrackPanelData(tracks) {
  if (!tracks) {
    return emptyTrackPanelData;
  }

  const categorizedTracks = categorizeTracks(
    tracks,
    gov2TrackCategoryMap,
    referendaTrackPath,
  );
  const isFlattened =
    isOthersExceedMax(categorizedTracks, otherCategoryMaxCount) ||
    isOnlyOthersCategory(categorizedTracks);

  if (isFlattened) {
    return {
      categories: [
        { category: "others", items: Object.values(categorizedTracks).flat() },
      ],
      isFlattened: true,
    };
  }

  return {
    categories: toTrackCategories(categorizedTracks),
    isFlattened: false,
  };
}

function ReferendaTrackPanel(props) {
  const { tracks } = usePageProps();
  const data = useMemo(() => getReferendaTrackPanelData(tracks), [tracks]);

  return (
    <TrackPanel {...props} {...data} categoryIconMap={gov2CategoryIconMap} />
  );
}

export default memo(ReferendaTrackPanel);
