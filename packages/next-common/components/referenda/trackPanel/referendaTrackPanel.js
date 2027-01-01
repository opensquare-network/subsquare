import { memo, useMemo } from "react";
import { useContextApi } from "next-common/context/api";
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

export function getReferendaTrackPanelData(tracks, trackDetails) {
  if (!tracks) {
    return emptyTrackPanelData;
  }

  const categorizedTracks = categorizeTracks(
    tracks,
    gov2TrackCategoryMap,
    referendaTrackPath,
    trackDetails,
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

function ReferendaTrackPanel({ tracks, trackDetails, ...props }) {
  const api = useContextApi();
  const submissionDeposit =
    api?.consts?.referenda?.submissionDeposit?.toString();

  const data = useMemo(() => {
    // All OpenGov tracks share the same submission deposit.
    const details = trackDetails?.map((track) => ({
      ...track,
      submissionDeposit,
    }));

    return getReferendaTrackPanelData(tracks, details);
  }, [tracks, trackDetails, submissionDeposit]);

  return (
    <TrackPanel {...props} {...data} categoryIconMap={gov2CategoryIconMap} />
  );
}

export default memo(ReferendaTrackPanel);
