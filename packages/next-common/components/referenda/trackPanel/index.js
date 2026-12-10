import { memo } from "react";
import { useListPageType } from "next-common/context/page";
import { listPageCategory } from "next-common/utils/consts/business/category";
import AmbassadorTrackPanel from "./ambassadorTrackPanel";
import FellowshipTrackPanel from "./fellowshipTrackPanel";
import ReferendaTrackPanel from "./referendaTrackPanel";

const trackPanelByPageType = {
  [listPageCategory.REFERENDA]: ReferendaTrackPanel,
  [listPageCategory.FELLOWSHIP_REFERENDA]: FellowshipTrackPanel,
  [listPageCategory.AMBASSADOR_REFERENDA]: AmbassadorTrackPanel,
};

function TrackPanel(props) {
  const listPageType = useListPageType();
  const PageTrackPanel = trackPanelByPageType[listPageType];

  if (!PageTrackPanel) {
    return null;
  }

  return <PageTrackPanel {...props} />;
}

export default memo(TrackPanel);
